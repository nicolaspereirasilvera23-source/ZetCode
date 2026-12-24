# Coordinación nativa de Zetitos — Tablero (post-MVP)

Estado: **Propuesta post-MVP** · 2026-12-24. No forma parte del alcance del MVP (bloques B0–B5). Depende de B1 y, para la UI, de B2/B3. Ver [plan de acción del MVP](../mvp/action-plan.md#después-del-mvp).

## Idea

Un tablero local por proyecto para que los Zetitos sepan qué están haciendo los demás sin salir de ZetCode: presencia de trabajo, alcance declarado sobre archivos, notas/decisiones y mensajes entre agentes. Es un subconjunto chico de lo que aporta Concord para coordinar agentes, pero nativo de ZetCode, local-first y limitado a Zetitos del mismo proyecto.

En el MVP cada Zetito conoce su propia tarea y el humano ve la oficina completa; el agente no sabe qué archivos está tocando otro Zetito ni qué decidió. Esta capa cubre ese hueco: evita ediciones duplicadas, decisiones contradictorias y trabajo repetido.

## Principios

- **Local y por proyecto**: datos en SQLite, sin cuentas, cloud, GitHub ni agentes externos.
- **Asistencia, no bloqueo**: por defecto las advertencias de solapamiento son informativas; el humano sigue decidiendo.
- **Sin automatización de colas**: el tablero no asigna tareas ni despierta agentes inactivos. Las tareas siguen siendo propiedad del humano.
- **Contexto acotado**: el agente recibe un resumen compacto y determinista en cada turno; nunca el tablero completo.
- **Contenido de agentes = dato no confiable**: notas y mensajes no otorgan permisos ni cambian reglas de aprobación.

## Comparación con Concord (subconjunto)

| Concord | Tablero de ZetCode |
| --- | --- |
| `start_work` / presencia / claims | Presencia derivada de agentes/tareas + claim explícito de alcance (`coord_claim`) |
| `update_work record` | Notas tipadas: `decision`, `finding`, `blocker`, `question`, `answer`, `handoff` (`coord_note`) |
| `prompt` / `reply` | Mensajes persistidos en la bandeja del Zetito destino (`coord_message`) |
| `inspect_work` | `coord_status` + panel de UI |
| `finish_work` / handoff | Fin de tarea existente libera claims; `handoff` como nota; sin transferencia de tareas |
| Cloud, GitHub, ramas/PR, agentes externos, multi-usuario | Fuera de alcance |

## Fuera de alcance (explícito)

- Asignación, transferencia o auto-despertar de tareas entre Zetitos.
- Bloqueo duro o locks de archivos; worktrees, ramas, commits o PRs automáticos.
- Integración con Concord Cloud, GitHub, MCP o agentes externos (Claude Code, Codex, etc.).
- Coordinación entre proyectos distintos, multi-usuario o sincronización entre dispositivos.
- Detección perfecta de escrituras hechas por `shell`; solo se rastrean claims declarados y escrituras de `write_file`/`edit_file`.

## Experiencia

### Para el Zetito

- Al construir el contexto de cada turno recibe un bloque **Contexto de coordinación** acotado: otros Zetitos activos y su tarea, claims vigentes, solapamientos con su propio alcance, notas recientes y mensajes sin entregar.
- Puede declarar alcance antes de escribir (`coord_claim`), dejar notas (`coord_note`), escribir a otro Zetito (`coord_message`) y consultar el tablero (`coord_status`).
- Si `write_file`/`edit_file` toca un path con claim activo de otro Zetito, el resultado de la tool incluye una advertencia de solapamiento; la escritura no se bloquea en v1.
- Los mensajes recibidos se presentan delimitados como datos; las reglas de aprobación y validación de tools no cambian.

### Para el humano

- Panel **Tablero** en la UI: Zetitos activos, tarea en curso, alcance declarado, archivos tocados recientes, solapamientos marcados, notas y estados de mensajes (pendiente/entregado).
- Señal visual en la oficina: indicador o pizarra compartida cuando hay solapamientos o mensajes pendientes.
- Puede cancelar o pausar tareas como hoy; el tablero no agrega aprobaciones nuevas salvo que se decida promover el bloqueo duro de solapamientos.

## Modelo de dominio

Módulo hexagonal nuevo `coordination` (Go, `backend/internal/coordination`), dependiente de `projects`, `agents`, `tasks` y `realtime`. No requiere infraestructura nueva: SQLite detrás de puertos y eventos por el `EventBus` existente.

### Presencia (derivada, sin tool)

Se calcula desde `agents`, `tasks` y tool calls recientes del proyecto; no se persiste como entidad propia:

- Zetito, estado (`idle`, `working`, `waiting_input`, `out_of_tokens`, `high_usage`), tarea activa y actividad.
- Tarea pendiente siguiente, si existe.
- Archivos tocados recientemente (`write_file`/`edit_file` exitosos de la tarea activa).
- Claim vigente de la tarea activa.

### Claim de alcance

- Declara patrones de rutas del workspace (archivo, directorio o glob relativo) que el agente piensa modificar, con una nota breve opcional.
- Pertenece a un Zetito + tarea activa; se reemplaza si la misma tarea vuelve a llamar `coord_claim`.
- Se libera automáticamente cuando la tarea termina (`completed`, `failed`, `cancelled`) y se reconcilia al iniciar el backend (claims de tareas no activas se liberan).
- Un claim no reserva el archivo contra el usuario ni contra otras tools; sirve para advertir y hacer visible el alcance.
- **Solapamiento**: mismo path normalizado, relación directorio/contenido o intersección de globs. La comprobación es conservadora (ante duda, marca solapamiento). Los paths se normalizan a relativos del workspace con `/`, rechazando absolutos y `..`.

### Notas

- Tipos: `decision`, `finding`, `blocker`, `question`, `answer`, `handoff`.
- Asociadas al proyecto, Zetito y tarea que las crea; visibles en el tablero y en el contexto de los demás Zetitos.
- Contenido máximo inicial: 2000 caracteres.

### Mensajes

- De un Zetito a otro del mismo proyecto; opcional `in_reply_to` y `expects_reply` (informativo, no dispara respuestas automáticas).
- Persistidos como bandeja: `pending` hasta que el destinatario los procesa en un turno exitoso; luego `delivered`.
- Se entregan al inicio de una tarea o entre iteraciones del loop, después de cerrar el lote de tool results. Nunca en medio de una tool call.
- Si el destinatario está inactivo, el mensaje queda pendiente y visible en el tablero; no se despierta al agente ni se crea una tarea.
- Límites iniciales: 2000 caracteres por mensaje y 20 mensajes pendientes por Zetito; al superar el límite, el remitente recibe un error de tool.

### Resumen de coordinación

- Se arma antes de cada llamada al proveedor y se inyecta como mensaje de sistema efímero, acotado a un presupuesto inicial de ~1500 tokens: Zetitos activos (máx. 6), claims y solapamientos propios, últimas 8 notas y mensajes pendientes.
- Determinista y ordenado por recencia; se truncan contenidos largos.
- Los mensajes incluidos se marcan `delivered` solo si la llamada al proveedor se envía correctamente.

### Persistencia inicial (SQLite)

- `coordination_claims(id, project_id, agent_id, task_id, patterns_json, note, created_at, released_at)`
- `coordination_notes(id, project_id, agent_id, task_id, kind, content, created_at)`
- `coordination_messages(id, project_id, from_agent_id, to_agent_id, from_task_id, reply_to_id, content, expects_reply, status, created_at, delivered_at)`

Los archivos tocados recientes se derivan de `tool_calls` exitosas; no se duplican en una tabla.

## Tools

Todas son auto-aprobadas (solo leen o escriben metadatos de coordinación; no tocan el filesystem). La identidad del Zetito y la tarea se inyectan desde el runtime, nunca desde los argumentos del modelo. Límites y validación de esquema aplican igual que al resto de las tools.

| Tool | Uso |
| --- | --- |
| `coord_status` | Devuelve el snapshot del tablero del proyecto (presencia, claims, solapamientos, notas recientes, mensajes propios). |
| `coord_claim` | Declara o reemplaza el alcance de la tarea activa (`paths`, `note` opcional). Devuelve solapamientos detectados. |
| `coord_note` | Publica una nota tipada (`kind`, `content`). |
| `coord_message` | Envía un mensaje a otro Zetito del proyecto (`to_agent`, `content`, `in_reply_to` y `expects_reply` opcionales). |

## Eventos, API y UI

- **Eventos SSE** (por el bus existente): `coordination.claim_changed`, `coordination.note_posted`, `coordination.message_sent`, `coordination.overlap_detected`.
- **REST** bajo `/projects/{project_id}/coordination`: snapshot del tablero, claims, notas y mensajes. Los agentes escriben principalmente vía tools; el humano consulta desde la UI. Autenticación con el token de sesión existente.
- **UI web**: panel Tablero con presencia, claims/touched files, solapamientos, feed de notas e hilos de mensajes.
- **Oficina**: indicador visual por Zetito con solapamiento y pizarra compartida opcional; sin lógica de negocio en Three.js.

## Integración en el plan (bloque post-MVP B6)

Se ejecuta después de B5 o cuando el humano decida promoverlo. Depende de B1 (dominio, SQLite, tools, REST/SSE) y de B2/B3 para la UI.

- **F6.1 — Dominio y persistencia**: módulo `coordination`, tablas SQLite, presencia derivada, claims y ciclo de vida, detección de solapamientos, tests unitarios.
- **F6.2 — Tools y contexto**: esquemas `coord_*`, resumen de coordinación acotado, entrega de bandeja en límites seguros de turno, advertencias en `write_file`/`edit_file`, tests; validar confiabilidad de tool calling con Nemotron free.
- **F6.3 — Contratos, eventos y API**: OpenAPI + SSE + tipos TS, endpoints de solo lectura y eventos, contract tests.
- **F6.4 — UI**: panel Tablero e indicadores en la oficina con actualización por SSE en menos de 1 segundo en local.
- **F6.5 — Validación**: dos Zetitos en paralelo sobre el mismo proyecto se ven, declaran alcance, reciben advertencia de solapamiento, intercambian nota/mensaje, liberan claims al terminar y sobreviven reinicio; documentar y cerrar.

**Gate de salida de B6**: dos Zetitos trabajando en paralelo en el mismo proyecto coordinan alcance y mensajes a través del tablero sin editar a ciegas el mismo archivo, con evidencia de entrega, liberación y persistencia.

## Riesgos y decisiones abiertas

- **Advisory vs. bloqueo**: v1 solo advierte. Si en validación aparecen pisadas frecuentes, evaluar pedir aprobación humana para escribir sobre un claim ajeno.
- **Costo de contexto**: el resumen debe mantenerse acotado; medir tokens en F6.2.
- **Inyección de prompt**: notas y mensajes ajenos son datos delimitados y no pueden cambiar aprobaciones ni reglas del sistema.
- **Ciclos de mensajes**: sin auto-respuesta ni auto-despertar; límites por bandeja y por tarea.
- **Confiabilidad del modelo**: schemas chicos y validados; si el modelo free falla en tool calling de coordinación, las tools siguen disponibles por API/UI y se simplifica el set.
- **`shell` no rastreado**: una escritura por shell solo se refleja si el agente la declara con `coord_claim`; documentarlo como limitación de v1.
- **Promoción al MVP**: recomendación es mantenerlo como B6. Si se adelanta, amplía B1 (dominio, persistencia, tools) y B2/B3 (UI) y obliga a actualizar alcance y criterios del MVP.
