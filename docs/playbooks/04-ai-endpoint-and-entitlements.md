# Playbook 04: AI Endpoint and Entitlements

Use this checklist whenever adding or modifying an `/api/ai/*` route, Gemini model configuration, SSE stream, TTS voice option, quota rule, or Add-On check.

## 1. Read Authoritative Docs
- [ ] Read `docs/architecture/AI_AND_SERVER_ENDPOINTS.md` and `docs/architecture/SECURITY_AUTH_AND_ENTITLEMENTS.md`.
- [ ] Confirm alignment with [ADR-0003](../decisions/0003-server-side-gemini-proxy-and-monotonic-quotas.md) and [ADR-0004](../decisions/0004-strict-voice-coach-addon-parity.md).

## 2. Server-Side Security & Validation
- [ ] Keep `GEMINI_API_KEY` strictly inside `server.ts`. Never expose it to `src/`, Vite `define`, or `VITE_*`.
- [ ] Validate request shape and enum values (e.g., `voiceName`, prompt lengths, payload types) cleanly and return HTTP `400` for invalid inputs **before** expensive or confusing `403` checks where appropriate.
- [ ] Catch token verification errors from `verifier.verify()` cleanly and return `401`.
- [ ] Evaluate entitlements and monotonic usage quotas exclusively through `server/entitlementGuard.ts` before invoking Gemini.
- [ ] Apply explicit outbound timeouts (`AbortSignal.timeout(8_000)` or route-appropriate ceiling) on external fetches.
- [ ] Never leak internal stack traces or secret env values in API JSON/SSE error payloads.
- [ ] Respect existing `ALL /api/*` JSON 404 catch-all and Express JSON parse / error middleware.

## 3. Client/Server Parity
- [ ] Confirm `src/services/subscriptionCatalogService.ts` and `src/services/entitlementService.ts` mirror `server/entitlementGuard.ts` **exactly**.
- [ ] Preserve strict Add-On rules: `ai_recitation_voice` and `ai_recitation_personas` **strictly require** the `voice_coach` Add-On—even during trials or previews.
- [ ] Ensure client services (e.g., `src/services/recitationService.ts`) handle `400`, `401`, `403`, `429`, timeouts, and `AbortController` cancellations gracefully with clear user messages.
- [ ] Confirm core worship features remain completely unaffected if the AI endpoint is offline or unconfigured.

## 4. Verify
- [ ] Add/update unit tests in `tests/core.test.ts` covering entitlement matrix edge cases (free, trial, Plus Core, Add-On, quota exhausted, invalid input).
- [ ] Run `npm test`, `npm run lint`, and `npm run build`.
- [ ] Check `.env.example` if any new server environment variable was introduced (names only, no secrets).

## 5. Living Docs Update (Required)
- [ ] Update `docs/architecture/AI_AND_SERVER_ENDPOINTS.md` and `docs/architecture/SECURITY_AUTH_AND_ENTITLEMENTS.md`.
- [ ] Record any policy/pricing/entitlement change in a new ADR (superseding old ADRs if needed).
- [ ] Record the change in `docs/history/CHANGELOG.md`.
