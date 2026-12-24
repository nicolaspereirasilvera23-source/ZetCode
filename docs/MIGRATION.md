# Migración de estructura

Registro de la reestructuración del repositorio hacia el layout de monorepo.

## Cambios realizados

### `tested-transit/` → `apps/web/`

El proyecto Astro que vivía en la raíz del subdirectorio `tested-transit/` se movió a `apps/web/`:

| Antes (tested-transit/)        | Después (apps/web/)                                  |
| ------------------------------ | ---------------------------------------------------- |
| `astro.config.mjs`             | `apps/web/astro.config.mjs`                          |
| `package.json`, `package-lock.json`, `tsconfig.json` | `apps/web/`                              |
| `.gitignore`, `.vscode/`, `AGENTS.md` | `apps/web/`                                   |
| `public/`                      | `apps/web/public/`                                   |
| `src/pages/index.astro`        | `apps/web/src/pages/index.astro`                     |
| `src/layouts/Layout.astro`     | `apps/web/src/layouts/Layout.astro`                  |
| `src/components/Welcome.astro` | `apps/web/src/components/ui/Welcome.astro`           |
| `src/assets/`                  | `apps/web/src/assets/`                               |

- Se actualizaron los imports en `apps/web/src/pages/index.astro` (`Welcome`) y en `apps/web/src/components/ui/Welcome.astro` (`../../assets/*`).
- Build verificado con `astro build`.
- El paquete pasó de llamarse `tested-transit` a `@zetcode/web`.
- Se eliminó `tested-transit/README.md` (plantilla boilerplate de Astro).
- Se eliminó el repositorio Git anidado `tested-transit/.git` (solo contenía el commit inicial de la plantilla Astro).
- `tested-transit/` quedó eliminado tras el movimiento.

### Prototipo

- `apps/NeztAgent (2).html` → `docs/prototype/neztagent.html`. Es el prototipo HTML de la oficina; queda fuera de `apps/` porque no es una aplicación desplegable.

### Directorios nuevos con placeholders

Se crearon las carpetas destino con un `.gitkeep` en las que aún no tienen contenido:

- `apps/web/src/components/{office,agents,panels}/`
- `apps/web/src/features/{agent-management,task-management,office-interactions}/`
- `apps/web/src/lib/`, `apps/web/src/styles/`
- `packages/{shared,ui,contracts}/`
- `backend/` (ya existía vacío)

### Documentación

- El contenido de producto y arquitectura del README se distribuyó en `docs/PRODUCT.md` y `docs/ARCHITECTURE.md`.
- `README.md` quedó como punto de entrada.
- Se agregaron `docs/SDD.md` (proceso de desarrollo) y este `docs/MIGRATION.md`.

### Estado del repositorio

- Se creó un `.gitignore` en la raíz (`node_modules/`, `dist/`, `.astro/`, `.env`, etc.).
- `node_modules/` se movió junto con la app para no requerir una reinstalación inmediata.
- No se configuró todavía un workspace raíz (npm/pnpm workspaces) para `packages/*`; queda pendiente al agregar el primer paquete consumido por la app.
- `backend/` sigue vacío: la implementación Go es trabajo futuro.
