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

- Las llamadas reales de F0.2, F0.3 y F0.4 requieren una `OPENROUTER_API_KEY` gratuita de OpenRouter en el entorno. En esta sesión no hay ninguna configurada, por lo que la verificación en vivo del gate de B0 queda pendiente.
- Próximo paso al contar con la key: ejecutar llamadas en vivo de F0.2 (streaming, `usage` y razonamiento en las 4 variantes Nemotron free) y avanzar con F0.3 (tool calling de `read_file` y `shell`).

## F0.2 — Streaming y uso

**Fecha:** 2026-12-24 (local).

### Implementación

- `backend/internal/spike/stream.go`: `ChatStream` hace `POST {base}/chat/completions` con `stream:true` y `Accept: text/event-stream`.
- `ChatRequest` suma `stream` y `stream_options` opcionales; `Chat` rechaza requests con `stream:true` para evitar mezclar caminos.
- Parser SSE: ignora comentarios (`: OPENROUTER PROCESSING`), acepta `data:` con o sin espacio, une campos `data:` multilínea y reconoce `[DONE]`.
- Agregado de deltas: `content`, `reasoning`/`reasoning_content`, `reasoning_details` (solo presencia), `finish_reason`, `native_finish_reason`, `usage` (incluye `prompt_tokens_details`, `completion_tokens_details`, `cost` e `is_byok` si vienen).
- Errores: HTTP no-2xx devuelve `*APIError` redactado; un chunk `200` con `error` top-level devuelve `*StreamError` redactado; un error del callback aborta el stream.
- `StreamResult` expone `Content`, `Reasoning`, `UsageSeen`, `ReasoningDetailsSeen`, `Chunks`, `Done` y `FinishReason` para registrar evidencia empírica.
- `backend/cmd/h0-spike/main.go`: el smoke usa streaming por defecto; flags `-stream=false`, `-include-usage`, `-model` y `-prompt`; imprime deltas, razonamiento, uso, cantidad de chunks y si llegó `[DONE]`.
- `backend/README.md`: documentados los flags del smoke.

### Evidencia local

- `gofmt -l .`: sin archivos pendientes.
- `go vet ./...`: OK.
- `go test -count=1 ./...`: OK — 18 tests (9 de F0.1 + 9 de F0.2).
- Tests F0.2: deltas de contenido y razonamiento, chunk final de `usage` con detalles y costo, `stream_options` omitido por defecto y enviado si se pide, SSE con comentarios, `data:` multilínea y CRLF, 429 con key redactada, error mid-stream con key redactada, aborto por callback, stream vacío, JSON inválido y rechazo de `Stream:true` en `Chat`.
- `go build ./...`: OK. Sin `OPENROUTER_API_KEY`, el smoke sale con código 1 y el mensaje de key requerida.

### Observaciones de la documentación oficial de OpenRouter

Consultada el 2026-12-24:

- En Chat Completions, el stream termina con un chunk final antes de `[DONE]` que trae `usage` una sola vez y repite `finish_reason`/`native_finish_reason` en una choice con delta sin contenido. La documentación indica que el uso se devuelve una vez al hacer streaming; el código soporta `stream_options.include_usage` de forma opcional para comprobarlo en vivo.
- OpenRouter puede enviar comentarios SSE (`: OPENROUTER PROCESSING`); el parser los ignora.
- Un error después de comprometer la respuesta llega como chunk con `error` top-level, `choices[0].finish_reason: "error"` y HTTP 200; el parser lo convierte en `*StreamError` redactado.
- La documentación muestra `message.reasoning` y `message.reasoning_details` en respuestas no-streaming; el parser de streaming acumula `delta.reasoning` o `delta.reasoning_content` y marca si aparecieron `reasoning_details`. El comportamiento real de cada variante Nemotron free queda por verificar en vivo.

### Pendiente de verificación en vivo

- No hay `OPENROUTER_API_KEY` en el entorno; no se pudieron ejecutar llamadas reales para confirmar el formato exacto de deltas, razonamiento, `usage` y `stream_options` en las 4 variantes `:free`.
- Al contar con la key, ejecutar el smoke con cada modelo y registrar los valores observados en este documento antes de cerrar F0.2/F0.3.
