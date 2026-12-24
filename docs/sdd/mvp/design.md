# Diseño técnico — MVP de ZetCode

Ver también: [propuesta](proposal.md) · [especificación](spec.md) · [tareas](tasks.md).

## Arquitectura general

El backend es un **monolito modular con arquitectura hexagonal** escrito en Go. Los módulos de dominio viven bajo `backend/internal/` y se comunican a través de puertos; los adaptadores concretos (SQLite, proveedor OpenAI-compatible, filesystem/shell, bus en proceso, keychain) se conectan desde fuera.

En el MVP la aplicación corre 100 % en local: Tauri v2 embebe la UI y lanza el backend Go como sidecar. PostgreSQL (previsto vía Supabase), Redis y el modo hosted quedan fuera del MVP; los puertos se diseñan para admitirlos más adelante sin reescribir el dominio.

### Módulos

| Módulo | Responsabilidad |
| --- | --- |
| `agents` | Configuración de Zetitos, conexiones de proveedor/modelo, loop del agente y tokens. |
| `projects` | Proyectos y validación de carpeta/workspace. |
| `tasks` | Tareas, cola FIFO, ciclo de vida e historial. |
| `office` | Proyección de estado visual: asignación de espacio por actividad y estado de animación. |
| `realtime` | Publicación/suscripción de eventos y stream hacia la UI. |

`billing` y `gamification` son módulos futuros y quedan fuera del MVP.

### Puertos y adaptadores

| Puerto | Responsabilidad | Adapter inicial (MVP) | Adapter futuro (hosted) |
| --- | --- | --- | --- |
| `ModelProvider` | Chat con streaming, tool calls y uso (tokens). | API OpenAI-compatible (OpenRouter). | Otros proveedores si se justifican. |
| `ToolExecutor` | Operaciones de filesystem/shell con validación de rutas. | FS local + shell del sistema. | — |
| `ApprovalGate` | Solicita aprobación y espera decisión. | Aprobación en UI local vía REST/SSE. | — |
| Repositories (`ProjectRepository`, `AgentRepository`, `TaskRepository`, `ConversationRepository`) | Persistencia de proyectos, agentes, tareas y conversaciones. | SQLite. | PostgreSQL gestionado por Supabase. |
| `EventBus` | Publicación/suscripción de eventos de dominio. | En proceso. | Redis. |
| `SecretStore` | Almacenamiento de API keys. | Keychain del SO (`keyring`). | — |

## Loop del agente

```text
task queued
  -> dequeue (1 activa por agente)
  -> construir contexto: system prompt + prompt de tarea + tools
  -> proveedor (streaming, tool calls, usage)
  -> si hay tool calls: validar aprobación -> ejecutar -> agregar resultado
  -> repetir hasta respuesta final, cancelación, límite de pasos o error
  -> persistir mensajes/tool calls/uso y marcar tarea
  -> siguiente tarea de la cola o idle
```

### Eventos emitidos

| Evento | Cuándo se emite |
| --- | --- |
| `agent.state_changed` | Cambia el estado del agente (`idle`, `working`, `waiting_input`, `out_of_tokens`, `high_usage`). |
| `task.updated` | Cambia el estado, la posición o los datos de una tarea. |
| `message.delta` | Llega un fragmento de mensaje en streaming desde el proveedor. |
| `tool_call.started` | Comienza la ejecución de una tool call. |
| `tool_call.approval_required` | Una tool call necesita aprobación del usuario. |
| `tool_call.finished` | Termina una tool call (éxito, error o rechazo). |
| `usage.updated` | Se actualiza el conteo de tokens/uso de la tarea. |

## Tools y aprobaciones

| Tool | Uso | Aprobación por defecto |
| --- | --- | --- |
| `read_file` | Leer archivos del workspace | Automática |
| `list_files` / `glob` | Listar y buscar rutas | Automática |
| `grep` | Buscar texto en el workspace | Automática |
| `write_file` / `edit_file` | Crear o editar archivos | Automática dentro del workspace (diff visible); siempre pedir fuera |
| `shell` | Ejecutar comandos locales en el workspace | Siempre pedir en el MVP |

Reglas:

- Toda ruta se resuelve y se valida dentro del workspace; fuera del workspace siempre requiere aprobación.
- El panel de aprobación muestra el comando exacto o el diff/ruta involucrada.
- Rechazar una acción devuelve un error de tool al modelo para que pueda continuar o replantear.
- Tool calls múltiples en un turno se ejecutan en orden, secuencialmente.
- Sin allowlist persistente en el MVP (solo aprobar/rechazar por llamada).
- Los argumentos de las tools se validan contra su esquema antes de ejecutarse.

## Modelo de datos local (SQLite)

- `projects(id, name, path, created_at)`
- `model_connections(id, name, base_url, key_ref, default_model, created_at)` — `key_ref` apunta al keychain; nunca contiene la key.
- `agents(id, project_id, name, color, symbol, model_connection_id, model, system_prompt, default_activity, created_at)`
- `tasks(id, agent_id, project_id, activity, prompt, status, position, created_at, started_at, finished_at, error)`
- `messages(id, task_id, role, content, created_at)`
- `tool_calls(id, task_id, message_id, tool_name, args_json, status, result, diff, created_at, decided_at)`
- `usage(task_id, model, input_tokens, output_tokens, context_tokens, created_at)`

Notas:

- SQLite en modo WAL.
- Driver `modernc.org/sqlite` (CGO-free), lo que simplifica el sidecar multiplataforma.
- Solo se persiste `key_ref`; las API keys viven en el keychain del sistema operativo.

## Modo hosted futuro (Supabase)

- El MVP local-first no se conecta a Supabase ni a ningún servicio cloud.
- Para el modo hosted futuro, la persistencia PostgreSQL se prevé sobre **Supabase** detrás de los mismos puertos de repositorio; el esquema y las migraciones se mantienen portables desde SQLite.
- Supabase Auth, Storage y Realtime no se incorporan al MVP y se evaluarán solo si el modo hosted los requiere.
- El deploy web del frontend queda fuera del MVP; AWS Amplify está descartado.
- La gestión de secretos BYOK en modo hosted (`key_ref` y API keys) queda a definir antes de habilitar ese modo.

## Contratos (`packages/contracts`)

- Fuente de verdad: OpenAPI 3.1 para REST + esquemas de eventos SSE.
- `apps/web` genera tipos TypeScript desde `packages/contracts`.
- El backend valida DTOs contra los mismos esquemas mediante contract tests en Go.
- Los eventos son versionados y discriminados por `type`.

## Desktop (Tauri v2)

- Nueva app `apps/desktop` (Tauri v2) que embebe la UI y lanza el sidecar Go.
- Al iniciar: elige un puerto loopback libre, genera un token de sesión, lanza el sidecar con variables de entorno, espera `/health` y muestra la ventana.
- Al cerrar: termina el sidecar limpiamente.
- Datos en el directorio de aplicación del sistema operativo; un solo archivo SQLite.
- API keys en el keychain del SO vía la librería `keyring` de Go (Windows Credential Manager en el primer target).
- Primer target de empaquetado: Windows; el código se mantiene portable para macOS/Linux.

## Transporte local

- HTTP REST en loopback (`127.0.0.1`) + SSE para eventos.
- El backend se vincula solo a `127.0.0.1` y exige el token efímero de sesión en todas las requests; el token lo genera Tauri por lanzamiento y se lo pasa al sidecar.

## Seguridad

- Backend solo en `127.0.0.1`; todas las requests requieren el token de sesión.
- API keys fuera de SQLite, logs y frontend (solo `key_ref`).
- Redacción de secretos en logs.
- Validación de rutas contra el workspace; shell con `cwd` en el workspace.
- La salida del modelo se trata como no confiable: los argumentos de las tools se validan contra su esquema antes de ejecutarse.
