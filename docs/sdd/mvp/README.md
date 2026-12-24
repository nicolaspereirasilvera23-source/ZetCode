# SDD inicial — ZetCode MVP (local-first desktop)

Estado: **Borrador inicial — 2026-12-23**. Pendiente de validación por el prototipo H0.

Este SDD define el alcance, los requisitos, el diseño técnico y el plan de trabajo del MVP de ZetCode: una aplicación de escritorio local-first en la que una persona con poca experiencia en programación agéntica conecta su propio modelo (BYOK), elige una carpeta de proyecto, crea Zetitos persistentes y les asigna tareas desde una oficina isométrica, con aprobaciones para acciones sensibles y detalle técnico disponible a demanda.

## Artefactos

| Documento | Contenido |
| --- | --- |
| [proposal.md](proposal.md) | Objetivo, contexto, problema/oportunidad, decisiones, validación de Nemotron free y alcance del MVP. |
| [spec.md](spec.md) | Requisitos funcionales con IDs `RF-*`, flujos principales, modelo visual, tools y aprobaciones, criterios de aceptación y requisitos no funcionales. |
| [design.md](design.md) | Arquitectura hexagonal en Go, puertos y adaptadores, loop del agente, modelo de datos SQLite y previsión PostgreSQL/Supabase hosted, contratos, desktop Tauri y seguridad. |
| [tasks.md](tasks.md) | Hitos H0–H5 con checklists y criterios de salida, preguntas empíricas de H0, riesgos y defaults a validar. |
| [action-plan.md](action-plan.md) | Plan de ejecución por bloques B0–B5: fases numeradas, entregables y gates de salida. |
| [h0-findings.md](h0-findings.md) | Registro incremental de evidencia del spike H0 (F0.1 y F0.2 implementadas; llamadas en vivo pendientes de API key). |

## Decisiones clave

| Tema | Decisión |
| --- | --- |
| Ejecución | Local-first. Sin cuentas ni cloud en el MVP. |
| App | Desktop con Tauri v2; UI Astro + React; backend Go como sidecar. |
| Runtime de agente | Loop propio en Go (prompt → streaming → tool calls → resultados → repetir). No envuelve CLIs de agentes. |
| Proveedores | Model-agnostic con API keys propias (BYOK). Primer adapter: API OpenAI-compatible; preset inicial OpenRouter + Nemotron free. |
| Persistencia desktop | SQLite (driver CGO-free) detrás de puertos hexagonales. PostgreSQL gestionado por Supabase queda como adapter para modo hosted/escala. |
| Tiempo real | Bus de eventos en proceso detrás de un puerto; adapter Redis para hosted. Transporte local: REST + SSE. |
| Modo hosted (fuera del MVP) | Persistencia PostgreSQL sobre Supabase detrás de los mismos puertos; sin deploy web ni cloud en el MVP (AWS Amplify descartado). |
| Modelo de dominio | Zetitos persistentes con cola FIFO por agente; una tarea activa por agente; varios agentes en paralelo. |
| Oficina visual | Escena isométrica Three.js funcional: 5 espacios, Zetitos diferenciados por color/símbolo, desplazamiento y estados. |

## Hitos

| Hito | Contenido | Criterio de salida |
| --- | --- | --- |
| H0 Spike Nemotron | Cliente OpenAI-compatible en Go contra OpenRouter free Nemotron: streaming + tool call + uso. | Round-trip real con `read_file` y `shell` aprobada que termina la tarea. |
| H1 Backend core | Contracts, SQLite, proyectos/agentes/tareas, loop, tools, aprobaciones, REST/SSE, tests. | Flujos de dominio cubiertos por tests; eventos consistentes. |
| H2 Web UI funcional | Gestión de agentes, tareas, panel técnico, aprobaciones, logs/diffs. | Flujo completo usable sin la escena 3D. |
| H3 Oficina 3D | Escena Three.js, 5 espacios, Zetitos, animación de desplazamiento, estados, selección. | Estados de dominio se reflejan en la escena. |
| H4 Desktop Tauri | Sidecar, keychain, selector de carpeta, empaquetado Windows. | App instalable abre, ejecuta tarea y cierra limpio. |
| H5 Validación E2E | Usuario nuevo completa el flujo con Nemotron free. | Criterios de aceptación cumplidos. |

## Próximo paso

Seguir el [plan de acción por bloques](action-plan.md) y ejecutar el bloque **B0** (spike H0) para validar empíricamente el tool calling, streaming, uso y errores de los modelos Nemotron free vía OpenRouter. Ver [tasks.md](tasks.md#h0--spike-nemotron).
