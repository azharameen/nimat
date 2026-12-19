# ADR-0003: Server-Side Gemini Proxy and Monotonic Quotas

- **Status**: Accepted
- **Date**: 2026-12-18
- **Decision Area**: AI / Security

## Context

Exposing `GEMINI_API_KEY` to browser code allows trivial credential theft, unbounded billing abuse, and bypass of subscription quotas. Relying on client-reported usage counters allows trivial quota resets.

## Decision

1. **Server-only API key**: `GEMINI_API_KEY` exists solely inside the Express backend (`server.ts`) and is never referenced in `src/`, Vite `define`, or `VITE_*` variables.
2. **Dedicated server proxy routes**: All AI features route through authenticated Express endpoints (`/api/ai/scholar` with SSE streaming and `deep_scholar` support, `/api/ai/recitation`, `/api/ai/recitation-tts`).
3. **Authoritative server guard**: `server/entitlementGuard.ts` verifies the user's Firebase ID token, evaluates active plan/Add-On entitlements from authoritative server/policy state, and enforces monotonic usage counters before calling Gemini.
4. **Defensive server I/O**: Outbound fetches use explicit timeouts (`AbortSignal.timeout(8_000)`), request bodies are validated strictly (returning `400` for invalid payloads like bad `voiceName` before authorization checks where appropriate), and Express includes JSON parse and centralized API error middleware plus a JSON `404` catch-all for `ALL /api/*`.

## Alternatives Considered

1. **Client-side `@google/genai` calls with user-supplied or bundled keys**: Rejected due to key exposure and poor UX/security for end users.
2. **Client-tracked usage quotas**: Rejected because users can clear `localStorage` or replay requests.

## Consequences

- **Positive**: Zero secret exposure in client bundles, predictable AI unit economics, unified abuse protection, and clean SSE streaming error handling.
- **Negative / Trade-offs**: Requires running the Express backend (`server.ts`) alongside the static Vite build for AI features; offline users gracefully degrade to non-AI sacred core features.
- **Verification**: `tests/core.test.ts` covers entitlement guard invariants; code reviews check for any `GEMINI_API_KEY` references in `src/`.

## Related Docs

- [AI & Server Endpoints](../architecture/AI_AND_SERVER_ENDPOINTS.md)
- [Security, Auth & Entitlements](../architecture/SECURITY_AUTH_AND_ENTITLEMENTS.md)
- [Playbook: AI Endpoint & Entitlements](../playbooks/04-ai-endpoint-and-entitlements.md)
