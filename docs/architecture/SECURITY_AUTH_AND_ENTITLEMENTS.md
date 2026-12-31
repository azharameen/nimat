# Security, Auth & Entitlements

> **Canonical Specs**: Always read `security_spec.md`, `firestore.rules`, and `firestore.rules.test.ts` for exact rules and adversarial test cases. Do not duplicate rule definitions here.

## 1. Authentication Model

- **Provider**: Google Sign-In via `signInWithPopup` (never switch to `signInWithRedirect` unless explicitly requested and configured with redirect URLs).
- **Verified Email Gate**: All Firestore writes and server AI calls require `email_verified === true`.
- **Super Admin Verification**: Normalized case-insensitive comparison (`email.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()`) plus `emailVerified === true` on **both** client (`src/services/entitlementService.ts`) and server (`server/entitlementGuard.ts`).
  - Note: `SUPER_ADMIN_EMAIL` is defined once in `src/shared/entitlementPolicy.ts` (imported by both client and server) and mirrored in `firestore.rules` (enforced with `token.email is string`, lowercase match, and `email_verified == true`).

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
  - An in-memory `usageFloorCache` (pruned past 500 entries) plus `reserveInFlightUsage()` in-flight reservations guard against rapid concurrent bursts, and AI Scholar commits usage as soon as the first generated chunk arrives.
  - Even Super Admins cannot read another user's `aiUsage` documents.
- **Strict Voice Coach Add-On Parity**:
  - `ai_recitation_voice` and `ai_recitation_personas` **strictly require an active `voice_coach` Add-On** on both client (`src/services/subscriptionCatalogService.ts`, `SubscriptionPlansView.tsx`) and server (`server/entitlementGuard.ts`) — **including during trials and interactive previews** — to prevent un-paid TTS quota abuse and keep UI state truthful.
- **Trial Window Integrity**: `firestore.rules` (`isValidUserTrialWindow`, `isTrialWindowImmutable`), `server/entitlementGuard.ts` (`isTrialWindowActiveServer`), and `src/services/subscriptionCatalogService.ts` reject `NaN`, future-dated starts (`> now + 300s`), inverted, expired, or overlong trial windows.
- **Complete Revocation & Safe Admin Saves**: `revokeUserEntitlement()` marks all child Add-Ons as `revoked` via `markAddonsRevoked()`. Admin consoles use strict loaders (`fetchSystemConfigStrict`, `fetchSubscriptionCatalogStrict`) and disable publishing if live config fails to load.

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
- `preferences.perPrayerAlerts <= 5` boolean maps
- `preferences.fardDutiesAlerts <= 6` boolean maps
- `preferences.reminderCategories <= 12` boolean maps (`UserPreferences` max field cap `<= 60` keys)
- **Native Notification & Masjid Permissions**: Android uses runtime `SCHEDULE_EXACT_ALARM` check (never auto-opening settings without explicit user action) and explicit `ACCESS_NOTIFICATION_POLICY` consent before invoking `NimatAlertBridge.applyMasjidAutoSilence()` (which snapshots prior `AudioManager` ringer/DND mode into `SharedPreferences`, schedules an `AlarmManager` restore via `MasjidQuietRestoreReceiver`, posts an ongoing `"Restore Sound"` notification, and reconciles on `BOOT_COMPLETED` / resume). iOS uses `com.apple.developer.usernotifications.time-sensitive` restricted strictly to Fard/Wajib `urgency === 'fard'` alerts when `fardDndBypassEnabled` is enabled, with `AppDelegate.swift` forwarding APNs device tokens to Capacitor.
- **FCM Push Token Scoping & Sign-Out Isolation**: Cloud push registration (`/users/{uid}/pushTokens/{tokenDocId}`) requires `email_verified === true` and binds strictly to verified sign-in state via `syncActivePushSession()`. Signing out triggers `revokePushTokenOnSignOut(uid)` to delete only the cloud token doc and FCM registration while preserving offline local prayer notifications.
- Always run `npx eslint firestore.rules` after any rules edit.


## Multi-Device & TV Pairing Security Boundaries (Phases 1–3)
- **Server-Only TV Collections**: `/tv_pairings/{sessionId}`, `/tv_pairing_codes/{code}`, and `/tv_channels/{channelId}` have `allow read, write: if false;` in `firestore.rules` and are accessed exclusively by Express `/api/tv/*` (`server/tvPairing.ts`) using IAM OAuth2 service credentials (Cloud Run Metadata ADC in prod or `GOOGLE_APPLICATION_CREDENTIALS` locally).
- **Scoped Shared Schedules (`/shared_schedules/{scheduleId}`)**: `allow list: if false;` prevents enumeration; `allow get` requires `email_verified == true`; TVs read `PublicSharedDisplaySchedule` (`ownerUid` stripped) via `GET /api/tv/schedule` using `<channelId>.<secret>` bearer tokens (`tokenHash` SHA-256 verified with `crypto.timingSafeEqual`).
- **Rate Limits, Safe Origin & TTL**: 6-char pairing codes expire in 300s (`expireAt` Firestore TTL), lock after 5 failed attempts, enforce per-`req.ip` (`init`/`claim`) and per-`(sessionId + ip)` (`poll`) sliding-window limits, validate path IDs (`400`), and build QR pairing URLs exclusively via `resolveSafePairingOrigin()`.
