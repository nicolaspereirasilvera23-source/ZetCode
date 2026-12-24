import { AGENT_STATE_LABELS, type ToolCall } from '../../lib/contracts';
import { agentStateClass, escapeHtml, formatTime, toolStatusClass } from '../../lib/dom';
import type { ZetCodeState } from '../../lib/store';

export function renderTechnicalPanel(state: ZetCodeState): string {
  const agent = state.agents.find((a) => a.id === state.selectedAgentId);
  if (!agent) {
    return `
      <div class="card small muted">
        Selecciona un Zetito para inspeccionar su estado, tokens, logs y aprobaciones.
      </div>
    `;
  }

  const agentTasks = state.tasks.filter((t) => t.agent_id === agent.id);
  const queuedCount = agentTasks.filter((t) => t.status === 'queued').length;
  const activeTask = agentTasks.find(
    (t) => t.status === 'running' || t.status === 'waiting_input',
  );
  const selectedTask =
    agentTasks.find((t) => t.id === state.selectedTaskId) ?? activeTask ?? agentTasks[0];

  const messages = selectedTask ? (state.messagesByTask[selectedTask.id] ?? []) : [];
  const toolCalls = selectedTask ? (state.toolCallsByTask[selectedTask.id] ?? []) : [];
  const usage = selectedTask ? state.usageByTask[selectedTask.id] : undefined;

  const pendingApprovals = toolCalls.filter((tc) => tc.status === 'approval_required');

  const contextPct = usage
    ? Math.min(100, Math.round((usage.context_tokens / Math.max(1, usage.context_limit)) * 100))
    : 0;
  const isHighUsage = agent.state === 'high_usage' || contextPct >= 80;

  let signalHtml = '';
  if (agent.state === 'waiting_input') {
    signalHtml = `
      <div class="signal-banner warn">
        <span><strong>waiting_input:</strong> Este Zetito espera tu aprobación para continuar.</span>
      </div>
    `;
  } else if (agent.state === 'out_of_tokens') {
    signalHtml = `
      <div class="signal-banner danger">
        <span><strong>out_of_tokens:</strong> Se alcanzó el límite de tokens o rate limit del proveedor (401/402/429).</span>
      </div>
    `;
  } else if (isHighUsage) {
    signalHtml = `
      <div class="signal-banner warn">
        <span><strong>high_usage:</strong> El uso de contexto supera el 80 % (${contextPct}%).</span>
      </div>
    `;
  }

  const approvalsHtml = pendingApprovals
    .map(
      (tc) => `
      <div class="approval-box">
        <div class="task-row">
          <strong>Aprobación requerida: <code>${escapeHtml(tc.tool_name)}</code></strong>
          <span class="badge badge-waiting">waiting_input</span>
        </div>
        ${tc.reason ? `<div class="small muted">${escapeHtml(tc.reason)}</div>` : ''}
        <pre class="code-block">${escapeHtml(tc.args_json)}</pre>
        ${tc.diff ? renderDiffBlock(tc.diff) : ''}
        <div class="row" style="justify-content:flex-end">
          <button
            type="button"
            class="btn btn-danger btn-sm"
            data-action="reject-tool-call"
            data-tool-call-id="${escapeHtml(tc.id)}"
          >
            Rechazar
          </button>
          <button
            type="button"
            class="btn btn-ok btn-sm"
            data-action="approve-tool-call"
            data-tool-call-id="${escapeHtml(tc.id)}"
          >
            Aprobar ejecución
          </button>
        </div>
      </div>
    `,
    )
    .join('');

  const messagesHtml = messages
    .map(
      (msg) => `
      <div class="message-bubble ${msg.role === 'user' ? 'user' : ''}">
        <div class="task-row">
          <span class="message-role">${escapeHtml(msg.role)}${msg.streaming ? ' · streaming...' : ''}</span>
          <span class="small muted">${formatTime(msg.created_at)}</span>
        </div>
        <div class="message-content">${escapeHtml(msg.content || '...')}</div>
      </div>
    `,
    )
    .join('');

  const toolCallsHtml = toolCalls.map((tc) => renderToolCallCard(tc)).join('');

  return `
    <div class="card" style="display:flex;flex-direction:column;gap:10px">
      <div class="task-row">
        <div class="agent-identity">
          <span class="agent-avatar" style="background:${escapeHtml(agent.color)}">
            ${escapeHtml(agent.symbol)}
          </span>
          <div>
            <div><strong>${escapeHtml(agent.name)}</strong></div>
            <div class="small muted">${escapeHtml(agent.model)}</div>
          </div>
        </div>
        <span class="badge ${agentStateClass(agent.state)}">
          ${escapeHtml(AGENT_STATE_LABELS[agent.state])}
        </span>
      </div>

      <div class="agent-meta">
        <span>Tarea activa: ${activeTask ? escapeHtml(activeTask.id) : 'Ninguna'}</span>
        <span>En cola: ${queuedCount}</span>
      </div>

      ${
        usage
          ? `
          <div style="display:flex;flex-direction:column;gap:6px">
            <div class="agent-meta">
              <span>Tokens I/O: ${usage.input_tokens} in / ${usage.output_tokens} out</span>
              <span>Contexto: ${usage.context_tokens} / ${usage.context_limit} (${contextPct}%)</span>
            </div>
            <div class="usage-bar-track">
              <div class="usage-bar-fill ${isHighUsage ? 'high' : ''}" style="width:${contextPct}%"></div>
            </div>
          </div>
        `
          : '<div class="small muted">Sin métricas de uso registradas para esta tarea todavía.</div>'
      }
    </div>

    ${signalHtml}
    ${approvalsHtml}

    <div style="display:flex;flex-direction:column;gap:8px">
      <div class="task-row">
        <strong class="small muted" style="text-transform:uppercase;letter-spacing:0.04em">
          Conversación y logs ${selectedTask ? `· ${escapeHtml(selectedTask.id)}` : ''}
        </strong>
        ${
          selectedTask
            ? `<span class="small muted">${escapeHtml(selectedTask.activity)}</span>`
            : ''
        }
      </div>
      ${messagesHtml || '<div class="card small muted">Selecciona o encola una tarea para ver los logs.</div>'}
    </div>

    <div style="display:flex;flex-direction:column;gap:8px">
      <strong class="small muted" style="text-transform:uppercase;letter-spacing:0.04em">
        Tool calls (${toolCalls.length})
      </strong>
      ${toolCallsHtml || '<div class="card small muted">Sin tool calls en la tarea seleccionada.</div>'}
    </div>
  `;
}

function renderToolCallCard(tc: ToolCall): string {
  return `
    <div class="card" style="display:flex;flex-direction:column;gap:8px">
      <div class="task-row">
        <strong><code>${escapeHtml(tc.tool_name)}</code></strong>
        <span class="badge ${toolStatusClass(tc.status)}">${escapeHtml(tc.status)}</span>
      </div>
      <div>
        <div class="small muted" style="margin-bottom:4px">Argumentos</div>
        <pre class="code-block">${escapeHtml(tc.args_json)}</pre>
      </div>
      ${
        tc.result
          ? `
          <div>
            <div class="small muted" style="margin-bottom:4px">Resultado</div>
            <pre class="code-block">${escapeHtml(tc.result)}</pre>
          </div>
        `
          : ''
      }
      ${
        tc.diff
          ? `
          <div>
            <div class="small muted" style="margin-bottom:4px">Diff</div>
            ${renderDiffBlock(tc.diff)}
          </div>
        `
          : ''
      }
    </div>
  `;
}

function renderDiffBlock(diff: string): string {
  const lines = diff
    .split('\n')
    .map((line) => {
      const escaped = escapeHtml(line);
      if (line.startsWith('+') && !line.startsWith('+++')) {
        return `<span class="diff-line-add">${escaped}</span>`;
      }
      if (line.startsWith('-') && !line.startsWith('---')) {
        return `<span class="diff-line-del">${escaped}</span>`;
      }
      return escaped;
    })
    .join('\n');

  return `<pre class="code-block">${lines}</pre>`;
}
