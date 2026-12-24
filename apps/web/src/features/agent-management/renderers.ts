import {
  ACTIVITY_LABELS,
  AGENT_STATE_LABELS,
  OPENROUTER_NEMOTRON_PRESET,
  type ActivityType,
  type Agent,
} from '../../lib/contracts';
import { agentStateClass, escapeHtml } from '../../lib/dom';
import type { ZetCodeState } from '../../lib/store';

export type ManagementTab = 'agents' | 'providers' | 'projects';

export function renderAgentSidebar(state: ZetCodeState): string {
  const { agents, projects, tasks, selectedAgentId } = state;

  if (agents.length === 0) {
    return `
      <div class="card">
        <div class="small muted">No hay Zetitos configurados todavía.</div>
        <div style="margin-top:10px">
          <button class="btn btn-primary btn-sm" data-action="open-modal" data-tab="agents">
            + Crear primer Zetito
          </button>
        </div>
      </div>
    `;
  }

  return agents
    .map((agent) => {
      const project = projects.find((p) => p.id === agent.project_id);
      const agentTasks = tasks.filter((t) => t.agent_id === agent.id);
      const queuedCount = agentTasks.filter((t) => t.status === 'queued').length;
      const isSelected = agent.id === selectedAgentId;

      return `
        <div class="agent-card ${isSelected ? 'selected' : ''}">
          <button
            type="button"
            data-action="select-agent"
            data-agent-id="${escapeHtml(agent.id)}"
            style="all:unset;cursor:pointer;display:flex;flex-direction:column;gap:6px;width:100%"
          >
            <div class="agent-head">
              <div class="agent-identity">
                <span class="agent-avatar" style="background:${escapeHtml(agent.color)}">
                  ${escapeHtml(agent.symbol)}
                </span>
                <span>${escapeHtml(agent.name)}</span>
              </div>
              <span class="badge ${agentStateClass(agent.state)}">
                ${escapeHtml(AGENT_STATE_LABELS[agent.state])}
              </span>
            </div>
            <div class="agent-meta">
              <span>${escapeHtml(project?.name ?? 'Sin proyecto')}</span>
              <span>Cola: ${queuedCount}</span>
            </div>
            <div class="small muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
              ${escapeHtml(agent.model)}
            </div>
          </button>
          <div class="row" style="justify-content:flex-end;margin-top:2px">
            <button
              type="button"
              class="btn btn-sm"
              data-action="edit-agent"
              data-agent-id="${escapeHtml(agent.id)}"
            >
              Editar
            </button>
            <button
              type="button"
              class="btn btn-danger btn-sm"
              data-action="delete-agent"
              data-agent-id="${escapeHtml(agent.id)}"
            >
              Eliminar
            </button>
          </div>
        </div>
      `;
    })
    .join('');
}

export function renderManagementModal(
  state: ZetCodeState,
  activeTab: ManagementTab,
  editingAgent: Agent | null,
): string {
  const { connections, projects, lastConnectionTest } = state;

  let bodyHtml = '';

  if (activeTab === 'providers') {
    const listHtml = connections
      .map((conn) => {
        const test = lastConnectionTest[conn.id];
        return `
          <div class="card" style="display:flex;flex-direction:column;gap:8px">
            <div class="task-row">
              <div>
                <strong>${escapeHtml(conn.name)}</strong>
                <div class="small muted">${escapeHtml(conn.base_url)} · ${escapeHtml(conn.default_model)}</div>
                <div class="small muted">Key ref: <code>${escapeHtml(conn.key_ref)}</code></div>
              </div>
              <div class="row">
                <button class="btn btn-sm" data-action="test-connection" data-connection-id="${escapeHtml(conn.id)}">
                  Probar conexión
                </button>
                <button class="btn btn-sm" data-action="test-tool-calling" data-connection-id="${escapeHtml(conn.id)}">
                  Probar tool calling
                </button>
                <button class="btn btn-danger btn-sm" data-action="delete-connection" data-connection-id="${escapeHtml(conn.id)}">
                  Eliminar
                </button>
              </div>
            </div>
            ${
              test
                ? `<div class="small" style="color:${test.ok ? '#86efac' : '#fca5a5'}">
                    ${test.ok ? '✓' : '✕'} ${escapeHtml(test.message)} (${test.latency_ms} ms)
                  </div>`
                : ''
            }
          </div>
        `;
      })
      .join('');

    bodyHtml = `
      <div class="row" style="justify-content:space-between">
        <strong>Conexiones OpenAI-compatible</strong>
        <button type="button" class="btn btn-sm" data-action="fill-openrouter-preset">
          Cargar preset OpenRouter + Nemotron Free
        </button>
      </div>
      ${listHtml || '<div class="small muted">No hay conexiones configuradas.</div>'}
      <form id="form-connection" class="card" style="display:flex;flex-direction:column;gap:10px">
        <strong>Nueva conexión</strong>
        <div class="form-grid">
          <div class="field">
            <label for="conn-name">Nombre visible</label>
            <input id="conn-name" name="name" class="input" required placeholder="OpenRouter Nemotron Free" />
          </div>
          <div class="field">
            <label for="conn-base-url">Base URL</label>
            <input id="conn-base-url" name="base_url" class="input" required placeholder="https://openrouter.ai/api/v1" />
          </div>
          <div class="field">
            <label for="conn-model">Modelo por defecto</label>
            <input id="conn-model" name="default_model" class="input" list="nemotron-models" required placeholder="${escapeHtml(OPENROUTER_NEMOTRON_PRESET.default_model)}" />
            <datalist id="nemotron-models">
              ${OPENROUTER_NEMOTRON_PRESET.models
                .map((m) => `<option value="${escapeHtml(m)}"></option>`)
                .join('')}
            </datalist>
          </div>
          <div class="field">
            <label for="conn-api-key">API Key (se guarda en keychain / ref)</label>
            <input id="conn-api-key" name="api_key" type="password" class="input" required placeholder="sk-or-v1-..." />
          </div>
        </div>
        <div class="row" style="justify-content:flex-end">
          <button type="submit" class="btn btn-primary">Guardar conexión</button>
        </div>
      </form>
    `;
  } else if (activeTab === 'projects') {
    const listHtml = projects
      .map(
        (proj) => `
        <div class="card task-row">
          <div>
            <strong>${escapeHtml(proj.name)}</strong>
            <div class="small muted"><code>${escapeHtml(proj.path)}</code></div>
          </div>
          <button class="btn btn-danger btn-sm" data-action="delete-project" data-project-id="${escapeHtml(proj.id)}">
            Eliminar
          </button>
        </div>
      `,
      )
      .join('');

    bodyHtml = `
      <strong>Proyectos (workspaces locales)</strong>
      ${listHtml || '<div class="small muted">No hay proyectos registrados.</div>'}
      <form id="form-project" class="card" style="display:flex;flex-direction:column;gap:10px">
        <strong>Nuevo proyecto</strong>
        <div class="form-grid">
          <div class="field">
            <label for="proj-name">Nombre visible</label>
            <input id="proj-name" name="name" class="input" required placeholder="Mi proyecto" />
          </div>
          <div class="field">
            <label for="proj-path">Ruta de carpeta (input web en H2; diálogo nativo en B4)</label>
            <input id="proj-path" name="path" class="input" required placeholder="C:\\Users\\...\\mi-repo" />
          </div>
        </div>
        <div class="row" style="justify-content:flex-end">
          <button type="submit" class="btn btn-primary">Agregar proyecto</button>
        </div>
      </form>
    `;
  } else {
    const activityOptions = (Object.keys(ACTIVITY_LABELS) as ActivityType[])
      .map(
        (act) => `
        <option value="${act}" ${editingAgent?.default_activity === act ? 'selected' : ''}>
          ${escapeHtml(ACTIVITY_LABELS[act])}
        </option>
      `,
      )
      .join('');

    const projectOptions = projects
      .map(
        (p) => `
        <option value="${escapeHtml(p.id)}" ${editingAgent?.project_id === p.id ? 'selected' : ''}>
          ${escapeHtml(p.name)}
        </option>
      `,
      )
      .join('');

    const connOptions = connections
      .map(
        (c) => `
        <option value="${escapeHtml(c.id)}" ${editingAgent?.model_connection_id === c.id ? 'selected' : ''}>
          ${escapeHtml(c.name)}
        </option>
      `,
      )
      .join('');

    bodyHtml = `
      <form id="form-agent" class="card" style="display:flex;flex-direction:column;gap:10px">
        <input type="hidden" name="agent_id" value="${escapeHtml(editingAgent?.id ?? '')}" />
        <strong>${editingAgent ? `Editar Zetito: ${escapeHtml(editingAgent.name)}` : 'Nuevo Zetito'}</strong>
        <div class="form-grid">
          <div class="field">
            <label for="agent-name">Nombre</label>
            <input id="agent-name" name="name" class="input" required value="${escapeHtml(editingAgent?.name ?? '')}" placeholder="Nexo" />
          </div>
          <div class="field">
            <label for="agent-project">Proyecto</label>
            <select id="agent-project" name="project_id" class="select" required>
              ${projectOptions}
            </select>
          </div>
          <div class="field">
            <label for="agent-color">Color de identidad</label>
            <input id="agent-color" name="color" type="color" class="input" style="height:36px;padding:3px" value="${escapeHtml(editingAgent?.color ?? '#38bdf8')}" />
          </div>
          <div class="field">
            <label for="agent-symbol">Símbolo</label>
            <input id="agent-symbol" name="symbol" class="input" maxlength="4" value="${escapeHtml(editingAgent?.symbol ?? '⚡')}" />
          </div>
          <div class="field">
            <label for="agent-conn">Conexión</label>
            <select id="agent-conn" name="model_connection_id" class="select" required>
              ${connOptions}
            </select>
          </div>
          <div class="field">
            <label for="agent-model">Modelo</label>
            <input id="agent-model" name="model" class="input" required value="${escapeHtml(editingAgent?.model ?? OPENROUTER_NEMOTRON_PRESET.default_model)}" />
          </div>
        </div>
        <div class="field">
          <label for="agent-activity">Actividad por defecto</label>
          <select id="agent-activity" name="default_activity" class="select">
            ${activityOptions}
          </select>
        </div>
        <div class="field">
          <label for="agent-prompt">System prompt</label>
          <textarea id="agent-prompt" name="system_prompt" class="textarea" placeholder="Instrucciones base del Zetito...">${escapeHtml(editingAgent?.system_prompt ?? '')}</textarea>
        </div>
        <div class="row" style="justify-content:flex-end">
          <button type="button" class="btn" data-action="close-modal">Cancelar</button>
          <button type="submit" class="btn btn-primary">${editingAgent ? 'Guardar cambios' : 'Crear Zetito'}</button>
        </div>
      </form>
    `;
  }

  return `
    <div class="modal-backdrop" data-action="backdrop-close">
      <div class="modal" role="dialog" aria-modal="true">
        <div class="modal-header">
          <strong>Configuración de ZetCode</strong>
          <button type="button" class="btn btn-sm" data-action="close-modal">Cerrar</button>
        </div>
        <div class="modal-tabs">
          <button type="button" class="btn btn-sm ${activeTab === 'agents' ? 'btn-primary' : ''}" data-action="switch-tab" data-tab="agents">Zetitos</button>
          <button type="button" class="btn btn-sm ${activeTab === 'providers' ? 'btn-primary' : ''}" data-action="switch-tab" data-tab="providers">Proveedores</button>
          <button type="button" class="btn btn-sm ${activeTab === 'projects' ? 'btn-primary' : ''}" data-action="switch-tab" data-tab="projects">Proyectos</button>
        </div>
        <div class="modal-body">
          ${bodyHtml}
        </div>
      </div>
    </div>
  `;
}
