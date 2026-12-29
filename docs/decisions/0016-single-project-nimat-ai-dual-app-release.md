# ADR-0016: Single-Project `nimat-ai` Dual-App & Dual-Database Release Architecture

- **Status**: Accepted
- **Date**: 2026-12-20
- **Supersedes**: [ADR-0015](0015-dual-environment-firebase-dev-and-prod.md)
- **Area**: Architecture / Operations / Release

## Context

Following project consolidation, **Nimat - Live with Islam** now runs inside a single Firebase project (`nimat-ai`) instead of splitting dev and prod across two separate Google Cloud projects. The project hosts:

- **AI Studio dev web app** (`...a740fe`) bound to the isolated development Firestore database (`ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438`).
- **Production web app (`nimat-web`)** serving live users on **Firebase App Hosting** (`*.hosted.app` / custom domain) bound to the Standard `(default)` Firestore database.
- **Native Android app** needing debug builds routed to the dev DB and release builds routed to `(default)`.

## Decision

1. **Single Firebase Project (`nimat-ai`), Two Web Apps, Two Isolated Firestore Databases**:
   - Keep `firebase-applet-config.json` and `firebase.json` pinned to the AI Studio dev web app and dev DB (`ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438`).
   - Target `nimat-web` and `(default)` for production via `firebase.prod.json`, `apphosting.yaml`, and `npm run build:mobile:release`.
   - Share one canonical `firestore.rules` across both databases; keep separate edition-matched index manifests (`firestore.indexes.json` for dev, `firestore.indexes.standard.json` for prod Standard).
2. **Same-Project Override Detection & Fail-Fast Guards (`src/utils/firebaseEnv.ts`)**:
   - Support explicit `VITE_FIREBASE_APP_ENV` / `FIREBASE_APP_ENV` (`development` | `production`), `VITE_FIREBASE_APP_ID`, and `VITE_FIREBASE_DATABASE_ID` overrides even when `projectId` remains `nimat-ai`.
   - Reject production or `(default)` client builds that omit `VITE_FIREBASE_APP_ID` so production never silently reuses the AI Studio dev web app ID.
   - Surface the active environment label, database ID, and short Web App ID suffix in the Super Admin Console subtitle and Express startup logs.
3. **Branching & Split Release Ownership (`main` → `release`)**:
   - **`main`** (default development branch, matching AI Studio GitHub sync): runs CI quality gates only (`npm test`, `npm run lint`, `npx eslint firestore.rules`, `npm run build`). AI Studio manages dev DB rules.
   - **`release`** (protected production branch): PR merges from `main` → `release` run CI gates and deploy shared `firestore.rules` + Standard indexes to `(default)` via GitHub Actions (`.github/workflows/deploy-prod.yml`).
   - **Firebase App Hosting** tracks `release` and owns the full-stack production web + Express `/api/ai/*` deployment (serving `https://<backend-id>--nimat-ai.<region>.hosted.app`, avoiding any conflicting static Hosting deploy in GitHub Actions).
4. **Strict `BUILD` vs. `RUNTIME` Scoping (`apphosting.yaml`)**:
   - Public `VITE_FIREBASE_*` variables use `BUILD` availability only.
   - Server variables (`NODE_ENV`, `FIREBASE_APP_ENV`, `FIREBASE_PROJECT_ID`, `FIREBASE_DATABASE_ID`) and the `GEMINI_API_KEY` Secret Manager binding use `RUNTIME` availability only.
5. **Android Debug vs. Release Modes (`scripts/build-mobile-firebase.ts`)**:
   - `npm run build:mobile:debug` targets the dev DB safely for QA.
   - `npm run build:mobile:release` targets `(default)` and requires `VITE_FIREBASE_APP_ID` (`nimat-web`).

## Consequences

- **Positive**: One billing/Auth/App Check project to manage, strict Firestore data isolation between QA and live worshippers, zero conflicting Hosting deploys, and automated quality gates before every production rollout.
- **Note**: Because Firebase Auth lives at the project level, user accounts are shared between dev and prod while all Firestore records remain isolated per database.
