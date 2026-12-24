# Backend — ZetCode

Servicio Go del MVP (monolito modular hexagonal). Por ahora contiene el spike H0 en `cmd/h0-spike` y su cliente mínimo en `internal/spike`.

## Spike H0

Requisitos:

- Go 1.26 o superior.
- API key gratuita de OpenRouter en `OPENROUTER_API_KEY` (no se escribe en archivos ni se imprime en logs).

Variables de entorno:

| Variable | Obligatoria | Default | Uso |
| --- | --- | --- | --- |
| `OPENROUTER_API_KEY` | Sí | — | Clave de OpenRouter; se envía solo en el header `Authorization`. |
| `OPENROUTER_MODEL` | No | `nvidia/nemotron-3.5-lightning:free` | Modelo a probar. |
| `OPENROUTER_BASE_URL` | No | `https://openrouter.ai/api/v1` | Base URL OpenAI-compatible. |
| `ZETCODE_H0_TIMEOUT` | No | `60s` | Timeout de una request del spike. |

Ejecutar tests y el smoke actual:

```powershell
cd backend
go test ./...
$env:OPENROUTER_API_KEY = "<tu-key>"
go run ./cmd/h0-spike
```

Desde bash:

```bash
cd backend
go test ./...
OPENROUTER_API_KEY="<tu-key>" go run ./cmd/h0-spike
```

La API key se lee solo de variables de entorno. `Config` y los errores redactan la clave con `[REDACTED]`.
