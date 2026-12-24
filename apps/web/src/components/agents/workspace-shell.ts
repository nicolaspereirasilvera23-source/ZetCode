import { renderAgentSidebar, renderManagementModal, type ManagementTab } from '../../features/agent-management/renderers';
import { renderTaskPane } from '../../features/task-management/renderers';
import { OPENROUTER_NEMOTRON_PRESET, type ActivityType, type Agent, type ConnectionHealth } from '../../lib/contracts';
import { escapeHtml } from '../../lib/dom';
import { zetcodeStore, type ZetCodeState } from '../../lib/store';
import { renderTechnicalPanel } from '../panels/technical-panel';

const HEALTH_LABELS: Record<ConnectionHealth, { label: string; cls: string }> = {
  mock: { label: 'Mock local (B2)', cls: 'badge-working' },
  connected: { label: 'SSE Conectado', cls: 'badge-ok' },
  reconnecting: { label: 'Reconectando SSE...', cls: 'badge-waiting' },
  disconnected: { label: 'Desconectado', cls: 'badge-danger' },
};

export function mountWorkspaceShell(root: HTMLElement): () => void {
  let modalOpen = false;
  let activeTab: ManagementTab = 'agents';
  let editingAgent: Agent | null = null;
  let draftPrompt = '';
  let draftActivity: ActivityType | null = null;

  const render = (state: ZetCodeState) => {
    const promptEl = root.querySelector<HTMLTextAreaElement>('#task-prompt');
    const activityEl = root.querySelector<HTMLSelectElement>('#task-activity');
    if (promptEl) draftPrompt = promptEl.value;
    if (activityEl) draftActivity = activityEl.value as ActivityType;

    const healthInfo = HEALTH_LABELS[state.connectionHealth];

    root.innerHTML = `
      <div class="app-shell">
        <header class="topbar">
          <div class="brand">
            <span class="brand-mark">Z</span>
            <span>ZetCode</span>
            <span class="badge ${healthInfo.cls}">${escapeHtml(healthInfo.label)}</span>
          </div>
          <div class="topbar-actions">
            <button type="button" class="btn btn-sm" data-action="open-modal" data-tab="providers">Proveedores</button>
            <button type="button" class="btn btn-sm" data-action="open-modal" data-tab="projects">Proyectos</button>
            <button type="button" class="btn btn-primary btn-sm" data-action="open-modal" data-tab="agents">+ Nuevo Zetito</button>
            <button type="button" class="btn btn-sm" data-action="reset-demo">Reiniciar demo</button>
          </div>
        </header>

        ${
          state.errorBanner
            ? `
            <div class="error-banner">
              <span>${escapeHtml(state.errorBanner)}</span>
              <button type="button" class="btn btn-sm" data-action="clear-error">Descartar</button>
            </div>
          `
            : ''
        }

        <main class="workspace-grid">
          <section class="pane">
            <div class="pane-header">
              <h2 class="pane-title">Zetitos (${state.agents.length})</h2>
              <button type="button" class="btn btn-sm" data-action="open-modal" data-tab="agents">+</button>
            </div>
            <div class="pane-body">
              ${renderAgentSidebar(state)}
            </div>
          </section>

          <section class="pane">
            <div class="pane-header">
              <h2 class="pane-title">Tareas y cola FIFO</h2>
            </div>
            <div class="pane-body">
              ${renderTaskPane(state)}
            </div>
          </section>

          <section class="pane">
            <div class="pane-header">
              <h2 class="pane-title">Panel técnico y aprobaciones</h2>
            </div>
            <div class="pane-body">
              ${renderTechnicalPanel(state)}
            </div>
          </section>
        </main>

        ${modalOpen ? renderManagementModal(state, activeTab, editingAgent) : ''}
      </div>
    `;

    const nextPromptEl = root.querySelector<HTMLTextAreaElement>('#task-prompt');
    const nextActivityEl = root.querySelector<HTMLSelectElement>('#task-activity');
    if (nextPromptEl && draftPrompt) nextPromptEl.value = draftPrompt;
    if (nextActivityEl && draftActivity) nextActivityEl.value = draftActivity;
  };

  const onClick = async (event: Event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    const actionEl = target.closest<HTMLElement>('[data-action]');
    if (!actionEl) return;

    const action = actionEl.dataset.action;
    if (action === 'backdrop-close' && target !== actionEl) return;

    const state = zetcodeStore.getState();

    switch (action) {
      case 'open-modal': {
        activeTab = (actionEl.dataset.tab as ManagementTab) || 'agents';
        editingAgent = null;
        modalOpen = true;
        render(state);
        break;
      }
      case 'close-modal':
      case 'backdrop-close': {
        modalOpen = false;
        editingAgent = null;
        render(state);
        break;
      }
      case 'switch-tab': {
        activeTab = (actionEl.dataset.tab as ManagementTab) || 'agents';
        editingAgent = null;
        render(state);
        break;
      }
      case 'fill-openrouter-preset': {
        const nameInput = root.querySelector<HTMLInputElement>('#conn-name');
        const urlInput = root.querySelector<HTMLInputElement>('#conn-base-url');
        const modelInput = root.querySelector<HTMLInputElement>('#conn-model');
        if (nameInput) nameInput.value = OPENROUTER_NEMOTRON_PRESET.name;
        if (urlInput) urlInput.value = OPENROUTER_NEMOTRON_PRESET.base_url;
        if (modelInput) modelInput.value = OPENROUTER_NEMOTRON_PRESET.default_model;
        break;
      }
      case 'select-agent': {
        const agentId = actionEl.dataset.agentId;
        if (agentId) {
          draftPrompt = '';
          draftActivity = null;
          await zetcodeStore.selectAgent(agentId);
        }
        break;
      }
      case 'edit-agent': {
        const agentId = actionEl.dataset.agentId;
        editingAgent = state.agents.find((a) => a.id === agentId) ?? null;
        activeTab = 'agents';
        modalOpen = true;
        render(state);
        break;
      }
      case 'delete-agent': {
        const agentId = actionEl.dataset.agentId;
        if (agentId) await zetcodeStore.deleteAgent(agentId);
        break;
      }
      case 'test-connection': {
        const connId = actionEl.dataset.connectionId;
        if (connId) await zetcodeStore.testConnection(connId);
        break;
      }
      case 'test-tool-calling': {
        const connId = actionEl.dataset.connectionId;
        if (connId) await zetcodeStore.testToolCalling(connId);
        break;
      }
      case 'delete-connection': {
        const connId = actionEl.dataset.connectionId;
        if (connId) await zetcodeStore.deleteConnection(connId);
        break;
      }
      case 'delete-project': {
        const projId = actionEl.dataset.projectId;
        if (projId) await zetcodeStore.deleteProject(projId);
        break;
      }
      case 'select-task': {
        const taskId = actionEl.dataset.taskId;
        if (taskId) await zetcodeStore.selectTask(taskId);
        break;
      }
      case 'cancel-task': {
        const taskId = actionEl.dataset.taskId;
        if (taskId) await zetcodeStore.cancelTask(taskId);
        break;
      }
      case 'retry-task': {
        const taskId = actionEl.dataset.taskId;
        if (taskId) await zetcodeStore.retryTask(taskId);
        break;
      }
      case 'move-task-up':
      case 'move-task-down': {
        const taskId = actionEl.dataset.taskId;
        if (!taskId || !state.selectedAgentId) break;
        const queued = state.tasks
          .filter((t) => t.agent_id === state.selectedAgentId && t.status === 'queued')
          .sort((a, b) => a.position - b.position);
        const idx = queued.findIndex((t) => t.id === taskId);
        if (idx === -1) break;
        const swapWith = action === 'move-task-up' ? idx - 1 : idx + 1;
        if (swapWith < 0 || swapWith >= queued.length) break;
        const ids = queued.map((t) => t.id);
        [ids[idx], ids[swapWith]] = [ids[swapWith], ids[idx]];
        await zetcodeStore.reorderTasks(state.selectedAgentId, ids);
        break;
      }
      case 'approve-tool-call': {
        const tcId = actionEl.dataset.toolCallId;
        if (tcId) await zetcodeStore.decideToolCall(tcId, 'approve');
        break;
      }
      case 'reject-tool-call': {
        const tcId = actionEl.dataset.toolCallId;
        if (tcId) await zetcodeStore.decideToolCall(tcId, 'reject');
        break;
      }
      case 'reset-demo': {
        draftPrompt = '';
        draftActivity = null;
        zetcodeStore.resetDemoData();
        break;
      }
      case 'clear-error': {
        zetcodeStore.clearError();
        break;
      }
    }
  };

  const onSubmit = async (event: Event) => {
    const form = event.target as HTMLFormElement | null;
    if (!form) return;
    event.preventDefault();

    const data = new FormData(form);
    const state = zetcodeStore.getState();

    if (form.id === 'form-connection') {
      await zetcodeStore.createConnection({
        name: String(data.get('name') ?? ''),
        base_url: String(data.get('base_url') ?? ''),
        default_model: String(data.get('default_model') ?? ''),
        api_key: String(data.get('api_key') ?? ''),
      });
    } else if (form.id === 'form-project') {
      await zetcodeStore.createProject({
        name: String(data.get('name') ?? ''),
        path: String(data.get('path') ?? ''),
      });
    } else if (form.id === 'form-agent') {
      const agentId = String(data.get('agent_id') ?? '');
      const payload = {
        name: String(data.get('name') ?? ''),
        project_id: String(data.get('project_id') ?? ''),
        color: String(data.get('color') ?? '#38bdf8'),
        symbol: String(data.get('symbol') ?? '⚡'),
        model_connection_id: String(data.get('model_connection_id') ?? ''),
        model: String(data.get('model') ?? ''),
        default_activity: String(data.get('default_activity') ?? 'programming') as ActivityType,
        system_prompt: String(data.get('system_prompt') ?? ''),
      };
      if (agentId) {
        await zetcodeStore.updateAgent(agentId, payload);
      } else {
        await zetcodeStore.createAgent(payload);
      }
      modalOpen = false;
      editingAgent = null;
      render(zetcodeStore.getState());
    } else if (form.id === 'form-task') {
      const agent = state.agents.find((a) => a.id === state.selectedAgentId);
      if (!agent) return;
      const prompt = String(data.get('prompt') ?? '').trim();
      if (!prompt) return;
      draftPrompt = '';
      draftActivity = null;
      await zetcodeStore.enqueueTask({
        agent_id: agent.id,
        project_id: agent.project_id,
        activity: String(data.get('activity') ?? agent.default_activity) as ActivityType,
        prompt,
      });
    }
  };

  root.addEventListener('click', onClick);
  root.addEventListener('submit', onSubmit);

  const unsubscribe = zetcodeStore.subscribe(render);
  void zetcodeStore.init();

  return () => {
    unsubscribe();
    root.removeEventListener('click', onClick);
    root.removeEventListener('submit', onSubmit);
    zetcodeStore.teardownRealtime();
  };
}
