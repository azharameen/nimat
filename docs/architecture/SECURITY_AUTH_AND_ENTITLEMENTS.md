# Security, Auth & Entitlements

> **Canonical Specs**: Always read `security_spec.md`, `firestore.rules`, and `firestore.rules.test.ts` for exact rules and adversarial test cases. Do not duplicate rule definitions here.

## 1. Authentication Model

- **Provider**: Google Sign-In via `signInWithPopup` (never switch to `signInWithRedirect` unless explicitly requested and configured with redirect URLs).
- **Verified Email Gate**: All Firestore writes and server AI calls require `email_verified === true`.
- **Super Admin Verification**: Normalized case-insensitive comparison (`email.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()`) plus `emailVerified === true` on **both** client (`src/services/entitlementService.ts`) and server (`server/entitlementGuard.ts`).
  - Note: `SUPER_ADMIN_EMAIL` is intentionally defined in `src/services/subscriptionCatalogService.ts`, `server/entitlementGuard.ts`, and `firestore.rules` — keep all three synchronized if ever changed.

## 2. Server-Side JWT & Firestore REST Verification

`server/entitlementGuard.ts` validates Firebase ID tokens without requiring elevated IAM credentials:
- Requires `Authorization: Bearer <token>` (length <= 8192).
- Enforces `alg === 'RS256'`, valid `kid`, `aud === projectId`, `iss === https://securetoken.google.com/<projectId>`, valid `sub` regex, unexpired `exp`, and sane `iat`.
- Verifies RSA-SHA256 signature against Google SecureToken X.509 certificates cached per `cache-control: max-age`.
- Concurrent cert refreshes are deduplicated via `certsFetchPromise`.
- Signature verification is wrapped in `try/catch` so malformed base64url/ASN.1 signatures safely return `null`.
- All upstream `fetch()` calls (Google certs, Firestore REST GET, Firestore `:commit`) use `AbortSignal.timeout(8_000)`.

## 3. Entitlement & Quota Architecture

- **Single Policy Source**: `/system_config/subscriptions` (mirrored to defaults when unavailable).
- **Monotonic Daily AI Usage Ledger**: `/users/{uid}/aiUsage/{YYYY-MM-DD}` (UTC date key).
  - Server increments atomically via Firestore REST `:commit`.
  - Create fallback runs **only** when update returns `404`, `NOT_FOUND`, or `FAILED_PRECONDITION` (never on `401`/`403`/`5xx`).
  - An in-memory `usageFloorCache` (pruned past 500 entries) guards against rapid concurrent bursts.
  - Even Super Admins cannot read another user's `aiUsage` documents.
- **Strict Voice Coach Add-On Parity**:
  - `ai_recitation_voice` and `ai_recitation_personas` **strictly require an active `voice_coach` Add-On** on both client (`src/services/subscriptionCatalogService.ts`) and server (`server/entitlementGuard.ts`) — **including during trials and interactive previews** — to prevent un-paid TTS quota abuse and keep UI state truthful.
- **Trial Window Integrity**: `firestore.rules` enforces `isValidUserTrialWindow` and `isTrialWindowImmutable` so users cannot extend or reset their own trial window once started.

## 4. Web & API Hardening

- **Secrets**: `GEMINI_API_KEY` stays strictly in `server.ts`. Never reference `process.env.GEMINI_API_KEY` in `src/`.
- **HTTP Security Headers** (`server.ts`):
  - Sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(self), payment=()`.
  - **Intentional omissions**: Do **not** add `X-Frame-Options` or `COOP: same-origin` (they break embedded preview iframes and Google Sign-In popups).
- **Rate Limiting**: Sliding-window per-IP rate limiter (`scholarRateLimiter`) protects AI routes (`20 req / 60s`). Do not key limiters on untrusted headers like raw `Authorization` strings.
- **Safe Output**: Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function`. External checkout URLs validated with `isValidHttpsUrl`.
- **Error Responses**: Express error-handling middleware returns clean JSON `400` on malformed JSON bodies and generic JSON `500` on unexpected `/api/*` errors (never leaking stack traces).

## 5. Firestore Rules Bounds

Key list bounds enforced in `firestore.rules`:
- `preferences.translationIds <= 3`
- `preferences.bookmarkFolders <= 16`
- `preferences.pinnedVerses <= 12`
- `preferences.customIslamicEvents <= 50`
- `preferences.disabledEventReminders <= 50`
- `preferences.prayerOffsets <= 6` maps
- Always run `npx eslint firestore.rules` after any rules edit.
