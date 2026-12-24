# Spec-Driven Development (SDD)

Este repositorio usa SDD para cambios sustanciales: primero se explora y especifica el problema, después se implementa con evidencia. Los cambios pequeños y mecánicos pueden resolverse directamente sin ceremonia SDD.

## SDD activo: MVP local-first

El SDD vigente para el MVP es el [SDD inicial del MVP](sdd/mvp/README.md):

- [Propuesta](sdd/mvp/proposal.md)
- [Especificación](sdd/mvp/spec.md)
- [Diseño técnico](sdd/mvp/design.md)
- [Tareas](sdd/mvp/tasks.md)

Estado: borrador inicial (2026-12-23), pendiente de validación por el prototipo H0.

## Cuándo usar SDD

- Funcionalidades nuevas que tocan varios módulos o capas.
- Cambios de contrato entre frontend, paquetes compartidos y backend.
- Refactors estructurales con riesgo de regresión.
- Decisiones de producto o arquitectura que conviene dejar registradas.

No se usa SDD para correcciones locales de un archivo, ajustes de texto o cambios ya completamente entendidos.

## Fases

```text
proposal -> specs --> tasks -> apply -> verify -> archive
             ^
             |
           design
```

| Fase      | Objetivo                                                          | Artefacto          |
| --------- | ----------------------------------------------------------------- | ------------------ |
| explore   | Investigar el estado actual y comparar enfoques (sin escribir código) | exploración        |
| propose   | Definir alcance, objetivos y no-objetivos                          | propuesta          |
| spec      | Especificar requisitos y escenarios verificables                   | especificación     |
| design    | Decisiones técnicas, contratos y estructura                        | diseño             |
| tasks     | Desglose de trabajo verificable                                    | tareas             |
| apply     | Implementar tareas en orden, dejando evidencia                    | progreso de apply  |
| verify    | Validar implementación contra la especificación                    | reporte de verify  |
| archive   | Cerrar el cambio y persistir el estado final                       | reporte de archivo |

## Reglas

- Las especificaciones y el diseño deben vivir en `docs/` (por ejemplo, `docs/sdd/mvp/`) o en el almacén de artefactos configurado para el cambio.
- Los contratos compartidos van en `packages/contracts`; ninguna capa inventa su propio formato de mensaje.
- La escena (`components/office`) representa estados; la lógica vive en `features/` y en el backend.
- Cada tarea de `tasks` debe ser verificable con un comando o una comprobación concreta.
- Cada fase del plan de acción se cierra con un commit y push a GitHub antes de iniciar la siguiente (`F0.1`–`F5.4`).
- `verify` es obligatorio antes de dar un cambio por terminado.
- Los cambios estructurales relevantes se registran en `docs/MIGRATION.md`.

## Convenciones del repositorio

- `apps/web`: aplicación Astro. Los componentes de escena no conocen detalles de proveedores de agentes.
- `apps/desktop`: shell Tauri v2 que embebe la UI y administra el sidecar Go (planificado para H4).
- `packages/*`: código reutilizable, sin dependencias de la app.
- `packages/contracts`: fuente de verdad de contratos REST (OpenAPI 3.1) y eventos SSE; genera tipos TS para `apps/web`.
- `backend`: monolito modular con puertos y adaptadores; el runtime de agentes es propio (loop en Go) y los proveedores de modelos se integran mediante el puerto `ModelProvider` con claves BYOK, no envolviendo CLIs de agentes.
- `docs/sdd/mvp`: artefactos SDD del MVP local-first.
