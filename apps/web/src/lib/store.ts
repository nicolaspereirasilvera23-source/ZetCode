import { ZetCodeApiClient, type ApiMode } from './api-client.ts';
import type {
  Agent,
  ConnectionHealth,
  ConnectionTestResult,
  CreateAgentInput,
  CreateModelConnectionInput,
  CreateProjectInput,
  CreateTaskInput,
  Message,
  ModelConnection,
  Project,
  SseEvent,
  Task,
  ToolCall,
  UpdateAgentInput,
  UpdateModelConnectionInput,
  UpdateProjectInput,
  UsageRecord,
} from './contracts.ts';
import { LiveSseClient } from './sse-client.ts';

export interface ZetCodeState {
  mode: ApiMode;
  connectionHealth: ConnectionHealth;
  errorBanner: string | null;
  connections: ModelConnection[];
  projects: Project[];
  agents: Agent[];
  tasks: Task[];
  messagesByTask: Record<string, Message[]>;
  toolCallsByTask: Record<string, ToolCall[]>;
  usageByTask: Record<string, UsageRecord>;
  selectedAgentId: string | null;
  selectedTaskId: string | null;
  lastConnectionTest: Record<string, ConnectionTestResult>;
}

export type StateListener = (state: ZetCodeState) => void;

/**
 * Centralized reactive store for ZetCode B2 UI.
 */
export class ZetCodeStore {
  private api: ZetCodeApiClient;
  private sse: LiveSseClient | null = null;
  private unsubMock: (() => void) | null = null;
  private readonly listeners = new Set<StateListener>();
  private state: ZetCodeState = {
    mode: 'mock',
    connectionHealth: 'mock',
    errorBanner: null,
    connections: [],
    projects: [],
    agents: [],
    tasks: [],
    messagesByTask: {},
    toolCallsByTask: {},
    usageByTask: {},
    selectedAgentId: null,
    selectedTaskId: null,
    lastConnectionTest: {},
  };

  constructor(api?: ZetCodeApiClient) {
    this.api = api ?? new ZetCodeApiClient({ mode: 'mock' });
  }

  getState(): ZetCodeState {
    return this.state;
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  async init(): Promise<void> {
    this.teardownRealtime();

    if (this.api.mode === 'mock') {
      this.setState({ connectionHealth: 'mock', mode: 'mock', errorBanner: null });
      this.unsubMock = this.api.mock.subscribe((ev) => this.handleEvent(ev));
    } else {
      this.sse = new LiveSseClient({
        baseUrl: this.api.baseUrl,
        sessionToken: this.api.sessionToken,
      });
      this.sse.onEvent((ev) => this.handleEvent(ev));
      this.sse.onHealth((health, error) => {
        this.setState({ connectionHealth: health, errorBanner: error ?? null });
      });
      this.sse.connect();
    }

    await this.refreshAll();
  }

  async refreshAll(): Promise<void> {
    try {
      const [connections, projects, agents, tasks] = await Promise.all([
        this.api.listConnections(),
        this.api.listProjects(),
        this.api.listAgents(),
        this.api.listTasks(),
      ]);

      const selectedAgentId =
        agents.some((a) => a.id === this.state.selectedAgentId)
          ? this.state.selectedAgentId
          : (agents[0]?.id ?? null);

      const agentTasks = tasks.filter((t) => t.agent_id === selectedAgentId);
      const selectedTaskId =
        tasks.some((t) => t.id === this.state.selectedTaskId)
          ? this.state.selectedTaskId
          : (agentTasks.find((t) => t.status === 'running' || t.status === 'waiting_input')?.id ??
            agentTasks[agentTasks.length - 1]?.id ??
            null);

      this.setState({
        connections,
        projects,
        agents,
        tasks,
        selectedAgentId,
        selectedTaskId,
      });

      if (selectedTaskId) {
        await this.loadTaskDetails(selectedTaskId);
      }
    } catch (err) {
      this.setState({
        errorBanner: err instanceof Error ? err.message : 'Error cargando estado inicial',
      });
    }
  }

  async selectAgent(agentId: string): Promise<void> {
    const agentTasks = this.state.tasks.filter((t) => t.agent_id === agentId);
    const active =
      agentTasks.find((t) => t.status === 'running' || t.status === 'waiting_input') ??
      agentTasks[agentTasks.length - 1] ??
      null;
    this.setState({
      selectedAgentId: agentId,
      selectedTaskId: active?.id ?? null,
    });
    if (active) {
      await this.loadTaskDetails(active.id);
    }
  }

  async selectTask(taskId: string): Promise<void> {
    this.setState({ selectedTaskId: taskId });
    await this.loadTaskDetails(taskId);
  }

  async loadTaskDetails(taskId: string): Promise<void> {
    const [messages, toolCalls, usage] = await Promise.all([
      this.api.getTaskMessages(taskId),
      this.api.getTaskToolCalls(taskId),
      this.api.getTaskUsage(taskId),
    ]);
    this.setState({
      messagesByTask: { ...this.state.messagesByTask, [taskId]: messages },
      toolCallsByTask: { ...this.state.toolCallsByTask, [taskId]: toolCalls },
      usageByTask: usage
        ? { ...this.state.usageByTask, [taskId]: usage }
        : this.state.usageByTask,
    });
  }

  async createConnection(input: CreateModelConnectionInput): Promise<ModelConnection> {
    const created = await this.api.createConnection(input);
    this.setState({ connections: [...this.state.connections, created] });
    return created;
  }

  async updateConnection(id: string, input: UpdateModelConnectionInput): Promise<ModelConnection> {
    const updated = await this.api.updateConnection(id, input);
    this.setState({
      connections: this.state.connections.map((c) => (c.id === id ? updated : c)),
    });
    return updated;
  }

  async deleteConnection(id: string): Promise<void> {
    await this.api.deleteConnection(id);
    this.setState({
      connections: this.state.connections.filter((c) => c.id !== id),
    });
  }

  async testConnection(id: string): Promise<ConnectionTestResult> {
    const result = await this.api.testConnection(id);
    this.setState({
      lastConnectionTest: { ...this.state.lastConnectionTest, [id]: result },
    });
    return result;
  }

  async testToolCalling(id: string): Promise<ConnectionTestResult> {
    const result = await this.api.testToolCalling(id);
    this.setState({
      lastConnectionTest: { ...this.state.lastConnectionTest, [id]: result },
    });
    return result;
  }

  async createProject(input: CreateProjectInput): Promise<Project> {
    const created = await this.api.createProject(input);
    this.setState({ projects: [...this.state.projects, created] });
    return created;
  }

  async updateProject(id: string, input: UpdateProjectInput): Promise<Project> {
    const updated = await this.api.updateProject(id, input);
    this.setState({
      projects: this.state.projects.map((p) => (p.id === id ? updated : p)),
    });
    return updated;
  }

  async deleteProject(id: string): Promise<void> {
    await this.api.deleteProject(id);
    this.setState({
      projects: this.state.projects.filter((p) => p.id !== id),
    });
  }

  async createAgent(input: CreateAgentInput): Promise<Agent> {
    const created = await this.api.createAgent(input);
    this.setState({
      agents: [...this.state.agents, created],
      selectedAgentId: created.id,
    });
    return created;
  }

  async updateAgent(id: string, input: UpdateAgentInput): Promise<Agent> {
    const updated = await this.api.updateAgent(id, input);
    this.setState({
      agents: this.state.agents.map((a) => (a.id === id ? updated : a)),
    });
    return updated;
  }

  async deleteAgent(id: string): Promise<void> {
    await this.api.deleteAgent(id);
    const agents = this.state.agents.filter((a) => a.id !== id);
    const selectedAgentId =
      this.state.selectedAgentId === id ? (agents[0]?.id ?? null) : this.state.selectedAgentId;
    this.setState({
      agents,
      tasks: this.state.tasks.filter((t) => t.agent_id !== id),
      selectedAgentId,
    });
  }

  async enqueueTask(input: CreateTaskInput): Promise<Task> {
    const task = await this.api.enqueueTask(input);
    const exists = this.state.tasks.some((t) => t.id === task.id);
    this.setState({
      tasks: exists ? this.state.tasks : [...this.state.tasks, task],
      selectedAgentId: task.agent_id,
      selectedTaskId: task.id,
    });
    await this.loadTaskDetails(task.id);
    return task;
  }

  async cancelTask(taskId: string): Promise<void> {
    await this.api.cancelTask(taskId);
  }

  async reorderTasks(agentId: string, orderedTaskIds: string[]): Promise<void> {
    const updated = await this.api.reorderTasks(agentId, orderedTaskIds);
    const others = this.state.tasks.filter((t) => t.agent_id !== agentId);
    this.setState({ tasks: [...others, ...updated] });
  }

  async retryTask(taskId: string): Promise<Task> {
    const retried = await this.api.retryTask(taskId);
    const exists = this.state.tasks.some((t) => t.id === retried.id);
    this.setState({
      tasks: exists ? this.state.tasks : [...this.state.tasks, retried],
      selectedTaskId: retried.id,
    });
    await this.loadTaskDetails(retried.id);
    return retried;
  }

  async decideToolCall(toolCallId: string, decision: 'approve' | 'reject'): Promise<void> {
    await this.api.decideToolCall(toolCallId, decision);
  }

  resetDemoData(): void {
    if (this.api.mode === 'mock') {
      this.api.mock.resetDemoData();
      this.setState({
        messagesByTask: {},
        toolCallsByTask: {},
        usageByTask: {},
        lastConnectionTest: {},
      });
      void this.refreshAll();
    }
  }

  clearError(): void {
    this.setState({ errorBanner: null });
  }

  teardownRealtime(): void {
    if (this.unsubMock) {
      this.unsubMock();
      this.unsubMock = null;
    }
    if (this.sse) {
      this.sse.disconnect();
      this.sse = null;
    }
  }

  private handleEvent(event: SseEvent): void {
    switch (event.type) {
      case 'agent.state_changed': {
        this.setState({
          agents: this.state.agents.map((a) =>
            a.id === event.payload.agent_id ? { ...a, state: event.payload.state } : a,
          ),
        });
        break;
      }
      case 'task.updated': {
        const updated = event.payload.task;
        const exists = this.state.tasks.some((t) => t.id === updated.id);
        this.setState({
          tasks: exists
            ? this.state.tasks.map((t) => (t.id === updated.id ? updated : t))
            : [...this.state.tasks, updated],
        });
        break;
      }
      case 'message.delta': {
        const { task_id, message_id, role, delta, done } = event.payload;
        const current = this.state.messagesByTask[task_id] ?? [];
        const existing = current.find((m) => m.id === message_id);
        const nextList = existing
          ? current.map((m) =>
              m.id === message_id
                ? { ...m, content: m.content + delta, streaming: !done }
                : m,
            )
          : [
              ...current,
              {
                id: message_id,
                task_id,
                role,
                content: delta,
                created_at: new Date().toISOString(),
                streaming: !done,
              },
            ];
        this.setState({
          messagesByTask: { ...this.state.messagesByTask, [task_id]: nextList },
        });
        break;
      }
      case 'tool_call.started':
      case 'tool_call.approval_required':
      case 'tool_call.finished': {
        const tc = event.payload.tool_call;
        const current = this.state.toolCallsByTask[tc.task_id] ?? [];
        const exists = current.some((item) => item.id === tc.id);
        const nextList = exists
          ? current.map((item) => (item.id === tc.id ? tc : item))
          : [...current, tc];
        this.setState({
          toolCallsByTask: { ...this.state.toolCallsByTask, [tc.task_id]: nextList },
        });
        break;
      }
      case 'usage.updated': {
        const usage = event.payload.usage;
        this.setState({
          usageByTask: { ...this.state.usageByTask, [usage.task_id]: usage },
        });
        break;
      }
    }
  }

  private setState(partial: Partial<ZetCodeState>): void {
    this.state = { ...this.state, ...partial };
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}

export const zetcodeStore = new ZetCodeStore();
