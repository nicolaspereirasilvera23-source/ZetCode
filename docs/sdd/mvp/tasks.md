# Tareas — MVP de ZetCode

Plan de trabajo por hitos. Cada hito tiene un checklist y un criterio de salida verificable. H0 se ejecuta primero; el resto sigue el orden indicado salvo dependencias explícitas.

> Plan de ejecución: el recorrido por bloques B0–B5 con fases, entregables y gates de salida está en [action-plan.md](action-plan.md). Este documento mantiene los checklists por hito.

## H0 — Spike Nemotron

Validar empíricamente el camino crítico: cliente OpenAI-compatible en Go contra OpenRouter free Nemotron con streaming, tool call y uso.

### Checklist

- [ ] Crear un cliente mínimo OpenAI-compatible en Go (chat completions con streaming y `tools`).
- [ ] Configurar OpenRouter con una API key `:free` y seleccionar un modelo Nemotron free.
- [ ] Implementar un round-trip de la tool call `read_file`.
- [ ] Implementar un round-trip de la tool call `shell` con aprobación simulada.
- [ ] Registrar stream, tool calls, uso de tokens y errores observados.
- [ ] Documentar hallazgos y ajustes a los defaults.

### Preguntas empíricas a responder

Estas preguntas no se deciden en papel; se responden construyendo y ejecutando el prototipo:

- [ ] **Tool calling real de Nemotron free**: fiabilidad, formato de tool calls, streaming, campos de razonamiento y uso de tokens en cada variante `:free`.
- [ ] **Usage en streaming**: si OpenRouter devuelve tokens en streaming o hace falta `stream_options.include_usage` / estimación.
- [ ] **Rate limits y errores reales** (401/402/429, contexto excedido): mapeo concreto a `out_of_tokens` / `high_usage` y reintentos.
- [ ] **Capacidad de coding multi-paso** del modelo gratuito: si no alcanza, definir preset/fallback alternativo.
- [ ] **Latencia y forma del stream** para calibrar SSE y la UI.
- [ ] **Shell en Windows**: comportamiento real de PowerShell/cmd lanzado desde el sidecar Go.
- [ ] **UX de aprobaciones**: si auto-aprobar writes dentro del workspace es cómodo o conviene pedir confirmación; ajustar según uso real.
- [ ] **Empaquetado**: tamaño/arranque del sidecar Go con SQLite CGO-free dentro de Tauri.

**Criterio de salida:** round-trip real con `read_file` y `shell` aprobada que termina la tarea.

## H1 — Backend core

### Checklist

- [ ] Definir contratos OpenAPI 3.1 y esquemas de eventos SSE en `packages/contracts`.
- [ ] Generar tipos TypeScript para `apps/web` desde los contratos.
- [ ] Implementar los módulos `agents`, `projects`, `tasks`, `office` y `realtime` con sus puertos.
- [ ] Implementar los adapters SQLite (WAL, `modernc.org/sqlite`) y bus de eventos en proceso.
- [ ] Implementar el loop del agente: streaming, tool calls, aprobaciones, cancelación, límites y uso.
- [ ] Implementar las tools `read_file`, `write_file`/`edit_file`, `list_files`/`glob`, `grep` y `shell` con validación de workspace.
- [ ] Exponer REST + SSE en `127.0.0.1` con token de sesión.
- [ ] Escribir contract tests en Go y tests de los flujos de dominio.

**Criterio de salida:** flujos de dominio cubiertos por tests; eventos consistentes.

## H2 — Web UI funcional

### Checklist

- [ ] Gestión de conexiones/proveedores: preset OpenRouter/Nemotron free, test de conexión y test de tool calling.
- [ ] Gestión de proyectos y Zetitos.
- [ ] Gestión de tareas: burbuja de prompt, cola, cancelar, reordenar, reintentar e historial.
- [ ] Panel técnico: estado del agente, modelo, tokens, tarea activa y cola.
- [ ] Conversación/logs y tool calls con argumentos, resultado y diff.
- [ ] Aprobaciones inline.
- [ ] Cliente REST/SSE consumiendo los tipos generados desde `packages/contracts`.

**Criterio de salida:** flujo completo usable sin la escena 3D.

## H3 — Oficina 3D

### Checklist

- [ ] Escena isométrica Three.js con los 5 espacios.
- [ ] Zetitos diferenciados por color/símbolo.
- [ ] Animación de desplazamiento al espacio de la actividad.
- [ ] Señales visuales para `idle`, `working`, `waiting_input`, `out_of_tokens` y `high_usage`.
- [ ] Selección de Zetito y burbuja de prompt.
- [ ] Consumir el estado de dominio por SSE; la escena no decide reglas de negocio.

**Criterio de salida:** los estados de dominio se reflejan en la escena.

## H4 — Desktop Tauri

### Checklist

- [ ] Crear `apps/desktop` con Tauri v2 y la UI embebida.
- [ ] Lanzar el sidecar Go: puerto loopback libre, token de sesión y espera de `/health`.
- [ ] Cierre limpio del sidecar.
- [ ] Selector de carpeta nativo.
- [ ] Keychain del SO vía `keyring` de Go.
- [ ] Datos en el directorio de aplicación del SO.
- [ ] Empaquetado Windows como primer target, con diseño portable.

**Criterio de salida:** app instalable que abre, ejecuta una tarea y cierra limpio.

## H5 — Validación E2E

### Checklist

- [ ] Un usuario nuevo completa el flujo con Nemotron free.
- [ ] Verificar todos los criterios de aceptación de [spec.md](spec.md#criterios-de-aceptación).
- [ ] Registrar hallazgos y ajustes de UX.

**Criterio de salida:** criterios de aceptación cumplidos.

## Riesgos

- **Modelos gratuitos**: rate limits y cambios de catálogo; el usuario puede cambiar de modelo o proveedor si el preset falla.
- **Empaquetado**: Tauri + sidecar Go por target, firma/SmartScreen en Windows; se valida en H4.
- **Contexto largo**: estrategia de compactación/truncado fuera del MVP; límite de pasos/tokens y mensaje de error claro.
- **Paralelismo**: por agente es secuencial; entre agentes hay concurrencia en un mismo proceso Go (cuidar SQLite y SSE).

## Defaults propuestos a validar

Estos defaults se validan y ajustan con el prototipo y a lo largo de la implementación:

| Tema | Default propuesto |
| --- | --- |
| App desktop | `apps/desktop` como nueva app Tauri, además de `apps/web`. |
| Provider inicial | OpenAI-compatible; base URL por defecto de OpenRouter; preset Nemotron free. |
| Aprobaciones | Reads automáticos; write/edit dentro del workspace automáticos con diff; shell siempre pregunta; fuera del workspace siempre pregunta. |
| Shell | PowerShell en Windows (`-NoProfile -Command`), con `cwd` en el workspace. |
| Realtime | REST + SSE, con event bus en proceso. |
| Secretos | Keychain del SO vía `keyring` de Go; sin fallback a archivo plano. |
| Contratos | OpenAPI 3.1 + esquemas SSE en `packages/contracts`; tipos TS generados. |
| SQLite driver | `modernc.org/sqlite` (CGO-free). |
| Base de datos hosted (futura) | PostgreSQL gestionado por Supabase, detrás de los mismos puertos; fuera del MVP. |
| Empaquetado | Windows primero, diseño portable. |
