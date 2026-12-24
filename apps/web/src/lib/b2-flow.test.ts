import test from 'node:test';
import assert from 'node:assert/strict';
import { ZetCodeApiClient } from './api-client.ts';
import { ZetCodeStore } from './store.ts';
import { OPENROUTER_NEMOTRON_PRESET } from './contracts.ts';

async function waitFor(predicate: () => boolean, timeoutMs = 4000): Promise<void> {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) {
      throw new Error('Timeout esperando condición en flujo B2');
    }
    await new Promise((r) => setTimeout(r, 40));
  }
}

test('Flujo completo B2 (H2): proveedor, proyecto, Zetito, cola FIFO, aprobación y señales', async () => {
  const api = new ZetCodeApiClient({ mode: 'mock' });
  const store = new ZetCodeStore(api);
  await store.init();

  // 1. Proveedor + tests
  const conn = await store.createConnection({
    name: OPENROUTER_NEMOTRON_PRESET.name,
    base_url: OPENROUTER_NEMOTRON_PRESET.base_url,
    default_model: OPENROUTER_NEMOTRON_PRESET.default_model,
    api_key: 'sk-or-v1-demo',
  });
  const testConn = await store.testConnection(conn.id);
  assert.equal(testConn.ok, true);
  const testTools = await store.testToolCalling(conn.id);
  assert.equal(testTools.tool_call_supported, true);

  // 2. Proyecto + Zetito
  const project = await store.createProject({
    name: 'Repo Prueba',
    path: 'C:\\temp\\repo-prueba',
  });
  const agent = await store.createAgent({
    project_id: project.id,
    name: 'Koda',
    color: '#22c55e',
    symbol: '▲',
    model_connection_id: conn.id,
    model: OPENROUTER_NEMOTRON_PRESET.default_model,
    system_prompt: 'Asistente de pruebas.',
    default_activity: 'testing',
  });
  assert.equal(store.getState().selectedAgentId, agent.id);

  // 3. Encolar tarea con aprobación shell + segunda tarea en cola FIFO
  const task1 = await store.enqueueTask({
    agent_id: agent.id,
    project_id: project.id,
    activity: 'testing',
    prompt: 'Ejecutar test y build',
  });
  const task2 = await store.enqueueTask({
    agent_id: agent.id,
    project_id: project.id,
    activity: 'programming',
    prompt: 'Revisar documentación',
  });

  // Esperar a que task1 entre en waiting_input
  await waitFor(() => {
    const t = store.getState().tasks.find((item) => item.id === task1.id);
    return t?.status === 'waiting_input';
  });

  const pendingTc = (store.getState().toolCallsByTask[task1.id] ?? []).find(
    (tc) => tc.status === 'approval_required',
  );
  assert.ok(pendingTc, 'Debe existir una tool call esperando aprobación');

  // Aprobar shell y esperar a que task1 y task2 completen en orden FIFO
  await store.decideToolCall(pendingTc.id, 'approve');
  await waitFor(() => {
    const t1 = store.getState().tasks.find((item) => item.id === task1.id);
    const t2 = store.getState().tasks.find((item) => item.id === task2.id);
    return t1?.status === 'completed' && t2?.status === 'completed';
  }, 6000);

  // 4. Simular out_of_tokens y luego reintentar
  const tokenTask = await store.enqueueTask({
    agent_id: agent.id,
    project_id: project.id,
    activity: 'programming',
    prompt: 'Simular [tokens]',
  });
  await waitFor(() => {
    const t = store.getState().tasks.find((item) => item.id === tokenTask.id);
    return t?.status === 'failed';
  });
  const updatedAgent = store.getState().agents.find((a) => a.id === agent.id);
  assert.equal(updatedAgent?.state, 'out_of_tokens');

  store.teardownRealtime();
});
