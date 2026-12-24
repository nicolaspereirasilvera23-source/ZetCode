# Especificación — MVP de ZetCode

Este documento define los requisitos funcionales y no funcionales del MVP local-first de ZetCode. Los requisitos usan IDs estables `RF-<ÁREA>-<NN>` para trazabilidad con tareas y pruebas.

## Requisitos funcionales

### Proveedores y modelos

| ID | Requisito |
| --- | --- |
| RF-PROV-01 | El usuario puede dar de alta una conexión OpenAI-compatible con nombre visible, base URL, API key y modelo por defecto. |
| RF-PROV-02 | La aplicación ofrece un preset OpenRouter + Nemotron free con la base URL de OpenRouter y los modelos `:free` validados. |
| RF-PROV-03 | La conexión incluye un test que verifica credenciales y disponibilidad del modelo seleccionado. |
| RF-PROV-04 | La conexión incluye un test de tool calling que verifica que el modelo responde con una tool call válida. |
| RF-PROV-05 | La API key se guarda en el keychain del sistema operativo; la persistencia local solo almacena una referencia (`key_ref`). |
| RF-PROV-06 | El usuario puede cambiar el modelo de un Zetito o el modelo por defecto de una conexión. |

### Proyectos

| ID | Requisito |
| --- | --- |
| RF-PROJ-01 | El usuario puede seleccionar una carpeta local mediante el diálogo nativo de Tauri. |
| RF-PROJ-02 | El proyecto tiene un nombre visible editable y persiste el path de la carpeta. |
| RF-PROJ-03 | El path se valida y se usa como workspace del proyecto. |

### Agentes (Zetitos)

| ID | Requisito |
| --- | --- |
| RF-AGENT-01 | El usuario puede crear un Zetito con nombre, color/símbolo, conexión+modelo, system prompt, proyecto y actividad por defecto. |
| RF-AGENT-02 | El usuario puede editar la configuración de un Zetito. |
| RF-AGENT-03 | El usuario puede eliminar un Zetito. |
| RF-AGENT-04 | Cada Zetito pertenece a un proyecto y mantiene su configuración, cola e historial entre sesiones. |
| RF-AGENT-05 | La identidad visual del Zetito (color/símbolo) se conserva en la oficina. |

### Tareas y cola

| ID | Requisito |
| --- | --- |
| RF-TASK-01 | El usuario puede crear una tarea con prompt y actividad (espacio). |
| RF-TASK-02 | Cada Zetito tiene una cola FIFO de tareas. |
| RF-TASK-03 | Un Zetito ejecuta una sola tarea activa a la vez; varios Zetitos pueden ejecutar en paralelo. |
| RF-TASK-04 | El usuario puede cancelar la tarea activa de un Zetito. |
| RF-TASK-05 | El usuario puede cancelar tareas pendientes. |
| RF-TASK-06 | El usuario puede reordenar tareas pendientes en la cola. |
| RF-TASK-07 | El usuario puede reintentar tareas fallidas. |
| RF-TASK-08 | Se conserva un historial de tareas con estado y marcas de tiempo. |

### Runtime de agente

| ID | Requisito |
| --- | --- |
| RF-RUN-01 | El backend ejecuta un loop de agente propio: construir contexto (system prompt + prompt + tools) → proveedor en streaming → tool calls → resultados → repetir. |
| RF-RUN-02 | El stream de mensajes del modelo se propaga a la UI en tiempo real. |
| RF-RUN-03 | Múltiples tool calls en un turno se ejecutan en orden, secuencialmente. |
| RF-RUN-04 | El loop solicita aprobación cuando una tool la requiere y espera la decisión antes de continuar. |
| RF-RUN-05 | El loop termina al obtener respuesta final, cancelación, límite de pasos/tokens o error. |
| RF-RUN-06 | La cancelación detiene el stream y el proceso en curso, y deja la tarea en estado consistente. |
| RF-RUN-07 | El loop aplica límites de pasos y de tokens configurables, con un mensaje de error claro al excederlos. |
| RF-RUN-08 | Se contabiliza y persiste el uso por tarea: tokens de entrada, salida y contexto. |
| RF-RUN-09 | Los errores 401/402/429 o de contexto excedido se mapean a estado `out_of_tokens` y a un mensaje comprensible. |
| RF-RUN-10 | Cuando el uso de contexto supera un umbral configurable (por defecto 80 %), el Zetito pasa a estado `high_usage`. |

### Tools y aprobaciones

| ID | Requisito |
| --- | --- |
| RF-TOOL-01 | El catálogo MVP incluye `read_file`, `write_file`/`edit_file`, `list_files`/`glob`, `grep` y `shell`. |
| RF-TOOL-02 | Toda ruta se resuelve y se valida dentro del workspace; fuera del workspace siempre requiere aprobación. |
| RF-TOOL-03 | `read_file`, `list_files`/`glob` y `grep` se ejecutan automáticamente dentro del workspace. |
| RF-TOOL-04 | `write_file`/`edit_file` dentro del workspace se ejecutan automáticamente con diff visible; fuera del workspace requieren aprobación. |
| RF-TOOL-05 | `shell` requiere aprobación siempre en el MVP y se ejecuta con `cwd` en el workspace. |
| RF-TOOL-06 | El panel de aprobación muestra el comando exacto o el diff/ruta involucrada. |
| RF-TOOL-07 | Rechazar una acción devuelve un error de tool al modelo para que pueda continuar o replantear. |
| RF-TOOL-08 | No existe allowlist persistente de comandos aprobados en el MVP; la decisión es por llamada. |
| RF-TOOL-09 | Los argumentos de las tools se validan contra su esquema antes de ejecutarse. |

### Oficina visual

| ID | Requisito |
| --- | --- |
| RF-OFFICE-01 | La oficina es una escena isométrica Three.js con 5 espacios: escritorios de desarrollo, sala de reuniones, zona de testing, área de servidores y espacios creativos. |
| RF-OFFICE-02 | La actividad de la tarea determina el espacio: `programming`, `planning`, `testing`, `infrastructure` y `creative`. |
| RF-OFFICE-03 | Cada Zetito se representa con su color/símbolo y se desplaza al espacio de su actividad cuando trabaja. |
| RF-OFFICE-04 | Los estados de dominio se representan con señales visuales: `idle`, `working`, `waiting_input`, `out_of_tokens` y `high_usage`. |
| RF-OFFICE-05 | El usuario puede seleccionar un Zetito en la escena. |
| RF-OFFICE-06 | El usuario puede asignar una tarea a un Zetito desde una burbuja de prompt. |
| RF-OFFICE-07 | La escena deriva su estado del estado de dominio; Three.js no decide reglas de negocio. |

### Paneles técnicos

| ID | Requisito |
| --- | --- |
| RF-PANEL-01 | El panel técnico muestra estado del agente, modelo, tokens, tarea activa y cola. |
| RF-PANEL-02 | El panel muestra la conversación/logs de la tarea. |
| RF-PANEL-03 | El panel muestra tool calls con argumentos, resultado y diff. |
| RF-PANEL-04 | Las aprobaciones pendientes se presentan inline en el panel. |
| RF-PANEL-05 | El usuario puede consultar el historial de tareas. |

### Integración desktop

| ID | Requisito |
| --- | --- |
| RF-DESK-01 | La aplicación de escritorio usa Tauri v2 con la UI embebida. |
| RF-DESK-02 | Tauri administra el sidecar Go: lo lanza al iniciar y lo termina limpiamente al cerrar. |
| RF-DESK-03 | Al iniciar, Tauri elige un puerto loopback libre, genera un token de sesión, lanza el sidecar con ese entorno y espera `/health` antes de mostrar la ventana. |
| RF-DESK-04 | Los datos locales se almacenan en el directorio de aplicación del sistema operativo. |
| RF-DESK-05 | Las API keys se guardan en el keychain del sistema operativo (Windows Credential Manager en Windows). |
| RF-DESK-06 | El usuario puede seleccionar carpetas locales mediante el diálogo nativo de Tauri. |
| RF-DESK-07 | El primer target de empaquetado es Windows, con código portable para macOS/Linux. |

### Persistencia y recuperación

| ID | Requisito |
| --- | --- |
| RF-PERS-01 | La persistencia local usa SQLite en modo WAL. |
| RF-PERS-02 | Se persisten proyectos, conexiones (solo `key_ref`), agentes, tareas, mensajes, tool calls y uso. |
| RF-PERS-03 | Reiniciar la aplicación conserva proyectos, agentes, historial y tareas pendientes coherentes. |
| RF-PERS-04 | Las tareas pendientes conservan su orden y las tareas interrumpidas quedan en un estado consistente, sin duplicarse. |
| RF-PERS-05 | Las API keys nunca se escriben en SQLite. |

**Modo hosted (fuera del MVP):** la persistencia PostgreSQL prevista para un modo hosted usa Supabase como proveedor de PostgreSQL gestionado, detrás de los mismos puertos de repositorio. El MVP local-first no se conecta a Supabase y no incluye Supabase Auth/Storage/Realtime ni deploy web del frontend (AWS Amplify descartado).

## Flujos principales

1. **Onboarding**: abrir la app → agregar la API key de OpenRouter → aplicar el preset Nemotron free → ejecutar el test de conexión y de tool calling.
2. **Selección de proyecto**: elegir una carpeta local con el diálogo nativo → asignar nombre visible → el proyecto queda persistido con su workspace.
3. **Creación de un Zetito**: definir nombre, color/símbolo, proveedor+modelo, system prompt, proyecto y actividad por defecto.
4. **Asignación de tarea**: escribir el prompt, elegir actividad → la tarea entra en la cola FIFO del Zetito → el Zetito se desplaza al espacio de la actividad y trabaja.
5. **Aprobación/rechazo**: una acción de shell o fuera del workspace deja al Zetito en `waiting_input` → el usuario aprueba o rechaza en el panel → la tool se ejecuta o se devuelve el error al modelo, y el loop continúa.
6. **Fin de tarea y progresión de cola**: la tarea pasa a `done` → arranca la siguiente de la cola o el Zetito queda `idle`.
7. **Cuota/error**: un error 401/402/429 o de contexto excedido lleva al Zetito a `out_of_tokens` → el usuario puede cambiar de modelo o reintentar la tarea.

## Modelo visual

### Actividad → espacio

| Actividad | Espacio |
| --- | --- |
| `programming` | Escritorios de desarrollo |
| `planning` | Sala de reuniones |
| `testing` | Zona de testing |
| `infrastructure` | Área de servidores |
| `creative` | Espacios creativos |

### Estado del agente → animación/señal

| Estado | Señal |
| --- | --- |
| `idle` | Descansando |
| `working` | Trabajando en el espacio de la actividad (`planning` usa pizarrón) |
| `waiting_input` | Esperando aprobación o respuesta, signo de pregunta |
| `out_of_tokens` | Ojos en espiral (cuota/error de crédito del proveedor o contexto excedido) |
| `high_usage` | Cansancio/bostezo (uso de contexto por encima de un umbral configurable, por ejemplo 80 %) |

El estado de la escena se deriva del estado de dominio; Three.js no decide reglas de negocio.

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
- Los argumentos de cada tool se validan contra su esquema antes de ejecutarse.

## Criterios de aceptación

- [ ] AC-01: Con una API key de OpenRouter, el preset Nemotron free pasa el test de tool calling.
- [ ] AC-02: Se crea un proyecto con carpeta local y un Zetito; dos tareas asignadas se ejecutan en FIFO.
- [ ] AC-03: Dos Zetitos distintos ejecutan en paralelo sin mezclar eventos ni estados.
- [ ] AC-04: Un pedido de `shell` queda pendiente; rechazarlo devuelve un error al modelo y el loop sigue; aprobarlo lo ejecuta y continúa.
- [ ] AC-05: Escribir fuera del workspace pide aprobación; dentro del workspace funciona con diff visible.
- [ ] AC-06: Los cambios de estado y espacio se reflejan en la oficina por SSE en menos de 1 segundo en local.
- [ ] AC-07: Cancelar una tarea detiene el stream/proceso y deja el estado consistente.
- [ ] AC-08: Reiniciar la app conserva proyectos, agentes, historial y tareas pendientes coherentes.
- [ ] AC-09: La API key no aparece en SQLite, logs ni frontend; se guarda en el keychain.
- [ ] AC-10: Los tokens se persisten por tarea; `high_usage` y `out_of_tokens` se disparan según las reglas.
- [ ] AC-11: Al cerrar la app desktop, el sidecar termina limpio.

## Requisitos no funcionales

| ID | Requisito |
| --- | --- |
| RNF-SEC-01 | El backend escucha solo en `127.0.0.1` y toda request requiere el token de sesión efímero por lanzamiento. |
| RNF-SEC-02 | Los secretos viven en el keychain del sistema operativo; nunca se guardan en SQLite, logs ni frontend. |
| RNF-SEC-03 | Los logs redactan secretos. |
| RNF-SEC-04 | Las rutas se validan contra el workspace y el shell se ejecuta con `cwd` en el workspace. |
| RNF-SEC-05 | La salida del modelo se trata como no confiable: los argumentos de tools se validan con esquema antes de ejecutar. |
| RNF-PERF-01 | La propagación de cambios de estado por SSE es menor a 1 segundo en local. |
| RNF-REL-01 | Cancelar una tarea tiene comportamiento limpio y deja estado consistente. |
| RNF-REL-02 | La persistencia sobrevive a reinicios de la aplicación. |
| RNF-REL-03 | El cierre de la app desktop termina el sidecar limpiamente. |
| RNF-PORT-01 | Windows es el primer target de empaquetado; el diseño se mantiene portable para macOS/Linux. |
