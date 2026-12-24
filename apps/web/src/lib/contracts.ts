/**
 * Local stub contracts for B2 (Web UI) while B1 (packages/contracts) is in progress.
 * @todo Replace with generated TypeScript types from packages/contracts once B1 closes.
 */

export type AgentState =
  | 'idle'
  | 'working'
  | 'waiting_input'
  | 'out_of_tokens'
  | 'high_usage';

export type ActivityType =
  | 'programming'
  | 'planning'
  | 'testing'
  | 'infrastructure'
  | 'creative';

export type TaskStatus =
  | 'queued'
  | 'running'
  | 'waiting_input'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type ToolCallStatus =
  | 'pending'
  | 'approval_required'
  | 'running'
  | 'completed'
  | 'failed'
  | 'rejected';

export type MessageRole = 'system' | 'user' | 'assistant' | 'tool';

export type ConnectionHealth = 'connected' | 'reconnecting' | 'disconnected' | 'mock';

export interface ModelConnection {
  id: string;
  name: string;
  base_url: string;
  key_ref: string;
  default_model: string;
  created_at: string;
}

export interface CreateModelConnectionInput {
  name: string;
  base_url: string;
  api_key: string;
  default_model: string;
}

export interface UpdateModelConnectionInput {
  name?: string;
  base_url?: string;
  api_key?: string;
  default_model?: string;
}

export interface ConnectionTestResult {
  ok: boolean;
  latency_ms: number;
  model: string;
  message: string;
  tool_call_supported?: boolean;
  sample_tool_call?: {
    name: string;
    arguments: Record<string, unknown>;
  };
}

export interface Project {
  id: string;
  name: string;
  path: string;
  created_at: string;
}

export interface CreateProjectInput {
  name: string;
  path: string;
}

export interface UpdateProjectInput {
  name?: string;
  path?: string;
}

export interface Agent {
  id: string;
  project_id: string;
  name: string;
  color: string;
  symbol: string;
  model_connection_id: string;
  model: string;
  system_prompt: string;
  default_activity: ActivityType;
  state: AgentState;
  created_at: string;
}

export interface CreateAgentInput {
  project_id: string;
  name: string;
  color: string;
  symbol: string;
  model_connection_id: string;
  model: string;
  system_prompt: string;
  default_activity: ActivityType;
}

export interface UpdateAgentInput {
  project_id?: string;
  name?: string;
  color?: string;
  symbol?: string;
  model_connection_id?: string;
  model?: string;
  system_prompt?: string;
  default_activity?: ActivityType;
}

export interface Task {
  id: string;
  agent_id: string;
  project_id: string;
  activity: ActivityType;
  prompt: string;
  status: TaskStatus;
  position: number;
  created_at: string;
  started_at?: string;
  finished_at?: string;
  error?: string;
}

export interface CreateTaskInput {
  agent_id: string;
  project_id: string;
  activity: ActivityType;
  prompt: string;
}

export interface Message {
  id: string;
  task_id: string;
  role: MessageRole;
  content: string;
  created_at: string;
  streaming?: boolean;
}

export interface ToolCall {
  id: string;
  task_id: string;
  message_id: string;
  tool_name: string;
  args_json: string;
  status: ToolCallStatus;
  result?: string;
  diff?: string;
  requires_approval: boolean;
  reason?: string;
  created_at: string;
  decided_at?: string;
}

export interface UsageRecord {
  task_id: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  context_tokens: number;
  context_limit: number;
  created_at: string;
}

export type SseEvent =
  | {
      type: 'agent.state_changed';
      version: number;
      payload: { agent_id: string; state: AgentState; reason?: string };
    }
  | {
      type: 'task.updated';
      version: number;
      payload: { task: Task };
    }
  | {
      type: 'message.delta';
      version: number;
      payload: {
        task_id: string;
        message_id: string;
        role: MessageRole;
        delta: string;
        done?: boolean;
      };
    }
  | {
      type: 'tool_call.started';
      version: number;
      payload: { tool_call: ToolCall };
    }
  | {
      type: 'tool_call.approval_required';
      version: number;
      payload: { tool_call: ToolCall };
    }
  | {
      type: 'tool_call.finished';
      version: number;
      payload: { tool_call: ToolCall };
    }
  | {
      type: 'usage.updated';
      version: number;
      payload: { usage: UsageRecord };
    };

export const OPENROUTER_NEMOTRON_PRESET = {
  name: 'OpenRouter · Nemotron Free',
  base_url: 'https://openrouter.ai/api/v1',
  default_model: 'nvidia/nemotron-3-nano-30b-a3b:free',
  models: [
    'nvidia/nemotron-3-nano-30b-a3b:free',
    'nvidia/nemotron-nano-9b-v2:free',
    'nvidia/llama-3.1-nemotron-ultra-253b-v1:free',
  ],
} as const;

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  programming: 'Programación (Escritorios)',
  planning: 'Planificación (Sala de reuniones)',
  testing: 'Testing (Zona de pruebas)',
  infrastructure: 'Infraestructura (Servidores)',
  creative: 'Creativo (Espacio creativo)',
};

export const AGENT_STATE_LABELS: Record<AgentState, string> = {
  idle: 'Inactivo',
  working: 'Trabajando',
  waiting_input: 'Esperando aprobación',
  out_of_tokens: 'Sin tokens / Límite',
  high_usage: 'Uso alto de contexto',
};
