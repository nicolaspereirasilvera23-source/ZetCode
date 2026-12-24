# Arquitectura

Este documento describe la arquitectura objetivo del MVP local-first. El detalle de diseño del MVP vive en [docs/sdd/mvp/design.md](sdd/mvp/design.md).

## Stack

### Frontend

| Tecnología | Responsabilidad |
| --- | --- |
| Astro | Landing y shell de la aplicación. Mantiene livianas las partes que no necesitan JavaScript. |
| React | Interacciones de la aplicación: paneles, menú de acciones, burbujas de prompt y controles. |
| Three.js | Renderizado de la oficina isométrica, personajes, animaciones y desplazamientos. |

Three.js representa visualmente los estados, pero no administra la lógica del negocio. Si un agente está trabajando, esperando instrucciones o sin tokens, la aplicación comunica ese estado a la escena y esta lo traduce en una animación.

### Backend

| Tecnología | Responsabilidad |
| --- | --- |
| Go | Runtime de agentes, orquestación, coordinación de tareas, persistencia y emisión de eventos. |
| SQLite (desktop) | Persistencia local del MVP, detrás de puertos hexagonales. |
| Bus de eventos en proceso (desktop) | Distribución de eventos en tiempo real hacia la UI por REST + SSE. |
| PostgreSQL gestionado por Supabase (futuro hosted) | Persistencia para un modo hosted/escala, como adaptador detrás de los mismos puertos. |
| Redis (futuro hosted) | Bus de eventos/colas para un modo hosted/escala, como adaptador detrás de los mismos puertos. |

En el MVP la aplicación corre local-first: no requiere cuentas ni cloud. PostgreSQL (vía Supabase) y Redis no forman parte del runtime de escritorio; quedan como puertos y adaptadores previstos para un futuro modo hosted. El deploy web del frontend queda fuera del MVP (AWS Amplify descartado).

### Desktop

| Tecnología | Responsabilidad |
| --- | --- |
| Tauri v2 | App de escritorio (`apps/desktop`, planificada) que embebe la UI, administra el sidecar Go y usa el keychain del sistema operativo. |

## Estilo arquitectónico

**Monolito modular + arquitectura hexagonal.**

El MVP ejecuta su propio loop de agente en Go (prompt → streaming → tool calls → resultados → repetir); no envuelve CLIs de agentes como Claude Code o Codex. La comunicación con los modelos pasa por el puerto `ModelProvider`, cuyo primer adaptador es la API OpenAI-compatible con preset OpenRouter + Nemotron free y claves propias del usuario (BYOK).

El núcleo de ZetCode no necesita conocer los detalles internos de cada proveedor. Trabaja con una interfaz común para solicitar streaming, tool calls y uso de tokens. Esto permite incorporar nuevos proveedores sin reescribir la lógica central ni la oficina: se agrega el adaptador correspondiente y su representación visual.

El runtime de escritorio usa SQLite y un bus de eventos en proceso detrás de puertos (`ProjectRepository`, `AgentRepository`, `TaskRepository`, `ConversationRepository`, `EventBus`, `SecretStore`). PostgreSQL gestionado por Supabase y Redis quedan reservados como adaptadores para un futuro modo hosted, sin modificar el dominio.

Los microservicios quedan para más adelante. La prioridad es validar el MVP con un monolito modular bien separado. Si el producto llega a producción y algún módulo necesita escalar o desplegarse de forma independiente, se podrá extraer entonces —por ejemplo, facturación u orquestación— en lugar de sumar complejidad antes de necesitarla.

## Módulos previstos (backend)

| Módulo | Responsabilidad |
| --- | --- |
| `agents` | Configuración de Zetitos, conexiones de proveedor/modelo, loop del agente y tokens. |
| `projects` | Proyectos y validación de carpeta/workspace. |
| `tasks` | Tareas, cola FIFO, ciclo de vida e historial. |
| `office` | Proyección de estado visual: asignación de espacio por actividad y estado de animación. |
| `realtime` | Publicación/suscripción de eventos y stream hacia la UI. |
| `coordination` | (Post-MVP) Tablero local por proyecto: presencia, claims de alcance, notas y mensajes entre Zetitos. Ver [docs/sdd/post-mvp/coordination.md](sdd/post-mvp/coordination.md). |

`billing`, `coordination` (post-MVP) y `gamification` son módulos futuros y quedan fuera del MVP.

Esta división es una propuesta inicial de organización, no una afirmación de que todos los módulos estén implementados.

## Estructura del repositorio

```text
zetcode/
├── README.md
├── docs/
│   ├── PRODUCT.md
│   ├── SDD.md
│   ├── ARCHITECTURE.md
│   ├── MIGRATION.md
│   └── sdd/
│       └── mvp/                  # SDD inicial del MVP
├── apps/
│   ├── web/                      # Aplicación Astro (shell + UI React + escena Three.js)
│   │   ├── astro.config.mjs
│   │   └── src/
│   │       ├── pages/
│   │       ├── layouts/
│   │       ├── components/
│   │       │   ├── ui/
│   │       │   ├── office/
│   │       │   ├── agents/
│   │       │   └── panels/
│   │       ├── features/
│   │       │   ├── agent-management/
│   │       │   ├── task-management/
│   │       │   └── office-interactions/
│   │       ├── lib/
│   │       └── styles/
│   └── desktop/                  # Planificada: shell Tauri v2 + sidecar Go
├── packages/
│   ├── shared/
│   ├── ui/
│   └── contracts/                # Contratos de API/eventos compartidos (OpenAPI 3.1 + SSE)
└── backend/                      # Servicio Go (monolito modular hexagonal)
```

### Responsabilidades de cada capa

- **`apps/web/src/components/office`**: escena y renderizado. Recibe estado y no contiene lógica de negocio.
- **`apps/web/src/features`**: lógica funcional de la aplicación, organizada por dominio (agentes, tareas, interacciones de oficina).
- **`apps/desktop`**: app Tauri v2 planificada que embebe la UI y administra el sidecar Go, el puerto/token de sesión, el keychain y el ciclo de vida.
- **`packages/contracts`**: fuente única de verdad de los contratos entre frontend y backend (OpenAPI 3.1, eventos SSE, payloads); de aquí se generan los tipos TypeScript.
- **`packages/shared`**: utilidades agnósticas de dominio sin dependencias de UI.
- **`backend`**: implementación de los módulos detrás de puertos y adaptadores; incluye el loop de agente y el runtime de tareas.
- **`docs/sdd/mvp`**: SDD del MVP local-first; ver [design.md](sdd/mvp/design.md).
