import {
  OPENROUTER_NEMOTRON_PRESET,
  type Agent,
  type ConnectionTestResult,
  type CreateAgentInput,
  type CreateModelConnectionInput,
  type CreateProjectInput,
  type CreateTaskInput,
  type Message,
  type ModelConnection,
  type Project,
  type SseEvent,
  type Task,
  type ToolCall,
  type UpdateAgentInput,
  type UpdateModelConnectionInput,
  type UpdateProjectInput,
  type UsageRecord,
} from './contracts.ts';
import type { SseEventListener } from './sse-client.ts';

const STORAGE_KEY = 'zetcode.b2.mock.v1';

interface MockDb {
  connections: ModelConnection[];
  projects: Project[];
  agents: Agent[];
  tasks: Task[];
  messages: Message[];
  toolCalls: ToolCall[];
  usage: UsageRecord[];
}

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function createSeedDb(): MockDb {
  const createdAt = nowIso();
  const connId = 'conn_openrouter_free';
  const projId = 'proj_zetcode';
  const agent1Id = 'agent_nexo';
  const agent2Id = 'agent_aura';
  const doneTaskId = 'task_seed_done';

  return {
    connections: [
      {
        id: connId,
        name: OPENROUTER_NEMOTRON_PRESET.name,
        base_url: OPENROUTER_NEMOTRON_PRESET.base_url,
        key_ref: 'keychain:zetcode/openrouter_free',
        default_model: OPENROUTER_NEMOTRON_PRESET.default_model,
        created_at: createdAt,
      },
    ],
    projects: [
      {
        id: projId,
        name: 'ZetCode MVP',
        path: 'C:\\Users\\akumi\\documents\\neztlabs\\zetcode',
        created_at: createdAt,
      },
    ],
    agents: [
      {
        id: agent1Id,
        project_id: projId,
        name: 'Nexo',
        color: '#38bdf8',
        symbol: '⚡',
        model_connection_id: connId,
        model: OPENROUTER_NEMOTRON_PRESET.default_model,
        system_prompt:
          'Eres Nexo, Zetito especialista en backend Go y arquitectura limpia. Valida rutas dentro del workspace.',
        default_activity: 'programming',
        state: 'idle',
        created_at: createdAt,
      },
      {
        id: agent2Id,
        project_id: projId,
        name: 'Aura',
        color: '#a78bfa',
        symbol: '◈',
        model_connection_id: connId,
        model: OPENROUTER_NEMOTRON_PRESET.default_model,
        system_prompt:
          'Eres Aura, Zetito de diseño técnico y pruebas. Revisa especificaciones antes de implementar.',
        default_activity: 'planning',
        state: 'idle',
        created_at: createdAt,
      },
    ],
    tasks: [
      {
        id: doneTaskId,
        agent_id: agent1Id,
        project_id: projId,
        activity: 'programming',
        prompt: 'Inspecciona README.md y resume el estado actual del proyecto.',
        status: 'completed',
        position: 0,
        created_at: createdAt,
        started_at: createdAt,
        finished_at: createdAt,
      },
    ],
    messages: [
      {
        id: 'msg_seed_user',
        task_id: doneTaskId,
        role: 'user',
        content: 'Inspecciona README.md y resume el estado actual del proyecto.',
        created_at: createdAt,
      },
      {
        id: 'msg_seed_assistant',
        task_id: doneTaskId,
        role: 'assistant',
        content:
          'Leí `README.md`. ZetCode está en etapa de validación y definición del MVP con frontend en `apps/web` (Astro) y backend Go en desarrollo.',
        created_at: createdAt,
      },
    ],
    toolCalls: [
      {
        id: 'tc_seed_read',
        task_id: doneTaskId,
        message_id: 'msg_seed_assistant',
        tool_name: 'read_file',
        args_json: JSON.stringify({ path: 'README.md' }, null, 2),
        status: 'completed',
        result: '61 líneas leídas desde README.md',
        requires_approval: false,
        created_at: createdAt,
        decided_at: createdAt,
      },
    ],
    usage: [
      {
        task_id: doneTaskId,
        model: OPENROUTER_NEMOTRON_PRESET.default_model,
        input_tokens: 640,
        output_tokens: 185,
        context_tokens: 825,
        context_limit: 32768,
        created_at: createdAt,
      },
    ],
  };
}

/**
 * Local mock backend simulating B1 REST + SSE behavior for H2 development.
 */
export class MockBackend {
  private db: MockDb;
  private version = 1;
  private readonly listeners = new Set<SseEventListener>();
  private readonly activeTimers = new Map<string, ReturnType<typeof setTimeout>[]>();
  private readonly pendingApprovals = new Map<
    string,
    (decision: 'approve' | 'reject') => void
  >();

  constructor() {
    this.db = this.loadDb();
  }

  subscribe(listener: SseEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  resetDemoData(): void {
    for (const timers of this.activeTimers.values()) {
      timers.forEach(clearTimeout);
    }
    this.activeTimers.clear();
    this.pendingApprovals.clear();
    this.db = createSeedDb();
    this.saveDb();
  }

  listConnections(): ModelConnection[] {
    return structuredClone(this.db.connections);
  }

  createConnection(input: CreateModelConnectionInput): ModelConnection {
    const conn: ModelConnection = {
      id: makeId('conn'),
      name: input.name.trim(),
      base_url: input.base_url.trim().replace(/\/+$/, ''),
      key_ref: `keychain:zetcode/${makeId('key')}`,
      default_model: input.default_model.trim(),
      created_at: nowIso(),
    };
    this.db.connections.push(conn);
    this.saveDb();
    return structuredClone(conn);
  }

  updateConnection(id: string, input: UpdateModelConnectionInput): ModelConnection {
    const conn = this.db.connections.find((c) => c.id === id);
    if (!conn) throw new Error('Conexión no encontrada');
    if (input.name !== undefined) conn.name = input.name.trim();
    if (input.base_url !== undefined) conn.base_url = input.base_url.trim().replace(/\/+$/, '');
    if (input.default_model !== undefined) conn.default_model = input.default_model.trim();
    if (input.api_key) conn.key_ref = `keychain:zetcode/${makeId('key')}`;
    this.saveDb();
    return structuredClone(conn);
  }

  deleteConnection(id: string): void {
    this.db.connections = this.db.connections.filter((c) => c.id !== id);
    this.saveDb();
  }

  async testConnection(id: string): Promise<ConnectionTestResult> {
    const conn = this.db.connections.find((c) => c.id === id);
    if (!conn) throw new Error('Conexión no encontrada');
    await this.delay(320);
    const validUrl = conn.base_url.startsWith('http://') || conn.base_url.startsWith('https://');
    return {
      ok: validUrl && conn.default_model.length > 0,
      latency_ms: 184,
      model: conn.default_model,
      message: validUrl
        ? `Credenciales y modelo "${conn.default_model}" verificados (simulación local).`
        : 'Base URL inválida.',
    };
  }

  async testToolCalling(id: string): Promise<ConnectionTestResult> {
    const conn = this.db.connections.find((c) => c.id === id);
    if (!conn) throw new Error('Conexión no encontrada');
    await this.delay(420);
    return {
      ok: true,
      latency_ms: 265,
      model: conn.default_model,
      tool_call_supported: true,
      message: `Tool calling verificado con ${conn.default_model} (read_file).`,
      sample_tool_call: {
        name: 'read_file',
        arguments: { path: 'README.md' },
      },
    };
  }

  listProjects(): Project[] {
    return structuredClone(this.db.projects);
  }

  createProject(input: CreateProjectInput): Project {
    const proj: Project = {
      id: makeId('proj'),
      name: input.name.trim(),
      path: input.path.trim(),
      created_at: nowIso(),
    };
    this.db.projects.push(proj);
    this.saveDb();
    return structuredClone(proj);
  }

  updateProject(id: string, input: UpdateProjectInput): Project {
    const proj = this.db.projects.find((p) => p.id === id);
    if (!proj) throw new Error('Proyecto no encontrado');
    if (input.name !== undefined) proj.name = input.name.trim();
    if (input.path !== undefined) proj.path = input.path.trim();
    this.saveDb();
    return structuredClone(proj);
  }

  deleteProject(id: string): void {
    this.db.projects = this.db.projects.filter((p) => p.id !== id);
    this.saveDb();
  }

  listAgents(): Agent[] {
    return structuredClone(this.db.agents);
  }

  createAgent(input: CreateAgentInput): Agent {
    const agent: Agent = {
      id: makeId('agent'),
      project_id: input.project_id,
      name: input.name.trim(),
      color: input.color,
      symbol: input.symbol.trim() || '◆',
      model_connection_id: input.model_connection_id,
      model: input.model.trim(),
      system_prompt: input.system_prompt.trim(),
      default_activity: input.default_activity,
      state: 'idle',
      created_at: nowIso(),
    };
    this.db.agents.push(agent);
    this.saveDb();
    return structuredClone(agent);
  }

  updateAgent(id: string, input: UpdateAgentInput): Agent {
    const agent = this.db.agents.find((a) => a.id === id);
    if (!agent) throw new Error('Zetito no encontrado');
    Object.assign(agent, {
      ...(input.project_id !== undefined ? { project_id: input.project_id } : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.symbol !== undefined ? { symbol: input.symbol.trim() || '◆' } : {}),
      ...(input.model_connection_id !== undefined
        ? { model_connection_id: input.model_connection_id }
        : {}),
      ...(input.model !== undefined ? { model: input.model.trim() } : {}),
      ...(input.system_prompt !== undefined ? { system_prompt: input.system_prompt.trim() } : {}),
      ...(input.default_activity !== undefined
        ? { default_activity: input.default_activity }
        : {}),
    });
    this.saveDb();
    return structuredClone(agent);
  }

  deleteAgent(id: string): void {
    this.db.agents = this.db.agents.filter((a) => a.id !== id);
    this.db.tasks = this.db.tasks.filter((t) => t.agent_id !== id);
    this.saveDb();
  }

  listTasks(agentId?: string): Task[] {
    const tasks = agentId
      ? this.db.tasks.filter((t) => t.agent_id === agentId)
      : this.db.tasks;
    return structuredClone(tasks);
  }

  getTaskMessages(taskId: string): Message[] {
    return structuredClone(this.db.messages.filter((m) => m.task_id === taskId));
  }

  getTaskToolCalls(taskId: string): ToolCall[] {
    return structuredClone(this.db.toolCalls.filter((tc) => tc.task_id === taskId));
  }

  getTaskUsage(taskId: string): UsageRecord | undefined {
    const rec = this.db.usage.find((u) => u.task_id === taskId);
    return rec ? structuredClone(rec) : undefined;
  }

  enqueueTask(input: CreateTaskInput): Task {
    const queuedForAgent = this.db.tasks.filter(
      (t) => t.agent_id === input.agent_id && t.status === 'queued',
    );
    const task: Task = {
      id: makeId('task'),
      agent_id: input.agent_id,
      project_id: input.project_id,
      activity: input.activity,
      prompt: input.prompt.trim(),
      status: 'queued',
      position: queuedForAgent.length,
      created_at: nowIso(),
    };
    this.db.tasks.push(task);
    this.db.messages.push({
      id: makeId('msg'),
      task_id: task.id,
      role: 'user',
      content: task.prompt,
      created_at: nowIso(),
    });
    this.saveDb();
    this.emit({ type: 'task.updated', version: ++this.version, payload: { task: structuredClone(task) } });
    this.pumpAgentQueue(input.agent_id);
    return structuredClone(task);
  }

  cancelTask(taskId: string): Task {
    const task = this.db.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error('Tarea no encontrada');

    if (task.status === 'queued') {
      task.status = 'cancelled';
      task.finished_at = nowIso();
      this.recomputePositions(task.agent_id);
      this.saveDb();
      this.emit({ type: 'task.updated', version: ++this.version, payload: { task: structuredClone(task) } });
      return structuredClone(task);
    }

    if (task.status === 'running' || task.status === 'waiting_input') {
      const timers = this.activeTimers.get(taskId) ?? [];
      timers.forEach(clearTimeout);
      this.activeTimers.delete(taskId);

      for (const tc of this.db.toolCalls) {
        if (tc.task_id === taskId && tc.status === 'approval_required') {
          tc.status = 'rejected';
          tc.result = 'Tarea cancelada por el usuario';
          tc.decided_at = nowIso();
          this.pendingApprovals.delete(tc.id);
          this.emit({
            type: 'tool_call.finished',
            version: ++this.version,
            payload: { tool_call: structuredClone(tc) },
          });
        }
      }

      task.status = 'cancelled';
      task.finished_at = nowIso();
      task.error = 'Cancelada por el usuario';
      this.setAgentState(task.agent_id, 'idle');
      this.saveDb();
      this.emit({ type: 'task.updated', version: ++this.version, payload: { task: structuredClone(task) } });
      this.pumpAgentQueue(task.agent_id);
    }

    return structuredClone(task);
  }

  reorderTasks(agentId: string, orderedTaskIds: string[]): Task[] {
    const queued = this.db.tasks.filter((t) => t.agent_id === agentId && t.status === 'queued');
    const orderMap = new Map(orderedTaskIds.map((id, idx) => [id, idx]));
    queued.sort((a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999));
    queued.forEach((task, idx) => {
      task.position = idx;
      this.emit({ type: 'task.updated', version: ++this.version, payload: { task: structuredClone(task) } });
    });
    this.saveDb();
    return this.listTasks(agentId);
  }

  retryTask(taskId: string): Task {
    const original = this.db.tasks.find((t) => t.id === taskId);
    if (!original) throw new Error('Tarea no encontrada');
    return this.enqueueTask({
      agent_id: original.agent_id,
      project_id: original.project_id,
      activity: original.activity,
      prompt: original.prompt,
    });
  }

  decideToolCall(toolCallId: string, decision: 'approve' | 'reject'): ToolCall {
    const tc = this.db.toolCalls.find((item) => item.id === toolCallId);
    if (!tc) throw new Error('Tool call no encontrada');
    const resolver = this.pendingApprovals.get(toolCallId);
    if (resolver) {
      this.pendingApprovals.delete(toolCallId);
      resolver(decision);
    }
    return structuredClone(tc);
  }

  private pumpAgentQueue(agentId: string): void {
    const active = this.db.tasks.find(
      (t) => t.agent_id === agentId && (t.status === 'running' || t.status === 'waiting_input'),
    );
    if (active) return;

    const next = this.db.tasks
      .filter((t) => t.agent_id === agentId && t.status === 'queued')
      .sort((a, b) => a.position - b.position)[0];
    if (!next) return;

    this.runSimulatedTask(next);
  }

  private runSimulatedTask(task: Task): void {
    const agent = this.db.agents.find((a) => a.id === task.agent_id);
    if (!agent) return;

    task.status = 'running';
    task.started_at = nowIso();
    this.recomputePositions(task.agent_id);
    this.saveDb();
    this.emit({ type: 'task.updated', version: ++this.version, payload: { task: structuredClone(task) } });

    const lowerPrompt = task.prompt.toLowerCase();
    const simulateOutOfTokens = lowerPrompt.includes('[tokens]') || lowerPrompt.includes('out_of_tokens');
    const simulateHighUsage = lowerPrompt.includes('[high]') || lowerPrompt.includes('high_usage');
    const needsShellApproval =
      lowerPrompt.includes('test') ||
      lowerPrompt.includes('build') ||
      lowerPrompt.includes('shell') ||
      lowerPrompt.includes('comando') ||
      lowerPrompt.includes('run');

    this.setAgentState(agent.id, simulateHighUsage ? 'high_usage' : 'working');

    const assistantMsgId = makeId('msg');
    this.db.messages.push({
      id: assistantMsgId,
      task_id: task.id,
      role: 'assistant',
      content: '',
      created_at: nowIso(),
      streaming: true,
    });

    const usage: UsageRecord = {
      task_id: task.id,
      model: agent.model,
      input_tokens: 920,
      output_tokens: 0,
      context_tokens: simulateHighUsage ? 27500 : 1200,
      context_limit: 32768,
      created_at: nowIso(),
    };
    this.db.usage.push(usage);
    this.emit({ type: 'usage.updated', version: ++this.version, payload: { usage: structuredClone(usage) } });

    const schedule = (fn: () => void, ms: number) => {
      const t = setTimeout(fn, ms);
      const list = this.activeTimers.get(task.id) ?? [];
      list.push(t);
      this.activeTimers.set(task.id, list);
    };

    if (simulateOutOfTokens) {
      schedule(() => {
        if (task.status === 'cancelled') return;
        this.appendDelta(task.id, assistantMsgId, 'Iniciando análisis del workspace...', false);
      }, 250);
      schedule(() => {
        if (task.status === 'cancelled') return;
        task.status = 'failed';
        task.finished_at = nowIso();
        task.error = '429 / out_of_tokens: límite de tokens o rate limit alcanzado en el proveedor.';
        this.setAgentState(agent.id, 'out_of_tokens');
        this.saveDb();
        this.emit({ type: 'task.updated', version: ++this.version, payload: { task: structuredClone(task) } });
      }, 900);
      return;
    }

    schedule(() => {
      if (task.status === 'cancelled') return;
      this.appendDelta(
        task.id,
        assistantMsgId,
        `Analizando solicitud en **${task.activity}** con \`${agent.model}\`...\n`,
        false,
      );
    }, 200);

    const readTcId = makeId('tc');
    schedule(() => {
      if (task.status === 'cancelled') return;
      const readTc: ToolCall = {
        id: readTcId,
        task_id: task.id,
        message_id: assistantMsgId,
        tool_name: 'read_file',
        args_json: JSON.stringify({ path: 'apps/web/package.json' }, null, 2),
        status: 'running',
        requires_approval: false,
        created_at: nowIso(),
      };
      this.db.toolCalls.push(readTc);
      this.emit({
        type: 'tool_call.started',
        version: ++this.version,
        payload: { tool_call: structuredClone(readTc) },
      });
    }, 550);

    schedule(() => {
      if (task.status === 'cancelled') return;
      const tc = this.db.toolCalls.find((item) => item.id === readTcId);
      if (tc) {
        tc.status = 'completed';
        tc.result = '{"name":"@zetcode/web","dependencies":{"astro":"^7.5.2"}}';
        tc.decided_at = nowIso();
        this.emit({
          type: 'tool_call.finished',
          version: ++this.version,
          payload: { tool_call: structuredClone(tc) },
        });
      }
      usage.output_tokens += 95;
      usage.context_tokens += 240;
      this.emit({ type: 'usage.updated', version: ++this.version, payload: { usage: structuredClone(usage) } });
    }, 950);

    if (!needsShellApproval) {
      const editTcId = makeId('tc');
      schedule(() => {
        if (task.status === 'cancelled') return;
        const editTc: ToolCall = {
          id: editTcId,
          task_id: task.id,
          message_id: assistantMsgId,
          tool_name: 'edit_file',
          args_json: JSON.stringify({ path: 'docs/notes.md' }, null, 2),
          status: 'completed',
          requires_approval: false,
          result: 'Archivo actualizado dentro del workspace',
          diff: `--- a/docs/notes.md\n+++ b/docs/notes.md\n@@ -1,2 +1,3 @@\n # Notas\n+Actualizado por ${agent.name} (${task.activity})`,
          created_at: nowIso(),
          decided_at: nowIso(),
        };
        this.db.toolCalls.push(editTc);
        this.emit({
          type: 'tool_call.finished',
          version: ++this.version,
          payload: { tool_call: structuredClone(editTc) },
        });
      }, 1300);

      schedule(() => {
        if (task.status === 'cancelled') return;
        this.completeTask(task, agent, assistantMsgId, usage, 'Listo. Se revisó el workspace y se completó la tarea.');
      }, 1750);
      return;
    }

    schedule(() => {
      if (task.status === 'cancelled') return;
      const shellTcId = makeId('tc');
      const shellTc: ToolCall = {
        id: shellTcId,
        task_id: task.id,
        message_id: assistantMsgId,
        tool_name: 'shell',
        args_json: JSON.stringify(
          { command: 'npm run build', cwd: 'apps/web' },
          null,
          2,
        ),
        status: 'approval_required',
        requires_approval: true,
        reason: 'shell siempre requiere aprobación explícita en el MVP',
        created_at: nowIso(),
      };
      this.db.toolCalls.push(shellTc);
      task.status = 'waiting_input';
      this.setAgentState(agent.id, 'waiting_input');
      this.saveDb();
      this.emit({ type: 'task.updated', version: ++this.version, payload: { task: structuredClone(task) } });
      this.emit({
        type: 'tool_call.approval_required',
        version: ++this.version,
        payload: { tool_call: structuredClone(shellTc) },
      });

      this.pendingApprovals.set(shellTcId, (decision) => {
        if (task.status === 'cancelled') return;
        shellTc.decided_at = nowIso();
        if (decision === 'approve') {
          shellTc.status = 'completed';
          shellTc.result = 'astro build: 1 página generada en 1.1s (exit code 0).';
          task.status = 'running';
          this.setAgentState(agent.id, simulateHighUsage ? 'high_usage' : 'working');
          this.emit({ type: 'task.updated', version: ++this.version, payload: { task: structuredClone(task) } });
          this.emit({
            type: 'tool_call.finished',
            version: ++this.version,
            payload: { tool_call: structuredClone(shellTc) },
          });
          setTimeout(() => {
            if (task.status === 'cancelled') return;
            this.completeTask(
              task,
              agent,
              assistantMsgId,
              usage,
              'Comando `npm run build` aprobado y ejecutado con éxito.',
            );
          }, 500);
        } else {
          shellTc.status = 'rejected';
          shellTc.result = 'Error de tool: ejecución rechazada por el usuario.';
          task.status = 'running';
          this.setAgentState(agent.id, simulateHighUsage ? 'high_usage' : 'working');
          this.emit({ type: 'task.updated', version: ++this.version, payload: { task: structuredClone(task) } });
          this.emit({
            type: 'tool_call.finished',
            version: ++this.version,
            payload: { tool_call: structuredClone(shellTc) },
          });
          setTimeout(() => {
            if (task.status === 'cancelled') return;
            this.completeTask(
              task,
              agent,
              assistantMsgId,
              usage,
              'El comando `shell` fue rechazado; replanteo la respuesta sin ejecutar comandos locales.',
            );
          }, 500);
        }
      });
    }, 1350);
  }

  private completeTask(
    task: Task,
    agent: Agent,
    assistantMsgId: string,
    usage: UsageRecord,
    finalText: string,
  ): void {
    this.appendDelta(task.id, assistantMsgId, `\n${finalText}`, true);
    usage.output_tokens += 140;
    usage.context_tokens += 320;
    this.emit({ type: 'usage.updated', version: ++this.version, payload: { usage: structuredClone(usage) } });

    task.status = 'completed';
    task.finished_at = nowIso();
    this.setAgentState(agent.id, 'idle');
    this.activeTimers.delete(task.id);
    this.saveDb();
    this.emit({ type: 'task.updated', version: ++this.version, payload: { task: structuredClone(task) } });
    this.pumpAgentQueue(agent.id);
  }

  private appendDelta(taskId: string, messageId: string, delta: string, done: boolean): void {
    const msg = this.db.messages.find((m) => m.id === messageId);
    if (msg) {
      msg.content += delta;
      msg.streaming = !done;
    }
    this.emit({
      type: 'message.delta',
      version: ++this.version,
      payload: { task_id: taskId, message_id: messageId, role: 'assistant', delta, done },
    });
  }

  private setAgentState(agentId: string, state: Agent['state']): void {
    const agent = this.db.agents.find((a) => a.id === agentId);
    if (!agent || agent.state === state) return;
    agent.state = state;
    this.emit({
      type: 'agent.state_changed',
      version: ++this.version,
      payload: { agent_id: agentId, state },
    });
  }

  private recomputePositions(agentId: string): void {
    const queued = this.db.tasks
      .filter((t) => t.agent_id === agentId && t.status === 'queued')
      .sort((a, b) => a.position - b.position);
    queued.forEach((t, idx) => {
      t.position = idx;
    });
  }

  private emit(event: SseEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private loadDb(): MockDb {
    if (typeof localStorage === 'undefined') return createSeedDb();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createSeedDb();
      const parsed = JSON.parse(raw) as MockDb;
      if (!parsed.agents || !parsed.projects || !parsed.connections) return createSeedDb();
      // Recover interrupted tasks on reload consistently
      for (const task of parsed.tasks) {
        if (task.status === 'running' || task.status === 'waiting_input') {
          task.status = 'failed';
          task.error = 'Interrumpida al recargar la sesión.';
          task.finished_at = nowIso();
        }
      }
      for (const agent of parsed.agents) {
        agent.state = 'idle';
      }
      return parsed;
    } catch {
      return createSeedDb();
    }
  }

  private saveDb(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.db));
    } catch {
      // Ignore storage quota errors in mock mode
    }
  }
}
