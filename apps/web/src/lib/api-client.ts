import type {
  Agent,
  ConnectionTestResult,
  CreateAgentInput,
  CreateModelConnectionInput,
  CreateProjectInput,
  CreateTaskInput,
  Message,
  ModelConnection,
  Project,
  Task,
  ToolCall,
  UpdateAgentInput,
  UpdateModelConnectionInput,
  UpdateProjectInput,
  UsageRecord,
} from './contracts.ts';
import { MockBackend } from './mock-backend.ts';

export type ApiMode = 'mock' | 'live';

export interface ApiClientConfig {
  mode?: ApiMode;
  baseUrl?: string;
  sessionToken?: string;
}

/**
 * REST API client for ZetCode B2.
 * Uses local MockBackend by default until B1 backend & contracts are ready.
 */
export class ZetCodeApiClient {
  readonly mode: ApiMode;
  readonly baseUrl: string;
  readonly sessionToken?: string;
  readonly mock: MockBackend;

  constructor(config: ApiClientConfig = {}) {
    this.mode = config.mode ?? 'mock';
    this.baseUrl = (config.baseUrl ?? 'http://127.0.0.1:8080').replace(/\/+$/, '');
    this.sessionToken = config.sessionToken;
    this.mock = new MockBackend();
  }

  async health(): Promise<{ ok: boolean; mode: ApiMode }> {
    if (this.mode === 'mock') return { ok: true, mode: 'mock' };
    await this.request('/health');
    return { ok: true, mode: 'live' };
  }

  async listConnections(): Promise<ModelConnection[]> {
    if (this.mode === 'mock') return this.mock.listConnections();
    return this.request<ModelConnection[]>('/api/connections');
  }

  async createConnection(input: CreateModelConnectionInput): Promise<ModelConnection> {
    if (this.mode === 'mock') return this.mock.createConnection(input);
    return this.request<ModelConnection>('/api/connections', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async updateConnection(id: string, input: UpdateModelConnectionInput): Promise<ModelConnection> {
    if (this.mode === 'mock') return this.mock.updateConnection(id, input);
    return this.request<ModelConnection>(`/api/connections/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  async deleteConnection(id: string): Promise<void> {
    if (this.mode === 'mock') return this.mock.deleteConnection(id);
    await this.request(`/api/connections/${id}`, { method: 'DELETE' });
  }

  async testConnection(id: string): Promise<ConnectionTestResult> {
    if (this.mode === 'mock') return this.mock.testConnection(id);
    return this.request<ConnectionTestResult>(`/api/connections/${id}/test`, { method: 'POST' });
  }

  async testToolCalling(id: string): Promise<ConnectionTestResult> {
    if (this.mode === 'mock') return this.mock.testToolCalling(id);
    return this.request<ConnectionTestResult>(`/api/connections/${id}/test-tools`, {
      method: 'POST',
    });
  }

  async listProjects(): Promise<Project[]> {
    if (this.mode === 'mock') return this.mock.listProjects();
    return this.request<Project[]>('/api/projects');
  }

  async createProject(input: CreateProjectInput): Promise<Project> {
    if (this.mode === 'mock') return this.mock.createProject(input);
    return this.request<Project>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async updateProject(id: string, input: UpdateProjectInput): Promise<Project> {
    if (this.mode === 'mock') return this.mock.updateProject(id, input);
    return this.request<Project>(`/api/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  async deleteProject(id: string): Promise<void> {
    if (this.mode === 'mock') return this.mock.deleteProject(id);
    await this.request(`/api/projects/${id}`, { method: 'DELETE' });
  }

  async listAgents(): Promise<Agent[]> {
    if (this.mode === 'mock') return this.mock.listAgents();
    return this.request<Agent[]>('/api/agents');
  }

  async createAgent(input: CreateAgentInput): Promise<Agent> {
    if (this.mode === 'mock') return this.mock.createAgent(input);
    return this.request<Agent>('/api/agents', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async updateAgent(id: string, input: UpdateAgentInput): Promise<Agent> {
    if (this.mode === 'mock') return this.mock.updateAgent(id, input);
    return this.request<Agent>(`/api/agents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  async deleteAgent(id: string): Promise<void> {
    if (this.mode === 'mock') return this.mock.deleteAgent(id);
    await this.request(`/api/agents/${id}`, { method: 'DELETE' });
  }

  async listTasks(agentId?: string): Promise<Task[]> {
    if (this.mode === 'mock') return this.mock.listTasks(agentId);
    const qs = agentId ? `?agent_id=${encodeURIComponent(agentId)}` : '';
    return this.request<Task[]>(`/api/tasks${qs}`);
  }

  async getTaskMessages(taskId: string): Promise<Message[]> {
    if (this.mode === 'mock') return this.mock.getTaskMessages(taskId);
    return this.request<Message[]>(`/api/tasks/${taskId}/messages`);
  }

  async getTaskToolCalls(taskId: string): Promise<ToolCall[]> {
    if (this.mode === 'mock') return this.mock.getTaskToolCalls(taskId);
    return this.request<ToolCall[]>(`/api/tasks/${taskId}/tool-calls`);
  }

  async getTaskUsage(taskId: string): Promise<UsageRecord | undefined> {
    if (this.mode === 'mock') return this.mock.getTaskUsage(taskId);
    return this.request<UsageRecord>(`/api/tasks/${taskId}/usage`);
  }

  async enqueueTask(input: CreateTaskInput): Promise<Task> {
    if (this.mode === 'mock') return this.mock.enqueueTask(input);
    return this.request<Task>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async cancelTask(taskId: string): Promise<Task> {
    if (this.mode === 'mock') return this.mock.cancelTask(taskId);
    return this.request<Task>(`/api/tasks/${taskId}/cancel`, { method: 'POST' });
  }

  async reorderTasks(agentId: string, orderedTaskIds: string[]): Promise<Task[]> {
    if (this.mode === 'mock') return this.mock.reorderTasks(agentId, orderedTaskIds);
    return this.request<Task[]>(`/api/agents/${agentId}/queue/reorder`, {
      method: 'POST',
      body: JSON.stringify({ task_ids: orderedTaskIds }),
    });
  }

  async retryTask(taskId: string): Promise<Task> {
    if (this.mode === 'mock') return this.mock.retryTask(taskId);
    return this.request<Task>(`/api/tasks/${taskId}/retry`, { method: 'POST' });
  }

  async decideToolCall(toolCallId: string, decision: 'approve' | 'reject'): Promise<ToolCall> {
    if (this.mode === 'mock') return this.mock.decideToolCall(toolCallId, decision);
    return this.request<ToolCall>(`/api/tool-calls/${toolCallId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
  }

  private async request<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('Content-Type', 'application/json');
    if (this.sessionToken) {
      headers.set('Authorization', `Bearer ${this.sessionToken}`);
    }

    const res = await fetch(`${this.baseUrl}${path}`, { ...init, headers });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(text || `Error HTTP ${res.status} en ${path}`);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }
}
