# Production Readiness, Operations & Release Guide

## 1. Environment Variables & Secrets

Canonical template: `.env.example` (never commit real secrets).

| Variable | Scope | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | **Server-only** (`server.ts`) | Gemini API authentication for AI Scholar, Recitation Tutor, and TTS |
| `APP_URL` | Server | Deployed app base URL |
| `VITE_FIREBASE_APP_ENV` | Client (optional) | Explicit target environment (`development` or `production`) |
| `VITE_FIREBASE_PROJECT_ID` | Client (optional) | Target Firebase project ID (`nimat-ai`); omit for AI Studio dev default |
| `VITE_FIREBASE_API_KEY` | Client (optional) | Required only for cross-project override |
| `VITE_FIREBASE_AUTH_DOMAIN` | Client (optional) | Required only for cross-project override |
| `VITE_FIREBASE_APP_ID` | Client (prod required) | `nimat-web` Web App ID — required when targeting `production` or `(default)` DB |
| `VITE_FIREBASE_DATABASE_ID` | Client (optional) | Firestore database ID (`(default)` for prod; dev DB by default) |
| `VITE_FIREBASE_STORAGE_BUCKET` | Client (optional) | Storage bucket override |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Client (optional) | FCM sender ID override |
| `VITE_FIREBASE_DATABASE_URL` | Client (optional) | Legacy RTDB URL (optional; unused by app) |
| `FIREBASE_APP_ENV` | **Server-only** (optional) | Explicit backend environment (`development` or `production`) |
| `FIREBASE_PROJECT_ID` | **Server-only** (optional) | Overrides backend JWT/REST project target (`server/entitlementGuard.ts`) |
| `FIREBASE_DATABASE_ID` | **Server-only** (optional) | Overrides backend Firestore database ID (`(default)` on prod App Hosting) |
| `VITE_FIREBASE_MEASUREMENT_ID` | Client (optional) | Firebase Analytics activation |
| `VITE_FIREBASE_RECAPTCHA_SITE_KEY` | Client (optional) | Firebase App Check site key |
| `VITE_FIREBASE_RECAPTCHA_PROVIDER` | Client (optional) | App Check provider (`enterprise` default) |
| `VITE_FIREBASE_VAPID_KEY` | Client (optional) | FCM web push registration |

### Single-Project `nimat-ai` Dev & Production Environments
See [ADR-0016](../decisions/0016-single-project-nimat-ai-dual-app-release.md).
- **Development (AI Studio default)**: Uses `firebase-applet-config.json` (AI Studio dev web app `…a740fe`, Firestore DB `ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438`) and `firebase.json` + `firestore.indexes.json`.
- **Production (`nimat-web` on Firebase App Hosting)**: Uses `apphosting.yaml` (`BUILD` scope for public `VITE_FIREBASE_*` vars including `nimat-web`'s `VITE_FIREBASE_APP_ID`; `RUNTIME` scope for `FIREBASE_PROJECT_ID=nimat-ai`, `FIREBASE_DATABASE_ID=(default)`, and `GEMINI_API_KEY` secret). Default domain is `https://<backend-id>--nimat-ai.<region>.hosted.app` (custom domain with free SSL can be connected in App Hosting).
- **GitHub Branching & CI/CD (`ci-dev.yml` + `deploy-prod.yml` + `release-multiplatform.yml`)**:
  - **`main` (default dev branch)**: Matches AI Studio GitHub sync; runs CI verification and publishes **\$0-cost** rolling **`dev-latest` GitHub Pre-release** builds (Web/PWA Dev archive, Android `.debug` APK via Firebase App Distribution + `dev-latest`, and Windows/macOS/Linux Tauri Dev installers) — never deploys Cloud Run on `main`.
  - **`release` (protected production branch)**: Merging a PR from `main` → `release` runs CI checks, deploys shared `firestore.rules` + `firestore.indexes.standard.json` to `nimat-ai` `(default)` via `FIREBASE_SERVICE_ACCOUNT_PROD` (GitHub Environment `production`), tags `vX.Y.Z`, triggers Firebase App Hosting, and runs `release-multiplatform.yml`.
- **Android Builds (Capacitor)**:
  - Debug (dev DB): `npm run build:mobile:debug`
  - Release (`(default)` prod DB): `VITE_FIREBASE_APP_ID=1:678270213339:web:<NIMAT_WEB_APP_ID> npm run build:mobile:release`
- **Multi-Platform Release Links & Artifacts (`platformsCatalog.ts` + `release-multiplatform.yml`)**:
  - **Web / PWA**: `https://nimat-678270213339.asia-southeast1.run.app` (plus `nimat-web-<tag>.tar.gz` + `.sha256` on GitHub Releases)
  - **Android (`com.ibdalabs.nimat`)**: Signed `nimat-android-<tag>.apk` + `.aab` + `.sha256` at `https://github.com/azharameen/nimat/releases/latest` (and Google Play Internal Track when `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` is set)
  - **Desktop (Windows `.msi`/`.exe`, macOS `.dmg`, Linux `.AppImage`/`.deb`)**: Tauri v2 installers at `https://github.com/azharameen/nimat/releases/latest`
  - **iOS, Watch & TV**: Kept `coming_soon` until App Store / TestFlight signing and Phase 4 Watch/TV builds are live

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

### Capacitor Mobile Builds (`com.ibdalabs.nimat`)
- [ ] Confirm `capacitor.config.json` `appId` is `com.ibdalabs.nimat` and `webDir` points to `dist`
- [ ] Configure `VITE_API_BASE_URL` (for native cross-origin `/api/*` calls) and `ALLOWED_ORIGINS` on the Express backend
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


## Firestore TTL Policy Setup (`tv_pairings` & `tv_pairing_codes`)
- **Automated CLI**: Run `./scripts/setup-firestore-ttl.sh` (uses `gcloud firestore fields ttls update expireAt --collection-group=<col> --enable-ttl` across both `ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438` and `(default)`).
- **Firebase Console UI**: **Build → Firestore Database → Indexes tab → TTL (Time-to-live) sub-tab → Create policy** on `tv_pairings` (`expireAt`) and `tv_pairing_codes` (`expireAt`).
