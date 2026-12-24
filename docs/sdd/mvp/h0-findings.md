# Hallazgos H0 — Spike Nemotron free

Registro incremental de la evidencia del bloque **B0**. Cada fase agrega lo observado; los hallazgos que cambian decisiones se reflejan en `proposal.md`, `spec.md`, `design.md`, `tasks.md` o `action-plan.md`.

## F0.1 — Entorno del spike

**Fecha:** 2026-12-23 (local).

### Catálogo verificado en OpenRouter

`GET https://openrouter.ai/api/v1/models` (sin autenticación) devolvió 4 variantes Nemotron `:free`. Todas tienen `pricing.prompt` y `pricing.completion` en `0` y ofrecen `tools` y `tool_choice` entre sus `supported_parameters`:

| Modelo | Contexto | Notas |
| --- | --- | --- |
| `nvidia/nemotron-3.5-lightning:free` | 1,000,000 | MoE de 3B activos / 30B totales; OpenRouter lo describe para cargas agénticas de alto throughput. **Default inicial del spike.** |
| `nvidia/nemotron-3.5-super-vl:free` | 1,000,000 | Multimodal texto/imagen/video; 12B activos / 120B totales. |
| `nvidia/nemotron-3-ultra-550b-a55b:free` | 1,000,000 | Razonamiento y orquestación; MoE de 55B activos / 550B totales. |
| `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` | 256,000 | Multimodal (texto/imagen/audio/video). |

### Defaults elegidos para el spike

- `OPENROUTER_MODEL`: `nvidia/nemotron-3.5-lightning:free` (configurable para probar las otras tres variantes en F0.2/F0.3).
- `OPENROUTER_BASE_URL`: `https://openrouter.ai/api/v1`.
- `ZETCODE_H0_TIMEOUT`: `60s`.

### Implementación

- `backend/go.mod`: módulo `github.com/nicolaspereirasilvera23-source/zetcode/backend`, Go 1.26, solo standard library.
- `backend/internal/spike/config.go`: carga por variables de entorno (`OPENROUTER_API_KEY` obligatoria); `Config.String`/`GoString`, `Redact` y los errores reemplazan la API key por `[REDACTED]`.
- `backend/internal/spike/client.go`: `POST {base}/chat/completions` no-streaming con headers `Authorization`, `X-Title` y `HTTP-Referer`; parseo mínimo de `choices` y `usage`; `APIError` tipado con cuerpo limitado a 8 KiB y redactado.
- `backend/cmd/h0-spike/main.go`: smoke ejecutable que imprime modelo, respuesta y uso sin mostrar la key.
- `backend/README.md`: variables de entorno y comandos de ejecución.

### Evidencia de verificación

- `gofmt -l .`: sin archivos pendientes.
- `go vet ./...`: OK.
- `go test ./...`: OK — 9 tests (defaults, overrides, timeout inválido, redacción en `String`/`GoString`/errores, request/response contra `httptest`, HTTP 401 con key redactada, request sin mensajes, API key obligatoria).
- `go build ./...`: OK.
- Sin `OPENROUTER_API_KEY`, el binario compilado sale con código 1 y mensaje `OPENROUTER_API_KEY is required...` sin imprimir secretos.

### Nota Windows: bloqueo transitorio de Application Control

- Durante los primeros intentos, Windows bloqueó los ejecutables temporales de `go run` y `go test` en `%TEMP%` (`Una directiva de Control de aplicaciones bloqueó este archivo`; eventos CodeIntegrity 3033/3077).
- La política de Smart App Control sigue activa (`VerifiedAndReputablePolicyState=1`); no se desactivó ni se cambió configuración de seguridad.
- Al reintentar, `go test -count=3 ./...` y `go run ./cmd/h0-spike` (sin `GOTMPDIR`) volvieron a funcionar, también con un módulo Go nuevo de prueba. No se registraron eventos CodeIntegrity nuevos.
- No se determinó una causa raíz reproducible; no es un defecto del código del spike. Si el bloqueo reaparece, alternativa local: compilar con `go build -o bin/h0-spike.exe ./cmd/h0-spike` o fijar `GOTMPDIR` a un directorio del perfil fuera de `%TEMP%` (por ejemplo `%LOCALAPPDATA%\go-tmp`).

### Pendiente para continuar

- F0.2, F0.3 y F0.4 requieren una `OPENROUTER_API_KEY` gratuita de OpenRouter en el entorno. En esta sesión no hay ninguna configurada, por lo que el round-trip real del gate de B0 queda pendiente.
- Próximo paso al contar con la key: ejecutar F0.2 (streaming y formato de `usage`/razonamiento) y F0.3 (tool calling de `read_file` y `shell`).
