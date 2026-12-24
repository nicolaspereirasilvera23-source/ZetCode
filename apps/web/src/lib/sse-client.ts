import type { ConnectionHealth, SseEvent } from './contracts.ts';

export type SseEventListener = (event: SseEvent) => void;
export type HealthListener = (health: ConnectionHealth, error?: string) => void;

export interface SseClientOptions {
  baseUrl?: string;
  sessionToken?: string;
  maxRetries?: number;
  baseDelayMs?: number;
}

/**
 * SSE client with exponential backoff reconnection for live backend mode.
 */
export class LiveSseClient {
  private source: EventSource | null = null;
  private retryCount = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;
  private readonly eventListeners = new Set<SseEventListener>();
  private readonly healthListeners = new Set<HealthListener>();
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly baseUrl: string;
  private readonly sessionToken?: string;

  constructor(options: SseClientOptions) {
    this.baseUrl = (options.baseUrl ?? 'http://127.0.0.1:8080').replace(/\/+$/, '');
    this.sessionToken = options.sessionToken;
    this.maxRetries = options.maxRetries ?? 8;
    this.baseDelayMs = options.baseDelayMs ?? 750;
  }

  onEvent(listener: SseEventListener): () => void {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }

  onHealth(listener: HealthListener): () => void {
    this.healthListeners.add(listener);
    return () => this.healthListeners.delete(listener);
  }

  connect(): void {
    this.stopped = false;
    this.openSource();
  }

  disconnect(): void {
    this.stopped = true;
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.source) {
      this.source.close();
      this.source = null;
    }
    this.emitHealth('disconnected');
  }

  private openSource(): void {
    if (this.stopped) return;
    if (typeof EventSource === 'undefined') {
      this.emitHealth('disconnected', 'EventSource no está disponible en este entorno.');
      return;
    }

    const url = new URL(`${this.baseUrl}/api/events`);
    if (this.sessionToken) {
      url.searchParams.set('token', this.sessionToken);
    }

    const source = new EventSource(url.toString());
    this.source = source;

    source.onopen = () => {
      this.retryCount = 0;
      this.emitHealth('connected');
    };

    source.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(msg.data) as SseEvent;
        this.emitEvent(parsed);
      } catch {
        // Ignore malformed heartbeat or non-JSON comments
      }
    };

    const knownTypes: SseEvent['type'][] = [
      'agent.state_changed',
      'task.updated',
      'message.delta',
      'tool_call.started',
      'tool_call.approval_required',
      'tool_call.finished',
      'usage.updated',
    ];

    for (const eventType of knownTypes) {
      source.addEventListener(eventType, (msg) => {
        try {
          const data = JSON.parse((msg as MessageEvent).data);
          const event = data?.type ? (data as SseEvent) : ({ type: eventType, ...data } as SseEvent);
          this.emitEvent(event);
        } catch {
          // Ignore malformed event payload
        }
      });
    }

    source.onerror = () => {
      source.close();
      this.source = null;
      if (this.stopped) return;

      if (this.retryCount >= this.maxRetries) {
        this.emitHealth('disconnected', 'Se superó el máximo de reintentos SSE.');
        return;
      }

      const delay = Math.min(this.baseDelayMs * Math.pow(2, this.retryCount), 15000);
      this.retryCount += 1;
      this.emitHealth('reconnecting', `Reconectando stream SSE (intento ${this.retryCount})...`);
      this.retryTimer = setTimeout(() => this.openSource(), delay);
    };
  }

  private emitEvent(event: SseEvent): void {
    for (const listener of this.eventListeners) {
      listener(event);
    }
  }

  private emitHealth(health: ConnectionHealth, error?: string): void {
    for (const listener of this.healthListeners) {
      listener(health, error);
    }
  }
}
