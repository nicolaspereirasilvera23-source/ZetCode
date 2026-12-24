import { ACTIVITY_LABELS, type ActivityType, type Task } from '../../lib/contracts';
import { escapeHtml, formatTime, taskStatusClass } from '../../lib/dom';
import type { ZetCodeState } from '../../lib/store';

const TASK_STATUS_LABELS: Record<Task['status'], string> = {
  queued: 'En cola',
  running: 'Ejecutando',
  waiting_input: 'Esperando aprobación',
  completed: 'Completada',
  failed: 'Fallida',
  cancelled: 'Cancelada',
};

export function renderTaskPane(state: ZetCodeState): string {
  const agent = state.agents.find((a) => a.id === state.selectedAgentId);
  if (!agent) {
    return `
      <div class="card small muted">
        Selecciona o crea un Zetito en la columna izquierda para asignar tareas.
      </div>
    `;
  }

  const agentTasks = state.tasks.filter((t) => t.agent_id === agent.id);
  const activeTask = agentTasks.find(
    (t) => t.status === 'running' || t.status === 'waiting_input',
  );
  const queuedTasks = agentTasks
    .filter((t) => t.status === 'queued')
    .sort((a, b) => a.position - b.position);
  const historyTasks = agentTasks
    .filter((t) => t.status === 'completed' || t.status === 'failed' || t.status === 'cancelled')
    .sort((a, b) => (b.created_at > a.created_at ? 1 : -1));

  const activityOptions = (Object.keys(ACTIVITY_LABELS) as ActivityType[])
    .map(
      (act) => `
      <option value="${act}" ${agent.default_activity === act ? 'selected' : ''}>
        ${escapeHtml(ACTIVITY_LABELS[act])}
      </option>
    `,
    )
    .join('');

  return `
    <form id="form-task" class="card" style="display:flex;flex-direction:column;gap:10px">
      <div class="task-row">
        <strong>Nueva tarea para ${escapeHtml(agent.symbol)} ${escapeHtml(agent.name)}</strong>
        <span class="small muted">Cola FIFO</span>
      </div>
      <div class="field">
        <label for="task-activity">Actividad (espacio)</label>
        <select id="task-activity" name="activity" class="select">
          ${activityOptions}
        </select>
      </div>
      <div class="field">
        <label for="task-prompt">Prompt</label>
        <textarea
          id="task-prompt"
          name="prompt"
          class="textarea"
          required
          placeholder="Describe la tarea... (Tip en mock: incluye 'test' para aprobación de shell, '[high]' para high_usage o '[tokens]' para out_of_tokens)"
        ></textarea>
      </div>
      <div class="row" style="justify-content:space-between">
        <span class="small muted">1 tarea activa a la vez por Zetito</span>
        <button type="submit" class="btn btn-primary">Encolar tarea</button>
      </div>
    </form>

    <div style="display:flex;flex-direction:column;gap:8px">
      <strong class="small muted" style="text-transform:uppercase;letter-spacing:0.04em">
        Tarea activa
      </strong>
      ${
        activeTask
          ? renderTaskCard(activeTask, state.selectedTaskId === activeTask.id, {
              canCancel: true,
            })
          : '<div class="card small muted">Sin tarea activa en este momento.</div>'
      }
    </div>

    <div style="display:flex;flex-direction:column;gap:8px">
      <div class="task-row">
        <strong class="small muted" style="text-transform:uppercase;letter-spacing:0.04em">
          Cola pendiente (${queuedTasks.length})
        </strong>
      </div>
      ${
        queuedTasks.length > 0
          ? queuedTasks
              .map((task, idx) =>
                renderTaskCard(task, state.selectedTaskId === task.id, {
                  canCancel: true,
                  canMoveUp: idx > 0,
                  canMoveDown: idx < queuedTasks.length - 1,
                }),
              )
              .join('')
          : '<div class="card small muted">No hay tareas pendientes en cola.</div>'
      }
    </div>

    <div style="display:flex;flex-direction:column;gap:8px">
      <strong class="small muted" style="text-transform:uppercase;letter-spacing:0.04em">
        Historial (${historyTasks.length})
      </strong>
      ${
        historyTasks.length > 0
          ? historyTasks
              .map((task) =>
                renderTaskCard(task, state.selectedTaskId === task.id, {
                  canRetry: task.status === 'failed' || task.status === 'cancelled',
                }),
              )
              .join('')
          : '<div class="card small muted">Aún no hay historial de tareas.</div>'
      }
    </div>
  `;
}

function renderTaskCard(
  task: Task,
  isSelected: boolean,
  options: {
    canCancel?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    canRetry?: boolean;
  },
): string {
  return `
    <div class="task-item ${isSelected ? 'selected' : ''}">
      <button
        type="button"
        data-action="select-task"
        data-task-id="${escapeHtml(task.id)}"
        style="all:unset;cursor:pointer;display:flex;flex-direction:column;gap:6px;width:100%"
      >
        <div class="task-row">
          <span class="badge ${taskStatusClass(task.status)}">
            ${escapeHtml(TASK_STATUS_LABELS[task.status])}
          </span>
          <span class="small muted">${escapeHtml(task.activity)} · ${formatTime(task.created_at)}</span>
        </div>
        <div class="task-prompt">${escapeHtml(task.prompt)}</div>
        ${
          task.error
            ? `<div class="small" style="color:#fca5a5">${escapeHtml(task.error)}</div>`
            : ''
        }
      </button>
      <div class="row" style="justify-content:flex-end">
        ${
          options.canMoveUp
            ? `<button type="button" class="btn btn-sm" data-action="move-task-up" data-task-id="${escapeHtml(task.id)}" title="Subir en cola">↑</button>`
            : ''
        }
        ${
          options.canMoveDown
            ? `<button type="button" class="btn btn-sm" data-action="move-task-down" data-task-id="${escapeHtml(task.id)}" title="Bajar en cola">↓</button>`
            : ''
        }
        ${
          options.canCancel
            ? `<button type="button" class="btn btn-danger btn-sm" data-action="cancel-task" data-task-id="${escapeHtml(task.id)}">Cancelar</button>`
            : ''
        }
        ${
          options.canRetry
            ? `<button type="button" class="btn btn-sm" data-action="retry-task" data-task-id="${escapeHtml(task.id)}">Reintentar</button>`
            : ''
        }
      </div>
    </div>
  `;
}
