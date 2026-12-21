# ADR-0015: Dual-Environment Firebase Setup (Dev Default + Prod Override)

- **Status**: Superseded by [ADR-0016](0016-single-project-nimat-ai-dual-app-release.md)
- **Date**: 2026-12-19
- **Area**: Architecture / Operations / Release

## Context

Google AI Studio binds this applet permanently to the managed development Firebase project (`studio-8325749739-eefac`, Enterprise Firestore database `ai-studio-c59c0f3f-3562-4a8c-9df5-1360c3c65b8c`). The live **Nimat - Live with Islam** production app runs on a separate Firebase project (`nimat-ai`, Standard Firestore database `(default)`).

Hard-editing `firebase-applet-config.json` to target production breaks AI Studio's built-in development deployment tools and risks mutating live data during development.

## Decision

1. **Keep `firebase-applet-config.json` and `firebase.json` pinned to Development (`studio-8325749739-eefac`)** so AI Studio manages dev Firestore, Auth, and rules automatically with zero disruption.
2. **Resolve environment dynamically via pure helper `src/utils/firebaseEnv.ts`**:
   - **Browser (`src/services/firebase.ts`)**: Uses `firebase-applet-config.json` when `VITE_FIREBASE_PROJECT_ID` is unset; switches cleanly to `VITE_FIREBASE_*` when set (failing fast if `apiKey`, `authDomain`, or `appId` are missing so dev/prod credentials can never mix, and defaulting `firestoreDatabaseId` to `(default)`).
   - **Express server (`server/entitlementGuard.ts`)**: Uses `FIREBASE_PROJECT_ID` / `FIREBASE_DATABASE_ID` (falling back to `VITE_FIREBASE_*`, then `firebase-applet-config.json`).
   - **Mobile script (`scripts/build-mobile-firebase.ts`)**: Respects the same project override env vars.
3. **Separate Standard vs Enterprise Firestore Index Configs**:
   - Shared single source of truth for rules: `firestore.rules`.
   - Dev (Enterprise): `firebase.json` + `firestore.indexes.json`.
   - Prod (Standard `nimat-ai`): `firebase.prod.json` + `firestore.indexes.standard.json` (`"indexes": []`).
   - `.firebaserc` defines named aliases: `default`/`dev` → `studio-8325749739-eefac`, `prod` → `nimat-ai`.
4. **GitHub Actions CI/CD (`.github/workflows/deploy-prod.yml`)**: Manual `workflow_dispatch` workflow (ready to enable on `push` to `main`) injecting production `VITE_FIREBASE_*` GitHub Variables at build time and deploying rules, Standard indexes, and Hosting to `prod` using `FIREBASE_SERVICE_ACCOUNT_PROD`.
5. **Admin Visibility**: Super Admin subtitle and server startup log print the active Firebase project ID, database ID, and mode (`default` vs `env override`).

## Consequences

- **Positive**: Safe isolation between AI Studio dev and live `nimat-ai` production; zero production credentials committed in git; single shared `firestore.rules` across both environments; unit-tested credential isolation.
- **Note**: Full-stack Express API deployments (Cloud Run / App Hosting) must also set `FIREBASE_PROJECT_ID` and `FIREBASE_DATABASE_ID` alongside `GEMINI_API_KEY` so server-side JWT verification and entitlement checks match the frontend's project.
