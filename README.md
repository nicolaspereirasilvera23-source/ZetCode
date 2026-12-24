<div align="center">

# ZetCode

Tu equipo de agentes de IA, en una oficina que cobra vida.

Menos terminales. Menos ruido. Más claridad.

Un entorno visual para trabajar con agentes de inteligencia artificial de forma más simple, intuitiva y amigable.

</div>

## 📚 Documentación

| Documento | Contenido |
| --------- | --------- |
| [docs/PRODUCT.md](docs/PRODUCT.md) | Concepto, experiencia, Zetitos, principios, modelo de negocio y estado del producto |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, estilo arquitectónico, módulos previstos y estructura del repositorio |
| [docs/SDD.md](docs/SDD.md) | Proceso de desarrollo guiado por especificaciones |
| [docs/sdd/mvp/README.md](docs/sdd/mvp/README.md) | SDD inicial del MVP: propuesta, especificación, diseño y tareas |
| [docs/MIGRATION.md](docs/MIGRATION.md) | Historial de cambios estructurales del repositorio |

## 🗂️ Estructura

```text
zetcode/
├── README.md
├── docs/              # Producto, arquitectura, proceso, migraciones y SDD del MVP
│   └── sdd/mvp/       # SDD inicial del MVP
├── apps/
│   ├── web/           # Aplicación Astro
│   └── desktop/       # Planificada: app Tauri v2 + sidecar Go
├── packages/          # shared · ui · contracts
└── backend/           # Servicio Go (en desarrollo)
```

## 🚀 Desarrollo

```bash
cd apps/web
npm install
npm run dev
```

| Comando           | Acción                                  |
| ----------------- | --------------------------------------- |
| `npm run dev`     | Servidor local en `localhost:4321`      |
| `npm run build`   | Build de producción en `./dist/`        |
| `npm run preview` | Previsualizar el build                  |

## 🧭 Estado

Etapa: validación y definición del MVP. Ver [docs/PRODUCT.md](docs/PRODUCT.md#-estado-del-proyecto) y el [SDD inicial del MVP](docs/sdd/mvp/README.md).

<div align="center">

Your agents. Your office. Your team.

Un proyecto de NeztLabs.

</div>
