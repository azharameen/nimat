# AI & Server Endpoints

All AI calls execute strictly server-side in `server.ts` using `@google/genai` so `GEMINI_API_KEY` is never exposed to the browser.

## 1. Endpoint Inventory

| Method | Path | Auth & Guard | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Lightweight health probe |
| `POST` | `/api/admin/refresh-policy` | Verified Super Admin | Invalidates cached server catalog/config policy |
| `POST` | `/api/ai/scholar` | `scholarRateLimiter` + `authorizeAiRoute('ai_scholar_qa')` | Source-cited Islamic Q&A with optional SSE streaming (`Accept: text/event-stream`) and `deep_scholar` Add-On mode |
| `POST` | `/api/ai/recitation` | `scholarRateLimiter` + `authorizeAiRoute('ai_recitation_tutor')` | Audio clip evaluation returning schema-validated JSON feedback + optional inline teacher voice |
| `POST` | `/api/ai/recitation-tts` | `scholarRateLimiter` + `authorizeAiRoute('ai_recitation_voice')` | Standalone teacher voice synthesis (`gemini-3.8-flash-lite-tts`) |
| `ALL` | `/api/*` | — | Clean JSON `404` for unknown API paths |

## 2. Shared Server Middleware Helpers

Defined inside `createServer()` in `server.ts`:
- `authorizeAiRoute(req, res, featureKey, maintenanceMessage)`:
  1. Verifies Google ID token + `emailVerified` (`requireVerifiedUser`).
  2. Loads `catalogPolicy`, `globalConfig`, and `currentUsage` in parallel.
  3. Resolves authoritative `plusStatus` (respecting `X-Admin-Preview-Mode: free` only for verified Super Admins).
  4. Blocks non-admins during `maintenanceMode` (`503 MAINTENANCE`).
  5. Calls `checkFeatureAccessServer(...)` and sends structured error JSON (`code`, `featureId`, `recommendedPackId`, `usedToday`, `dailyLimit`) when denied.
- `mapGeminiError(error, labels)`:
  Maps timeouts (`504`), invalid/denied API keys (`503`), rate/quota exhaustion (`429`), and transient overload (`503`) to safe, friendly user messages while logging raw details server-side only.
- Express JSON error middleware: Returns `400 { error: 'Invalid JSON request body.' }` on malformed JSON and generic `500` JSON on unhandled `/api/*` failures.

## 3. Model Policy & Failover

- Default scholar primary model: `gemini-3.5-flash-lite`; fallback: `gemini-4-hydrogen`.
- `sanitizeGeminiModel()` rejects empty, malformed, or deprecated model strings (`gemini-1.5-*`, `gemini-2.0-*`, `gemini-pro`).
- `resolveThinkingLevelForModel()` promotes `MINIMAL` to `LOW` on `gemini-4-*` models (which do not accept `MINIMAL`).
- Stream failover (`openScholarStreamWithFailover`) handles first-chunk timeouts (`18s`/`24s`), backoff retries, and client abort propagation (`res.on('close', ...)`).
- Stream idle timeout: `25_000 ms`.

## 4. Input Validation Rules

- **`/api/ai/scholar`**: `message` required (`1..2000` chars), `context` clamped to `1200` chars, `history` last 6 turns clamped to `1500` chars each and passed as structured `Content[]` to prevent role spoofing. Supports optional `attachments` (multimodal images with MIME check and base64 length check up to 3 images, reference documents up to 4000 chars, and scripture references up to 2000 chars) and `contextSettings` (`madhhab`: `balanced`/`hanafi`/`maliki`/`shafii`/`hanbali`; `depth`: `standard`/`concise`/`deep`). Multimodal parts are delivered directly to Gemini via `Part[]` (`inlineData` for images, structured text for documents & scripture).
- **`/api/ai/recitation`**: `audioBase64` (`200..9_500_000` chars), allow-listed audio MIME types, `expectedArabic` required (`<= 2500` chars), `feedbackLanguage` (`arabic`/`bilingual` gated by `ai_recitation_bilingual`).
- **`/api/ai/recitation-tts`**: `text` required (`1..1200` chars). `voiceName` **must be validated against `VALID_TTS_VOICES` before** checking `ai_recitation_personas` so invalid voice names return `400` instead of `403`.

## 5. Client AI Service Pattern

- `src/services/recitationService.ts` routes both recitation and TTS calls through the shared `postAiJson()` helper (attaches optional App Check token, Firebase Bearer token via `buildAuthorizedAiHeaders()`, parses JSON safely, and throws typed `AiApiError`).
- `src/components/AIScholarView.tsx` manages an `AbortController` ref and cancels in-flight streams on unmount or new requests.
