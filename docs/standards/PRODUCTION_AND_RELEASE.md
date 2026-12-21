# Production Readiness, Operations & Release Guide

## 1. Environment Variables & Secrets

Canonical template: `.env.example` (never commit real secrets).

| Variable | Scope | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | **Server-only** (`server.ts`) | Gemini API authentication for AI Scholar, Recitation Tutor, and TTS |
| `APP_URL` | Server | Deployed app base URL |
| `VITE_FIREBASE_PROJECT_ID` | Client (prod override) | Target Firebase project ID (`nimat-ai`); omit for AI Studio dev default |
| `VITE_FIREBASE_API_KEY` | Client (prod override) | Required when `VITE_FIREBASE_PROJECT_ID` is set |
| `VITE_FIREBASE_AUTH_DOMAIN` | Client (prod override) | Required when `VITE_FIREBASE_PROJECT_ID` is set |
| `VITE_FIREBASE_APP_ID` | Client (prod override) | Required when `VITE_FIREBASE_PROJECT_ID` is set |
| `VITE_FIREBASE_DATABASE_ID` | Client (optional) | Firestore database ID (defaults to `(default)` on override) |
| `VITE_FIREBASE_STORAGE_BUCKET` | Client (optional) | Storage bucket for prod override |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Client (optional) | FCM sender ID for prod override |
| `VITE_FIREBASE_DATABASE_URL` | Client (optional) | Legacy RTDB URL (optional; unused by app) |
| `FIREBASE_PROJECT_ID` | **Server-only** (prod override) | Overrides backend JWT/REST target (`server/entitlementGuard.ts`) |
| `FIREBASE_DATABASE_ID` | **Server-only** (optional) | Overrides backend Firestore database ID (defaults to `(default)` on override) |
| `VITE_FIREBASE_MEASUREMENT_ID` | Client (optional) | Firebase Analytics activation |
| `VITE_FIREBASE_RECAPTCHA_SITE_KEY` | Client (optional) | Firebase App Check site key |
| `VITE_FIREBASE_RECAPTCHA_PROVIDER` | Client (optional) | App Check provider (`enterprise` default) |
| `VITE_FIREBASE_VAPID_KEY` | Client (optional) | FCM web push registration |

### Development vs Production Firebase Environments
See [ADR-0015](../decisions/0015-dual-environment-firebase-dev-and-prod.md).
- **Active Environment (`nimat-ai`)**: Uses `firebase-applet-config.json` (`nimat-ai`, Firestore DB `ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438`) and `firebase.json` + `firestore.indexes.json` (`firebase deploy --only firestore -P default`).
- **Production CLI Override (`nimat-ai`)**: Uses `firebase.prod.json` + `firestore.indexes.standard.json` (Standard DB `(default)`) with the exact same shared `firestore.rules`.
  - **GitHub Actions (`.github/workflows/deploy-prod.yml`)**: Create a GitHub Environment named `production`, add the `VITE_FIREBASE_*` **Variables** (public web app config) and the `FIREBASE_SERVICE_ACCOUNT_PROD` **Secret** (JSON key with Hosting Admin + Firebase Rules Admin + Cloud Datastore Index Admin roles), then run **Actions → Deploy Production (nimat-ai)** (or uncomment the `push: branches: [main]` trigger).
  - **Full-Stack Express API (Cloud Run / App Hosting)**: Also set server-side `FIREBASE_PROJECT_ID=nimat-ai`, `FIREBASE_DATABASE_ID=(default)`, and `GEMINI_API_KEY` so backend token verification and entitlement checks target the same project as the frontend.

## 2. Production Runtime & Caching

- Express runs on port `3000` (`0.0.0.0`) via `npm start` (`node server.ts`).
- Production static headers (`server.ts`):
  - `no-cache, no-store, must-revalidate`: `index.html`, `sw.js`, `registerSW.js`, `manifest.webmanifest`, `firebase-messaging-sw.js`
  - `public, max-age=31536000, immutable`: fingerprinted files under `assets/`
  - `public, max-age=3600`: remaining public assets
- Verify `/api/health` returns `200` after every deployment.

## 3. Feature Flags & Safe Rollout

Control live behavior without redeploying via Firestore documents managed in the Super Admin Console (`admin` tab):
- **`/system_config/global`**: `maintenanceMode`, `maintenanceMessage`, AI model & thinking-level overrides, `wordAudioEnabled`, `featureFlagWordByWord`, `featureFlagOfflineCache`, announcement banner JSON.
- **`/system_config/subscriptions`**: `premiumMembershipEnabled`, `interactivePreviewEnabled`, `trialEnabled`, `trialDays`, prices, checkout URLs, per-feature quotas, and modular Add-Ons.
- After publishing changes in Super Admin, `/api/admin/refresh-policy` clears the server cache immediately (otherwise TTL expires automatically).

## 4. Pre-Release Checklist

### Web & PWA
- [ ] `npm test` passes (all suites green)
- [ ] `npm run lint` (`tsc --noEmit`) passes with 0 errors
- [ ] `npm run build` succeeds without unexpected chunk/asset errors
- [ ] `npx eslint firestore.rules` passes with 0 warnings/errors (if rules touched, deploy rules and review diffs carefully)
- [ ] Verify mobile (~375px), tablet (~768px), and desktop (~1280px+) layouts have **no horizontal scrollbar**
- [ ] Verify offline boot: Quran, Hadith, Hifz, Prayer Times, and Tasbeeh still open cleanly with network disabled
- [ ] Verify signed-in AI flows handle `401`, `403`, `429`, `503`, and offline gracefully
- [ ] Update `docs/history/CHANGELOG.md` and any affected guides/ADRs

### Capacitor Mobile Builds (`noor.al.huda.app`)
- [ ] Confirm `capacitor.config.json` `webDir` points to `dist`
- [ ] Run `npm run build` followed by `npm run build:capacitor` / `npm run build:native`
- [ ] Re-verify geolocation, microphone permissions, and Qibla compass behavior on real Android/iOS devices
- [ ] Verify Firebase mobile configuration (`scripts/build-mobile-firebase.ts`) matches target environment

## 5. Incident Triage & Rollback Runbook

1. **Immediate Mitigation (AI / Backend Issues)**:
   - Toggle `maintenanceMode` or pause the specific feature (`ai_scholar_qa`, `ai_recitation_tutor`, `ai_recitation_voice`) in Super Admin Console and trigger policy refresh—sacred offline core stays 100% online.
2. **Switch AI Model on Upstream Outage**:
   - Update `aiScholarPrimaryModel` / `aiRecitationModel` via Super Admin without redeploying.
3. **Code Rollback**:
   - Revert the offending commit, re-run `npm test && npm run lint && npm run build`, and redeploy.
4. **Post-Incident Record**:
   - Add root cause, impact, fix, and prevention rule to `docs/history/BUGS_AND_LESSONS_LEARNED.md` and `docs/history/CHANGELOG.md`.

## 6. Privacy & Telemetry Boundaries

- Client telemetry (`src/services/firebaseTelemetry.ts`) respects `preferences.telemetryOptOut`.
- `errorLogs` are append-only, strictly owner-scoped, and bounded (`message <= 300`, `stackSummary <= 600`) with zero raw secrets or scripture payloads.
- Do not log user emails unnecessarily in client UI telemetry; keep server error responses sanitized.

## 7. Performance Budgets & Future Scale

- Keep heavy tabs lazy-loaded and vendor chunks split in `vite.config.ts`.
- Pre-index calendar and list lookups in `Map`/`Set` instead of scanning arrays per render cell.
- Incrementally decompose 1,000+ line modules tracked in `docs/history/TECH_DEBT_AND_ROADMAP.md` before adding major new sub-features.
