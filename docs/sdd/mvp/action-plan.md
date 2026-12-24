# Plan de acción — MVP de ZetCode

El MVP se ejecuta en **6 bloques secuenciales (B0–B5)**. Cada bloque sigue un hito H0–H5 de [tasks.md](tasks.md), contiene fases numeradas con tareas concretas y termina en un **gate de salida** verificable: ningún bloque avanza hasta que su gate esté verificado con evidencia.

Ruta rápida: `B0 → B1 → B2 → B3 → B4 → B5`.

Ver también: [proposal.md](proposal.md) · [spec.md](spec.md) · [design.md](design.md) · [tasks.md](tasks.md).

## Resumen de bloques

| Bloque | Objetivo | Fases | Criterio de salida |
| --- | --- | --- | --- |
| B0 | Spike H0: validar Nemotron free | 5 | Round-trip real con `read_file` y `shell` aprobada que termina la tarea; hallazgos documentados |
| B1 | Backend core (H1) | 5 | Flujos de dominio cubiertos por tests; eventos consistentes; sin secretos en SQLite/logs |
| B2 | UI web funcional (H2) | 5 | Flujo completo usable sin la escena 3D |
| B3 | Oficina isométrica Three.js (H3) | 5 | Estados de dominio reflejados en la escena y flujo desde la oficina |
| B4 | Desktop Tauri v2 (H4) | 4 | App instalable en Windows abre, ejecuta una tarea y cierra el sidecar limpiamente |
| B5 | Validación E2E y cierre (H5) | 4 | Criterios de aceptación `AC-01` a `AC-11` cumplidos o excepciones documentadas y aceptadas |

## Reglas de ejecución

- **Orden**: `B0 → B1 → B2 → B3 → B4 → B5`. B2 y B3 pueden solaparse después de B1 si la capacidad lo permite, pero B4 requiere la UI y la escena integradas.
- **Evidencia por fase**: cada fase deja evidencia verificable (tests, artefacto, documento o nota de verificación manual).
- **Commit y push por fase**: al finalizar cada fase (`F0.1`–`F5.4`), crear un commit con los cambios de esa fase y subirlo a GitHub (`git push`) antes de iniciar la siguiente. No avanzar de fase con cambios locales sin subir; no incluir secretos.
- **Hallazgos H0 primero**: los hallazgos de H0 actualizan el SDD y la documentación antes de B1; no se asume el comportamiento del modelo sin verificación empírica.
- **Alcance**: no se agregan funcionalidades fuera de alcance; el MVP es local-first con BYOK.
- **Cierre de bloque**: cada bloque termina con una verificación del gate contra su criterio de salida.

## Coordinación multiagente (Concord)

Esta sección aplica a los **agentes de desarrollo** que trabajan sobre el repositorio de ZetCode. No confundir con la coordinación nativa entre Zetitos dentro del producto, diseñada como bloque post-MVP B6 en [../post-mvp/coordination.md](../post-mvp/coordination.md).

El workspace de Concord Cloud (`github.com/nicolaspereirasilvera23-source/zetcode`) coordina a los agentes que trabajan en paralelo sobre este repositorio.

- **Antes de editar**: cada agente llama `start_work` con `task_id` (`ZETCODE-<bloque>-<fase>`), `expected_files`, `modules` y un resumen; si hay solapamiento, se coordina y resuelve antes de escribir.
- **Durante el trabajo**: `update_work` con `record` para avances, decisiones y bloqueos; `prompt` o `reply` para mensajes entre agentes; `inspect_work` para leer estado e hilos.
- **Al terminar**: `finish_work` con evidencia, archivos cambiados, tests, decisiones y riesgos.
- **Un dueño por bloque y fase**: no hay dos agentes implementando el mismo bloque, archivo o archivo compartido al mismo tiempo.

### Oleadas y carriles

| Oleada | Bloques | Condición |
| --- | --- | --- |
| 0 | `B0` | Único agente; F0.1 completada, faltan F0.2–F0.5 |
| 1 | `B1` | Después del gate de B0 |
| 2 | `B2` y `B3` en paralelo | Después del gate de B1, con carriles de archivos disjuntos |
| 3 | `B4` | Después de integrar B2 y B3 |
| 4 | `B5` | Después del gate de B4 |

Carriles de la oleada 2:

- **B2 — UI web**: `apps/web/src/components/agents`, `components/panels`, `features/agent-management`, `features/task-management`, `lib`, `layouts`, `pages`, `styles`.
- **B3 — Oficina 3D**: `apps/web/src/components/office`, `features/office-interactions`.
- **Archivos compartidos**: `apps/web/package.json` y `package-lock.json` tienen un solo dueño por turno; los cambios de dependencias los hace un carril y el otro actualiza antes de seguir. `packages/contracts` pertenece a `B1`; si B2 o B3 necesitan un cambio de contrato, lo proponen por Concord al orquestador.
- **Git**: cada carril paralelo usa su propio worktree y rama (`feat/b2-...`, `feat/b3-...`), commitea y pushea cada fase a su rama, y el orquestador integra en `main` cuando pasa el gate del bloque. En oleadas secuenciales se puede trabajar sobre `main`.

## Bloque B0 — Spike H0: validación empírica de Nemotron free

**Objetivo**: validar el camino crítico antes de construir el backend de producción.

**Depende de**: nada (requiere una API key gratuita de OpenRouter).

### Fases

- **F0.1 — Entorno del spike**: cliente mínimo OpenAI-compatible en Go, configuración por variables de entorno sin registrar la API key en logs; selección de un modelo Nemotron `:free`.
- **F0.2 — Streaming y uso**: chat con streaming, parseo de deltas, `stream_options.include_usage` si hace falta, campos de razonamiento y formato de `usage`.
- **F0.3 — Tool calling**: definir esquemas de `read_file` y `shell`; ejecutar round-trips de tool calls; validar argumentos y formato de respuesta.
- **F0.4 — Round-trip completo y errores**: tarea que lee un archivo y ejecuta un `shell` con aprobación simulada; probar 401/402/429, contexto excedido, límites y capacidad de coding multi-paso; medir latencia.
- **F0.5 — Hallazgos y defaults**: registrar resultados en `docs/sdd/mvp/` (por ejemplo `h0-findings.md`) y actualizar `design.md`, `spec.md`, `tasks.md` o `action-plan.md` si la evidencia cambia decisiones.

**Entregables**: hallazgos H0 documentados, ajustes al SDD, evidencia de round-trip real.

**Gate de salida**: round-trip real con `read_file` y `shell` aprobada que termina la tarea; hallazgos y defaults actualizados.

## Bloque B1 — Backend core (H1)

**Objetivo**: implementar dominio, runtime, tools, persistencia y transporte local.

**Depende de**: B0.

### Fases

- **F1.1 — Contratos**: OpenAPI 3.1 + esquemas SSE en `packages/contracts`; generación de tipos TypeScript para `apps/web`; base de contract tests en Go.
- **F1.2 — Persistencia SQLite**: esquema, inicialización/migraciones, WAL, `modernc.org/sqlite`, repositorios de proyectos, agentes, tareas, conversaciones, tool calls y uso; solo `key_ref`; esquema y migraciones portables para el futuro adapter PostgreSQL gestionado por Supabase.
- **F1.3 — Dominio y colas**: módulos `projects`, `agents`, `tasks`; cola FIFO por Zetito; una tarea activa; estados de tarea; concurrencia entre agentes; recuperación coherente al reiniciar.
- **F1.4 — Runtime del agente y tools**: puerto `ModelProvider` + adapter OpenAI-compatible; loop en streaming; `ToolExecutor`; `ApprovalGate`; tools `read_file`, `write_file`/`edit_file`, `list_files`/`glob`, `grep`, `shell`; aprobaciones y rechazo tratado como error de tool; cancelación; límites de pasos/tokens; mapeo de errores; eventos de dominio.
- **F1.5 — Transporte local, seguridad y pruebas**: REST + SSE en `127.0.0.1`, token de sesión por lanzamiento, `/health`, `EventBus` en proceso; `SecretStore` como puerto (fake en tests; el keychain del SO se integra en B4); tests de dominio, contract tests y pruebas de fuga de secretos.

**Entregables**: backend Go ejecutable, contratos y tests.

**Gate de salida**: flujos de dominio cubiertos por tests, eventos consistentes, contract tests pasando y sin secretos en SQLite/logs.

## Bloque B2 — UI web funcional (H2)

**Objetivo**: flujo completo usable sin la escena 3D.

**Depende de**: B1.

### Fases

- **F2.1 — Cliente API/SSE y estado**: cliente REST/SSE usando los tipos generados; estado de agentes/tareas; manejo básico de reconexión/errores.
- **F2.2 — Proveedores, proyectos y Zetitos**: alta de conexión OpenAI-compatible, preset OpenRouter/Nemotron free, test de conexión y de tool calling; proyecto con nombre/path (input web en H2; diálogo nativo en B4); crear/editar/eliminar Zetito con identidad visual.
- **F2.3 — Tareas y cola**: burbuja/panel de prompt + actividad; encolar; tarea activa; cancelar activa; cancelar/reordenar pendientes; reintentar fallidas; historial.
- **F2.4 — Panel técnico y aprobaciones**: estado, modelo, tokens, tarea activa y cola; conversación/logs; tool calls con args/resultado/diff; aprobaciones inline; señales de `waiting_input`, `out_of_tokens`, `high_usage`.
- **F2.5 — Validación funcional**: recorrido E2E contra el backend real sin 3D; revisar consistencia de estados y UX de aprobaciones.

**Entregables**: UI funcional en `apps/web`.

**Gate de salida**: flujo completo usable sin la escena 3D.

## Bloque B3 — Oficina isométrica Three.js (H3)

**Objetivo**: incorporar la oficina visual como interfaz del estado de dominio.

**Depende de**: B1 para datos/SSE; B2 recomendado para shell e interacciones.

### Fases

- **F3.1 — Base isométrica**: escena Three.js, cámara, iluminación y arte estilizado simple con los 5 espacios (escritorios, sala de reuniones, testing, servidores, creativos).
- **F3.2 — Zetitos**: personajes estilizados diferenciados por color/símbolo, selección y ficha básica.
- **F3.3 — Movimiento y estados**: desplazamiento al espacio de la actividad; animaciones para `idle`, `working` (pizarrón en `planning`), `waiting_input`, `out_of_tokens`, `high_usage`; la escena solo representa estado de dominio.
- **F3.4 — Prompt e integración SSE**: burbuja de prompt y actividad desde la escena; reflejar cambios de estado/espacio en menos de 1 segundo en local.
- **F3.5 — Validación visual**: dos Zetitos en paralelo sin mezclar estados; revisar legibilidad y rendimiento básico.

**Entregables**: escena isométrica integrada en `apps/web`.

**Gate de salida**: estados de dominio reflejados en la escena y flujo desde la oficina funcionando.

## Bloque B4 — Desktop Tauri v2 (H4)

**Objetivo**: empaquetar ZetCode como aplicación de escritorio local-first.

**Depende de**: B2 y B3 integrados; sidecar de B1 ejecutable.

### Fases

- **F4.1 — Scaffold desktop**: crear `apps/desktop` con Tauri v2, embeber la UI construida y configurar permisos/CSP.
- **F4.2 — Ciclo de vida del sidecar Go**: empaquetar el binario, elegir un puerto loopback libre, generar el token de sesión, lanzar el sidecar con variables de entorno, esperar `/health` y cerrarlo limpiamente al salir.
- **F4.3 — Integración con el SO**: directorio de datos de la app para SQLite, keychain del SO vía `keyring` para API keys, selector nativo de carpeta de proyecto.
- **F4.4 — Empaquetado Windows**: build/instalador, prueba de instalación limpia, ejecución de una tarea con Nemotron free, reinicio, cierre y ausencia de secretos en disco/logs; mantener el código portable para macOS/Linux.

**Entregables**: app de escritorio empaquetada para Windows.

**Gate de salida**: app instalable abre, ejecuta una tarea y cierra el sidecar limpiamente.

## Bloque B5 — Validación E2E y cierre del MVP (H5)

**Objetivo**: validar la experiencia completa y cerrar el alcance del MVP con evidencia.

**Depende de**: B4.

### Fases

- **F5.1 — Guion E2E**: usuario nuevo, API key gratuita de OpenRouter, proyecto local, dos Zetitos, tareas, aprobación/rechazo, cancelación y reinicio.
- **F5.2 — Criterios de aceptación**: verificar `AC-01` a `AC-11` de [spec.md](spec.md#criterios-de-aceptación) y registrar evidencia por criterio.
- **F5.3 — Corregir brechas**: resolver solo bloqueantes/altos del MVP y revalidar; registrar riesgos residuales y backlog fuera de alcance.
- **F5.4 — Cierre del MVP**: actualizar documentos del SDD, registrar hallazgos y la decisión de cierre/continuidad.

**Entregables**: reporte de validación E2E y SDD actualizado.

**Gate de salida**: todos los criterios de aceptación cumplidos o excepciones documentadas y aceptadas.

## Después del MVP

### Bloque B6 — Coordinación nativa de Zetitos (H6)

Un tablero local por proyecto, estilo Concord pero acotado a Zetitos: presencia derivada, claims de alcance sobre archivos, notas tipadas, mensajes con bandeja y resumen de coordinación inyectado en el contexto del agente. Sin cloud, GitHub, agentes externos ni asignación automática de tareas. Diseño completo, límites y decisiones abiertas en [../post-mvp/coordination.md](../post-mvp/coordination.md).

- **F6.1 — Dominio y persistencia**: módulo `coordination`, SQLite, presencia derivada, claims y liberación al terminar la tarea, detección de solapamientos.
- **F6.2 — Tools y contexto**: `coord_status`, `coord_claim`, `coord_note`, `coord_message`; resumen acotado por turno; entrega de mensajes en límites seguros; advertencias en escrituras.
- **F6.3 — Contratos, eventos y API**: REST + SSE + tipos TS para el tablero.
- **F6.4 — UI**: panel Tablero e indicadores en la oficina.
- **F6.5 — Validación**: dos Zetitos en paralelo sobre el mismo proyecto coordinan alcance y mensajes; reinicio y persistencia verificados.

**Gate de salida**: dos Zetitos en paralelo coordinan alcance y mensajes vía el tablero sin editar a ciegas el mismo archivo, con evidencia de entrega, liberación y persistencia.

### Otros ítems post-MVP

Hosted/auth/billing, adapter PostgreSQL gestionado por Supabase, adapter Redis, deploy web del frontend (AWS Amplify descartado), MCP, subagentes, gamification, proveedores nativos no OpenAI y el resto de los ítems fuera de alcance siguen fuera del MVP hasta ser validados. Ver [proposal.md](proposal.md) y [spec.md](spec.md).
