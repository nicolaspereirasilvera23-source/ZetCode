# Propuesta — MVP de ZetCode

## Objetivo

Validar un MVP de ZetCode donde una persona con poca experiencia en programación agéntica puede:

1. Conectar su propio modelo (BYOK) empezando por una opción gratuita (Nemotron free vía OpenRouter).
2. Elegir una carpeta de proyecto local.
3. Crear un "Zetito" (agente persistente con modelo, prompt y espacio).
4. Asignarle tareas desde una burbuja de prompt; ver en una oficina isométrica dónde y cómo está trabajando.
5. Aprobar o rechazar acciones sensibles (comandos de shell, escritura fuera del workspace).
6. Consultar detalle técnico (logs, tool calls, diffs, tokens, cola) cuando lo necesita.

La oficina es la interfaz; la información técnica aparece a demanda.

## Contexto

Trabajar con varios agentes de IA suele convertirse en una colección de terminales, sesiones, ventanas y logs. Cuantos más agentes se suman al flujo de trabajo, más difícil resulta entender qué está haciendo cada uno sin saltar constantemente entre herramientas.

ZetCode propone una oficina isométrica habitada por Zetitos como interfaz principal, con el detalle técnico disponible a demanda. El MVP busca validar esa experiencia sin sumar complejidad de cuentas, cloud o facturación.

## Problema / oportunidad

- **Problema**: el trabajo con agentes es principalmente textual y disperso; el estado de cada agente y tarea no se percibe de un vistazo.
- **Oportunidad**: una interfaz visual simple, ejecutada localmente y con proveedores BYOK reduce la fricción para empezar y hace visible la actividad de varios agentes.
- **Validación**: un modelo gratuito (Nemotron free vía OpenRouter) permite probar el flujo completo sin costo de API.

## Decisiones

| Tema | Decisión |
| --- | --- |
| Ejecución | Local-first. Sin cuentas ni cloud en el MVP. |
| App | Desktop con Tauri v2; UI Astro + React; backend Go como sidecar. |
| Runtime de agente | Loop propio en Go (prompt → streaming → tool calls → resultados → repetir). No envuelve CLIs de agentes. |
| Proveedores | Model-agnostic con API keys propias (BYOK). Primer adapter: API OpenAI-compatible; preset inicial OpenRouter + Nemotron free. |
| Persistencia desktop | SQLite (driver CGO-free) detrás de puertos hexagonales. PostgreSQL gestionado por Supabase queda como adapter para modo hosted/escala. |
| Tiempo real | Bus de eventos en proceso detrás de un puerto; adapter Redis para hosted. Transporte local: REST + SSE. |
| Modo hosted (fuera del MVP) | Persistencia PostgreSQL sobre Supabase detrás de los mismos puertos; sin deploy web ni cloud en el MVP (AWS Amplify descartado). |
| Tools MVP | Core de coding en el workspace: leer, escribir/editar, listar/glob, grep y shell, con aprobaciones. |
| Modelo de dominio | Agentes persistentes con cola FIFO por agente; una tarea activa por agente; varios agentes en paralelo. |
| Oficina visual | Escena isométrica Three.js con arte estilizado simple: 5 espacios, Zetitos diferenciados por color/símbolo, desplazamiento y estados. |

## Validación de Nemotron free (2026-12-23)

Catálogo público de OpenRouter consultado el 2026-12-23; variantes `:free` con pricing `0`, contexto amplio y soporte de `tools` + `tool_choice`:

| Modelo | Contexto | `tools` / `tool_choice` |
| --- | --- | --- |
| `nvidia/nemotron-3.5-super-vl:free` | 1M | ✅ / ✅ |
| `nvidia/nemotron-3.5-lightning:free` | 1M | ✅ / ✅ |
| `nvidia/nemotron-3-ultra-550b-a55b:free` | 1M | ✅ / ✅ |
| `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` | 256k | ✅ / ✅ |

Requiere una API key gratuita de OpenRouter. La disponibilidad y los límites de los modelos `:free` pueden cambiar; el spike H0 valida su comportamiento real.

## Alcance

### Dentro del MVP

- **Proveedores / modelos**: alta de conexión OpenAI-compatible (base URL, API key, modelo); preset OpenRouter/Nemotron free; test de conexión y de tool calling.
- **Proyectos**: seleccionar carpeta local (diálogo Tauri), nombre visible, persistencia del path.
- **Agentes (Zetitos)**: crear/editar/eliminar con nombre, color/símbolo, proveedor+modelo, system prompt, proyecto y actividad por defecto.
- **Tareas**: prompt + actividad (espacio), cola FIFO por agente, cancelar tarea activa, cancelar/reordenar pendientes, reintentar fallidas. Historial de tareas.
- **Runtime de agente**: streaming de mensajes, ejecución de tool calls, aprobaciones, cancelación, límite de pasos/tokens, conteo de uso.
- **Oficina Three.js**: 5 espacios según actividad, Zetitos con desplazamiento, señales visuales de estado, selección de Zetito, burbuja de prompt.
- **Paneles técnicos**: estado del agente, modelo, tokens, tarea activa y cola; conversación/logs; tool calls con args/resultado/diff; aprobaciones inline; historial.
- **Desktop**: ventana Tauri con UI embebida, sidecar Go administrado por Tauri con token por sesión, keychain del SO para API keys, persistencia local.
- **Empaquetado**: build de desarrollo completo y empaquetado Windows como primer target.

### Fuera del MVP (explícito)

- Hosted/SaaS, auth, multi-usuario, billing y planes.
- PostgreSQL vía Supabase, Redis y modo hosted en el runtime desktop (quedan puertos y adapters diseñados para hosted).
- Deploy cloud del frontend (AWS Amplify descartado) y servicios Supabase Auth/Storage/Realtime en el MVP.
- MCP, subagentes, concurrencia intra-agente, múltiples tareas simultáneas por agente.
- Coordinación nativa entre Zetitos (tablero compartido, claims de alcance, notas y mensajes): diseñada como bloque post-MVP B6 en [../post-mvp/coordination.md](../post-mvp/coordination.md); en el MVP la visibilidad entre agentes se limita a la oficina y a sus propias tareas.
- Adapters nativos de proveedores no OpenAI-compatibles (Anthropic directo, etc.).
- Gamificación, skins, decoración, arte final, sonido.
- Allowlist persistente de comandos aprobados.
- Mobile y sincronización entre dispositivos.

## Criterios de éxito de alto nivel

- Un usuario nuevo con una API key gratuita de OpenRouter completa el flujo: conectar proveedor → elegir proyecto → crear Zetito → asignar tarea → aprobar o rechazar → ver resultado.
- El uso de herramientas (`read_file`, `shell` aprobada, etc.) funciona sobre un proyecto real.
- El estado de los agentes y tareas se refleja en la oficina en menos de 1 segundo en local.
- La aplicación es instalable en Windows, persiste datos locales y cierra el sidecar limpiamente.
- Las API keys no se exponen fuera del keychain del sistema operativo.

Los criterios de aceptación detallados están en [spec.md](spec.md#criterios-de-aceptación).
