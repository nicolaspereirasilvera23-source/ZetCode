import type { AgentState, TaskStatus, ToolCallStatus } from './contracts';

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function formatTime(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('es-UY', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function agentStateClass(state: AgentState): string {
  switch (state) {
    case 'working':
      return 'badge-working';
    case 'waiting_input':
      return 'badge-waiting';
    case 'out_of_tokens':
      return 'badge-danger';
    case 'high_usage':
      return 'badge-warn';
    default:
      return 'badge-idle';
  }
}

export function taskStatusClass(status: TaskStatus): string {
  switch (status) {
    case 'running':
      return 'badge-working';
    case 'waiting_input':
      return 'badge-waiting';
    case 'completed':
      return 'badge-ok';
    case 'failed':
      return 'badge-danger';
    case 'cancelled':
      return 'badge-muted';
    default:
      return 'badge-idle';
  }
}

export function toolStatusClass(status: ToolCallStatus): string {
  switch (status) {
    case 'approval_required':
      return 'badge-waiting';
    case 'running':
      return 'badge-working';
    case 'completed':
      return 'badge-ok';
    case 'rejected':
    case 'failed':
      return 'badge-danger';
    default:
      return 'badge-idle';
  }
}
