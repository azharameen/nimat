# Changelog

All meaningful product, architecture, security, and documentation changes for **Nimat - Live with Islam** are recorded here in reverse chronological order.

## 2026-12-22 — Phase 4 Seasonal Sanctuary, Desktop Tray Countdown, Disliked Prayer Windows & TTL Automation
- **Companion Modes (`src/utils/companionModes.ts`, `src/components/HomeDashboard.tsx`)**: Added Ramadan Suhoor/Iftar countdown, Last-10-Nights & odd-night indicator, 30-Juz Khatam pace, and Makruh voluntary prayer window awareness (Sunrise, Solar Zenith *Zawal*, post-Asr) per Fiqh standards.
- **Desktop Tray Countdown (`src-tauri/src/lib.rs`, `src/services/nativePlatform.ts`, `src/App.tsx`)**: Added `update_tray_countdown` Tauri command and offline 60s local timer updating the system tray tooltip (`Nimat · <Prayer> in <duration> (<time>)`).
- **TV Ambient Mode (`android/tv/.../TvDashboardScreen.kt`)**: Added Jumu'ah Surah Al-Kahf and Ramadan ambient header badges.
- **Firestore TTL Automation (`scripts/setup-firestore-ttl.sh`, `docs/standards/PRODUCTION_AND_RELEASE.md`)**: Added idempotent `gcloud firestore fields ttls update expireAt` script for `tv_pairings` and `tv_pairing_codes` across dev and prod databases.

## 2026-12-22 — Phase 3 Native Watch Bridges & Offline-First TV Pairing Managers
- **Capacitor Watch Bridges (`src/services/watchBridge.ts`, `android/app/.../NimatWearBridgePlugin.java`, `MainActivity.java`, `android/app/build.gradle`, `ios/App/App/NimatWatchBridgePlugin.swift`, `src/App.tsx`)**: Added bidirectional Wear Data Layer (`NimatWearBridge`) and WatchConnectivity (`NimatWatchBridge`) plugins pushing `WatchPrayerSyncPayload` and ingesting Watch Tasbeeh deltas via `adaptWatchTasbeehMessage` with persisted `WatchAdapterCursor`.
- **Wear OS Lossless v2 Sync (`android/wear/.../WearDataSyncManager.kt`, `WearHomeScreen.kt`)**: Emits `dailyPhraseCountsJson`, `delta`, and `resetEpoch` on tap, phrase cycle, and reset.
- **TV Optional Pairing Managers (`android/tv/.../TvPairingManager.kt`, `ios/TVApp/TVPairingManager.swift`)**: Added `/api/tv/pair/{init,poll}`, `GET /api/tv/schedule` (`<channelId>.<secret>`), and 30-day offline schedule caching while preserving standalone offline boot as the default.

## 2026-12-22 — Phase 2 Server TV Pairing (`/api/tv/*`), Prohibited-Fasting Guards & Conflict-Resolution Merges
- **Firestore Rules (`firestore.rules`)**: Locked `/tv_pairings/{sessionId}`, `/tv_pairing_codes/{code}`, and `/tv_channels/{channelId}` as server-only (`allow read, write: if false`), added owner-scoped `/shared_schedules/{scheduleId}`, and permitted `lastReviewedAt` on `hifzCards` plus `countsByDeviceAndPreset` / `resetEpochs` on `dhikrStats`.
- **Server TV Pairing & Schedule API (`server/tvPairing.ts`, `server.ts`, `src/types/app.ts`)**: Added `POST /api/tv/pair/{init,claim,poll}`, `GET /api/tv/schedule` (`<channelId>.<secret>` token auth with `ownerUid` stripped), and `POST /api/tv/channel/revoke` using IAM OAuth2 service credentials, 300s TTL, rate limiters, and 5-attempt lockout. Wired pairing & revocation into `LinkedDevicesPanel.tsx`.
- **Prohibited-Fasting Suppression & Sync Merges (`src/services/hijriCalendar.ts`, `src/utils/islamicContentHelpers.ts`, `src/services/messagingService.ts`, `src/utils/syncConflictMerge.ts`, `src/services/syncRepository.ts`)**: Suppressed White Day (13 Dhul Hijjah) and Mon/Thu Sunnah fasts on Eid al-Fitr & 10–13 Dhul Hijjah; added per-device Dhikr Pn-Counter merge with 8-device `'legacy'` folding, multi-day dirty write-back, Hifz `(lastReviewedAt, repetitions)` dominance, and Note `updatedAt` LWW, all covered by `tests/core.test.ts`.

## 2026-12-22 — Phase 1 Multi-Device Linking, Watch Normalization Adapter & Linked Devices UI
- **Firestore Rules (`firestore.rules`)**: Added `/users/{userId}/devices/{deviceId}` single-owner schema & bounds validation and expanded `isValidPushToken` platform whitelist (`web`, `pwa`, `android`, `ios`, `desktop`).
- **Types, Watch Adapter & Sync (`src/types/app.ts`, `src/utils/watchSyncAdapter.ts`, `src/services/syncRepository.ts`)**: Added `LinkedDeviceRecord`, `WatchPrayerSyncPayload`, `WatchTasbeehDeltaPayload`, `adaptWatchTasbeehMessage` (v1/v2 normalization + idempotent cursor), and `/users/{uid}/devices` CRUD helpers.
- **Linked Devices UI & Deep Links (`src/components/platforms/LinkedDevicesPanel.tsx`, `HubView.tsx`, `AccountSettingsSheet.tsx`, `CommandPalette.tsx`, `navigationRoutes.ts`, `App.tsx`)**: Added `?tab=hub&section=devices` with device cards, 8-state semantic status badges, rename/unlink/sync-scope `BottomSheet` controls, TV pairing code hook (`setPendingTvPairTarget`), and unit tests in `tests/core.test.ts`.

## 2026-12-22 — Linked Wear OS (`:wear`) & Android TV (`:tv`) into Android Gradle & CI
- Included `:wear` (`com.ibdalabs.nimat.wear`) and `:tv` (`com.ibdalabs.nimat.tv`) in `android/settings.gradle`, added Kotlin/Compose Gradle plugins (`2.2.10`) in `android/build.gradle`, and configured `.debug` suffix + `key.properties` signing + `proguard-rules.pro` for both modules (zero Firebase app registration needed for `:wear` / `:tv`).
- Updated `.github/workflows/ci-dev.yml` (`dev-latest`) and `.github/workflows/release-multiplatform.yml` (`watch-tv-release`) to build and upload `nimat-wear-*` and `nimat-tv-*` APKs automatically.
- Updated `wear-os` and `android-tv` in `src/data/platformsCatalog.ts` to `beta` linking to `https://github.com/azharameen/nimat/releases/latest`.

## 2026-12-22 — Phase 4 Live Watch Sync & Offline TV Prayer Calculators
- **Wear OS (`android/wear/`)**: Added `WearDataSyncManager.kt` (Wear Data Layer `/nimat/prayer-schedule`, `/nimat/qibla`, `/nimat/tasbeeh` + `computeMakkahBearing`) wired into `MainActivity.kt` and `WearHomeScreen.kt`.
- **Android TV (`android/tv/`)**: Added pure-Kotlin `PrayerTimeCalculator.kt` (astronomical Fajr–Isha + Sunrise + 8 global city presets + `HH:mm:ss` Next Salah countdown) and D-pad-focusable `CitySwitcherBar` in `TvDashboardScreen.kt`.
- **Apple Watch (`ios/WatchApp/`)**: Added `WatchSyncManager.swift` (`WCSession` / `WatchConnectivity` + `UserDefaults` cache + `computeMakkahBearing`) wired into `WatchContentView.swift`.
- **Apple tvOS (`ios/TVApp/`)**: Added pure-Swift `TVPrayerCalculator.swift` (astronomical Fajr–Isha + 8 city presets + `HH:mm:ss` countdown) and Siri Remote focusable city picker (`@AppStorage`) in `TVDashboardView.swift`.

## 2026-12-22 — Standardize Platform Naming (`Nimat`) & Native Mobile/Desktop Features
- Standardized launcher/installer product naming to **`Nimat`** (`src-tauri/tauri.conf.json` `productName` + `mainBinaryName: "nimat"`, Android `strings.xml` `app_name`, iOS `Info.plist` `CFBundleDisplayName`) while preserving `"Nimat - Live with Islam"` for full window/activity titles.
- Added Desktop (Tauri v2) **System Tray** (`Open Nimat`, `Quit`, left-click restore), global quick-open shortcut (`CmdOrCtrl+Shift+N` via `tauri-plugin-global-shortcut`), and native OS notification dispatch (`dispatchDesktopNotification` in `src/services/nativePlatform.ts` & `src/services/messagingService.ts`).
- Installed `@capacitor-community/keep-awake@9.0.0` (auto-keeps screen awake during Quran, Hifz, and Recitation Tutor sessions in `App.tsx`) and `@capacitor/share@9.0.3` (native Android/iOS Share Sheet in `ShareCardSheet.tsx`).

## 2026-12-22 — Free Rolling `dev-latest` Multi-Platform Pre-Release on `main`
- Expanded `.github/workflows/ci-dev.yml` to publish **\$0-cost** development builds on every `main` push under a rolling **`dev-latest` GitHub Pre-release** (`prepare-dev-release`, `web-pwa-dev`, `android-debug-appdist` + `.apk` upload, and 3-OS `desktop-dev-release` for Windows/macOS/Linux via Tauri v2) — keeping Cloud Run / App Hosting strictly on `release` to avoid dev Cloud Build / Artifact Registry charges.

## 2026-12-22 — Direct GitHub Releases Links & Signed APK Release Artifact
- Updated `src/data/platformsCatalog.ts` directly (avoiding unnecessary Remote Config JSON overhead): `web-pwa` links to `https://nimat-678270213339.asia-southeast1.run.app`, and `android`, `windows`, `macos`, and `linux` link directly to `https://github.com/azharameen/nimat/releases/latest` (`beta` status until official Play/Store launch). Kept `ios-ipados`, `wear-os`, `apple-watch`, `android-tv`, and `apple-tv` as `coming_soon`.
- Updated `android-release` in `.github/workflows/release-multiplatform.yml` to build and attach **both** signed `.aab` and signed `.apk` (+ `.sha256`) to every GitHub Release.
- Documented all platform download links and release artifacts in `docs/standards/PRODUCTION_AND_RELEASE.md`.

## 2026-12-21 — Native Crashlytics, Push Notifications & Analytics Measurement ID Wiring
- Installed `@capacitor-firebase/crashlytics@9.0.0` and `@capacitor/push-notifications@9.0.2`.
- Wired native Crashlytics (`setEnabled` + `recordException` respecting `telemetryOptOut`) in `src/services/firebaseTelemetry.ts` and conditional `com.google.firebase.crashlytics` Gradle plugin in `android/build.gradle` + `android/app/build.gradle`.
- Wired native FCM/APNs push registration & foreground listener alongside `@capacitor/local-notifications` in `src/services/messagingService.ts`.
- Wired `VITE_FIREBASE_MEASUREMENT_ID` in `.github/workflows/release-multiplatform.yml` and documented it in `docs/standards/FIREBASE_AND_SECRETS_SETUP.md`.

## 2026-12-21 — Native Google Sign-In, Haptics, Local Notifications, Deep Links & Back Button
- Installed Capacitor 9 plugins (`@capacitor-firebase/authentication`, `@capacitor/haptics`, `@capacitor/local-notifications`, `@capacitor/app`, `@capacitor/status-bar`).
- Fixed Android/iOS Google Sign-In in `src/services/firebase.ts` using `FirebaseAuthentication.signInWithGoogle()` + `signInWithCredential` (and Tauri Desktop redirect fallback + native sign-out + Android SHA-1/Web Client ID error diagnostics).
- Added `triggerNativeHaptic` & `syncNativeStatusBar` in `src/services/nativePlatform.ts` and wired them into Tasbeeh (`WorshipView`), `HifzStudio`, `MushafBookView`, and `App.tsx`.
- Added native `@capacitor/local-notifications` permission & delivery support in `src/services/messagingService.ts`.
- Wired `@capacitor/app` deep links (`com.ibdalabs.nimat://`) and Android hardware back-button navigation in `src/App.tsx`.

## 2026-12-21 — Phase 4 Native Companion Scaffolds (Wear OS, Android TV, watchOS, tvOS)
- Scaffolded 4 isolated, 100% ad-free companion targets without altering existing Capacitor `android/` or `ios/` CI builds:
  - **Wear OS** (`android/wear/` — `com.ibdalabs.nimat.wear`): Kotlin + Jetpack Compose, wrist-haptic Tasbeeh, Next Salah & Qibla cards.
  - **Android TV / Google TV** (`android/tv/` — `com.ibdalabs.nimat.tv`): Kotlin + Compose for TV, 10-ft living-room/Masjid live clock, Hijri date, D-pad-focusable prayers & Surah Ar-Ra'd 13:28 reflection.
  - **Apple Watch** (`ios/WatchApp/` — `com.ibdalabs.nimat.watchkitapp`): SwiftUI `TabView` with Prayer summary & haptic Tasbeeh progress ring.
  - **Apple tvOS** (`ios/TVApp/` — `com.ibdalabs.nimat.tv`): SwiftUI 10-ft living-room/Masjid dashboard with `TimelineView` clock, focusable prayer row & Surah Ar-Ra'd 13:28 reflection.

## 2026-12-21 — Group Dependabot PRs, Remove Unused `lucide-react` & `LazyMotion` Setup
- Grouped minor/patch updates in `.github/dependabot.yml` across `npm`, `github-actions`, `gradle` (`/android`), and `cargo` (`/src-tauri`), and added a semver-major ignore rule for `@types/node` so types stay aligned with Node 24 LTS.
- Removed unused `lucide-react` dependency (`package.json`, `package-lock.json`, `vite.config.ts`) — the entire app already uses `@phosphor-icons/react` exclusively.
- Wrapped `src/App.tsx` with `LazyMotion` (`domMax`) and migrated `Tooltip.tsx`, `ToastViewport.tsx`, and `ThemePickerPopover.tsx` to `m.div`.
- Verified `npm audit --omit=dev`: all 4 moderate findings are build-time transitive deps inside `vite-plugin-pwa → workbox-build → glob/minimatch` (none affect runtime).

## 2026-12-21 — Reset Initial App Version to `1.0.0` Across All Platforms
- Reset baseline version from legacy `2.4.0` to **`1.0.0`** across `package.json`, `src/utils/appVersion.ts`, `android/app/build.gradle`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml` for the fresh `com.ibdalabs.nimat` launch.

## 2026-12-21 — Updated App ID to `com.ibdalabs.nimat` & Added Firebase/Secrets Setup Guide
- Updated canonical mobile/desktop app ID from `com.ai.afazs.nimat` to **`com.ibdalabs.nimat`** (with Android side-by-side debug flavor `com.ibdalabs.nimat.debug`) across `capacitor.config.json`, `android/` (incl. `MainActivity.java` package move), `ios/`, `src-tauri/`, `src/data/platformsCatalog.ts`, `scripts/build-mobile-firebase.ts`, and docs.
- Added [FIREBASE_AND_SECRETS_SETUP.md](../standards/FIREBASE_AND_SECRETS_SETUP.md) documenting which platforms need Firebase apps, exact `development` & `production` GitHub Environment secrets/variables, PowerShell keystore/Base64 commands, and ruleset checklist.

## 2026-12-21 — Multi-Platform Foundation (`com.ai.afazs.nimat`), Platforms UI, Update Gate & CI/CD Security
- **Identity & Cross-Origin API**: Updated `capacitor.config.json` `appId` to `com.ai.afazs.nimat` (`androidScheme: "https"`), added `src/utils/apiUrl.ts` (`getApiUrl` / `resolveApiUrl`) across AI Scholar, Recitation Tutor, TTS, and Admin policy refresh, added strict CORS allowlist (`capacitor://localhost`, `tauri://localhost`, `ALLOWED_ORIGINS`, incl. `X-Firebase-AppCheck` & `X-Admin-Preview-Mode`) in `server.ts`, and added `src/services/nativePlatform.ts`.
- **Unified Versioning & Offline-Safe Update Gate**: Bumped `package.json` version to `2.4.0`, injected `__APP_VERSION__` via `vite.config.ts`, added pure `src/utils/appVersion.ts` (`compareSemver`, `isDevVersion`, `evaluateUpdateStatus`), synced `firebaseTelemetry.ts`, and added `src/components/UpdatePromptBanner.tsx` (soft dismissible banner + online-only force-update modal that never locks out offline worshippers).
- **Supported Platforms & Downloads UI**: Added `src/data/platformsCatalog.ts` and `src/components/platforms/PlatformsDownloadSheet.tsx` (Web/PWA, Android, iOS, Windows/macOS/Linux via Tauri v2, Wear OS, Apple Watch, Android TV, Apple tvOS) wired into `AccountSettingsSheet.tsx` and `HubView.tsx` overview.
- **GitHub Actions CI/CD & Security**: Added `.github/dependabot.yml`, `codeql.yml`, `dependency-review.yml`, `ci-dev.yml` (with Firebase App Distribution debug APK job), updated `deploy-prod.yml` (strict `release` PR-only Firestore rules/indexes deploy + `vX.Y.Z` tag creation), `release-multiplatform.yml` (per-platform release checkboxes + `v*` tag triggers), bumped CI workflows to Node 24 for Capacitor 9 compatibility, wired `platform_version_policy_json` + `UpdatePromptBanner` into `src/App.tsx`, scaffolded Tauri v2 desktop config (`src-tauri/`), generated native `android/` and `ios/` Capacitor workspaces with permissions, deep links (`com.ai.afazs.nimat://`), side-by-side `.debug` flavor, optional `key.properties` signing, added `docs/mobile/COMPANION_APPS_ROADMAP.md` (Phase 4 Watch & TV), and expanded `.gitignore` for signing/Firebase secret files.

## 2026-12-20 — Fix Startup Crash on Standalone `VITE_FIREBASE_DATABASE_ID=(default)`
- **Root Cause & Fix (`src/utils/firebaseEnv.ts`, `tests/firebaseEnv.test.ts`)**: Tightened the fail-fast `VITE_FIREBASE_APP_ID` check to trigger only when `VITE_FIREBASE_APP_ENV=production` is explicitly set (App Hosting / mobile release), preventing a startup crash in AI Studio preview when `VITE_FIREBASE_DATABASE_ID=(default)` is present in the environment without `VITE_FIREBASE_APP_ID`.
- **Verification**: Verified resolver output against exact Vite dev env vars, restarted dev server (`/api/health` 200 OK), and passed all 18 unit tests, TypeScript check, and production build.

## 2026-12-20 — Flipped Release Branching (`main` Dev Default → `release` Production)
- **GitHub Actions (`.github/workflows/deploy-prod.yml`)**: Flipped triggers so `main` (default development branch matching AI Studio sync) runs CI checks only (`npm test`, `npm run lint`, `npx eslint firestore.rules`, `npm run build`), while PR merges into `release` run CI checks and deploy shared `firestore.rules` + Standard indexes to `nimat-ai` `(default)`.
- **App Hosting & Docs**: Updated `apphosting.yaml` comments, [ADR-0016](../decisions/0016-single-project-nimat-ai-dual-app-release.md), and `docs/standards/PRODUCTION_AND_RELEASE.md` to track `release` for production rollouts.

## 2026-12-20 — Single-Project `nimat-ai` Dual-App Release Pipeline (`develop` → `main`)
- **Same-Project Resolver (`src/utils/firebaseEnv.ts`)**: Upgraded client and server config resolution to support `development` (AI Studio dev web app + dev DB) and `production` (`nimat-web` + `(default)` Standard DB) inside `nimat-ai`, with fail-fast validation when `VITE_FIREBASE_APP_ID` is omitted for production overrides and expanded unit tests (`tests/firebaseEnv.test.ts`).
- **Environment Visibility**: Updated `src/services/firebase.ts`, `src/components/SuperAdminView.tsx`, and `server.ts` startup logs to display active environment (`Development` vs. `Production`), database ID, and short Web App ID suffix.
- **App Hosting & GitHub Actions**: Scoped `apphosting.yaml` with `BUILD` (public `VITE_FIREBASE_*`) vs. `RUNTIME` (`FIREBASE_*` + `GEMINI_API_KEY` secret). Updated `.github/workflows/deploy-prod.yml` to run CI checks on `develop` & `main` and deploy shared `firestore.rules` + Standard indexes to `(default)` on `main` (App Hosting owns full-stack rollout).
- **Android Debug / Release Modes**: Updated `scripts/build-mobile-firebase.ts` and added `npm run build:mobile:debug` / `npm run build:mobile:release` scripts.
- **Docs**: Added [ADR-0016](../decisions/0016-single-project-nimat-ai-dual-app-release.md) (superseding ADR-0015), updated `docs/decisions/README.md`, `docs/standards/PRODUCTION_AND_RELEASE.md`, and `.env.example`.

## 2026-12-19 — Connected to `nimat-ai` Firebase Project
- **Firebase Provisioning**: Successfully provisioned and bound the app to Firebase project `nimat-ai` (`ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438`).
- **Configuration & Rules**: Updated `firebase-applet-config.json`, synced database ID in `firebase.json`, updated default alias in `.firebaserc`, and deployed Firestore security rules.
- **Verification**: Dev server restarted, health check 200 OK, tests (16/16) and build checks passing cleanly.

## 2026-12-19 — GitHub Import Migration & Environment Normalization
- **Lockfile & Artifact Cleanliness**: Removed redundant root `bun.lock` to ensure standard npm package management.
- **Environment Declarations**: Added `GEMINI_API_KEY=`, `PORT=3000`, and `DISABLE_HMR=false` to `.env.example` to ensure full environment parity.
- **Verification**: Verified dev server health (`/api/health` 200 OK), HTML delivery (200 OK), all unit tests passing (16/16), TypeScript lint (`tsc --noEmit`), and production build (`compile_applet`).

## 2026-12-19 — Dual-Environment Firebase Setup (Dev Default + Prod `nimat-ai` Override)
- **Kept Development Default Intact**: `firebase-applet-config.json` and `firebase.json` stay on AI Studio's managed dev project (`studio-8325749739-eefac` / `ai-studio-c59c0f3f-3562-4a8c-9df5-1360c3c65b8c`), while `.firebaserc` adds explicit `dev` and `prod` (`nimat-ai`) aliases ([ADR-0015](../decisions/0015-dual-environment-firebase-dev-and-prod.md)).
- **Shared Env Resolver (`src/utils/firebaseEnv.ts`)**: Added pure, unit-tested client & server config resolvers wired into `src/services/firebase.ts`, `server/entitlementGuard.ts`, `server.ts` startup logs, `SuperAdminView.tsx` subtitle, and `scripts/build-mobile-firebase.ts`. Partial client overrides fail fast to prevent mixing dev/prod keys.
- **Production CLI & GitHub Actions**: Added `firebase.prod.json`, `firestore.indexes.standard.json` (`"indexes": []` for Firestore Standard), expanded `.env.example` (zero secrets), and added `.github/workflows/deploy-prod.yml` (`workflow_dispatch`, ready to enable on `push` to `main`). Updated `docs/standards/PRODUCTION_AND_RELEASE.md` with GitHub Variables/Secrets and Cloud Run/App Hosting instructions.

## 2026-12-19 — Rebrand to Nimat - Live with Islam (Learn · Worship · Inspire)
- **Canonical Brand Identity** ([ADR-0014](../decisions/0014-rebrand-to-nimat-live-with-islam.md)): Renamed user-facing branding across the app shell (`DesktopSidebar`, `TabletNavRail`, `AppTopBar`, `App.tsx` maintenance screen), install/update prompts (`PWAInstallButton`, `PWAUpdatePrompt`), share cards (`ShareCardSheet` watermark and export filenames), subscription UI (`RecitationCoachPanel`, `SubscriptionPlansView`, `subscriptionCatalogService`), offline summary/audio/push fallbacks (`quranApi`, `audioController`, `messagingService`, `firebase-messaging-sw.js`), `ErrorBoundary` log prefix, `index.html` SEO/OpenGraph/JSON-LD, `vite.config.ts` PWA manifest, `capacitor.config.json` `appName`, `server.ts` Scholar prompt/health slug/startup log, and `server/entitlementGuard.ts`.
- **Preserved Identifiers**: Kept `capacitor.config.json` `appId` (`noor.al.huda.app` pending the legacy Play Store package ID), `localStorage` keys (`noor_al_huda_*`), IndexedDB name (`noor_al_huda_offline_db`), Firestore paths/rules, `metadata.json`, and teacher persona (`Ustadha/Ustadh Noor`) intact for zero-breakage continuity.
- **Verification**: `npm test` (12/12 passing), `tsc --noEmit` (0 errors), production build (`compile_applet`) succeeded, restarted dev server verified on `/api/health`.

## 2026-12-19 — Standalone Full-Screen AI Scholar, Auto-Scroll Fixes, Editorial Widths & Edge-Aware Tooltips
- **Dedicated Full-Screen AI Scholar Page** (`src/components/AIScholarView.tsx`, `src/App.tsx`): Detached AI Scholar from `NavigationShell` and `HubStudyBar` into its own `h-dvh overflow-hidden` full-screen chat screen with a pinned header, **Smart Back** button returning to `previousTab` (plus `Esc` shortcut), centered `max-w-3xl` thread, calm empty welcome state, pinned safe-area composer, and non-fatwa citation disclaimer ([ADR-0013](../decisions/0013-standalone-ai-scholar-and-layout-polish.md)).
- **Auto-Scroll Root-Cause Fixes**: Enabled manual scroll restoration (`history.scrollRestoration = 'manual'`) and top resets on `activeTab` change (`App.tsx`); replaced `bottomRef.current?.scrollIntoView()` with container-only `threadScrollRef` scrolling (`AIScholarView.tsx`); changed full-height shell to `h-dvh overflow-hidden` (`Navigation.tsx`); replaced `autoFocus` with `focus({ preventScroll: true })` (`MushafBookView.tsx`); added guarded `didMountSectionRef` scroll-to-top resets on sub-tab switches in `HubView.tsx`, `WorshipView.tsx`, and `DailyLearningView.tsx`.
- **Tailored Editorial Widths**: Parameterized `NavigationShell` with per-screen max widths (`Home`/`Admin`: `1280px`, `Quran`/`Hadith`: `1380px`, `Worship`: `1160px`, `Hub`: `1200px`, `Study`/`Hifz`/`Tutor`: `1120px`) and removed duplicate horizontal gutters in `RecitationTutorView.tsx`.
- **Edge-Aware Tooltips & Everyday English + Arabic Copy**: Rewrote `src/components/ui/Tooltip.tsx` with `useLayoutEffect` measurement, `12px` viewport clamping, side flipping, wrapping, and scroll/Escape dismissal; upgraded native `title=` attributes and added clear everyday English + Arabic tooltips across `AppTopBar`, `DesktopSidebar`, `TabletNavRail`, `PillarSubNav`, `QuranReaderToolbar`, `HadithLibrary`, and `HubView`. Aligned `ShortcutsModal.tsx`, `CommandPalette.tsx`, and `SuperAdminView.tsx` labels with standalone AI Scholar.
- **Verification**: `npm test` (12/12 passing), `tsc --noEmit` (0 errors), production build (`compile_applet`) succeeded, zero `any`/unsafe DOM calls/`autoFocus` regressions in `src/` & `tests/`.

## 2026-12-19 — Standalone Quran & Hadith Pillars, Overview-First Grouped Hub & Top-Bar AI Scholar
- **Standalone 5-Pillar Navigation** (`Home`, `Quran`, `Hadith`, `Worship`, `Hub`): Promoted **Quran** (`2`) and **Hadith** (`3`) to dedicated top-level pillars with zero sub-bar chrome above either reader, and moved **Hifz (Quran + Hadith)**, **AI Recitation Tutor**, and **Learn** (`Guides`, `Lessons`, `Topics`, `AI Scholar`) into **Hub** (`5`) ([ADR-0012](../decisions/0012-standalone-quran-hadith-and-hub-overview.md), superseding ADR-0011).
- **Overview-First Grouped Hub** (`src/components/HubView.tsx`): Added unboxed live summary strip (`Hifz Due`, `Reading Streak`, `Khatam Progress`, `Alerts`) and 2×2 grouped cards — **Study** (`Guides`, `Lessons`, `Topics`, `AI Scholar`), **Practice** (`Hifz Q+H`, `Tutor`), **Library** (`Saved`, `Goals`, `Stats`), and **Alerts** (`Reminders`) — plus `← Hub` return controls via `HubStudyBar` and `HubPracticeBar`. Moved the due-Hifz indicator to `Hub` across desktop sidebar, tablet rail, and mobile bottom bar.
- **Top-Bar AI Scholar Quick Shortcut** (`src/components/navigation/AppTopBar.tsx`, `Navigation.tsx`): Added persistent compact `Scholar` shortcut (`md+`: icon + label; `<md`: `44px × 44px` icon button) preserving full-height composer layout.
- **Zero-Loss Routing, Search, PWA & Shortcuts**: Updated `src/utils/navigationRoutes.ts` (`HubGroupId`, `getHubGroupForSubTab`, `resolveLegacyRoute`), `CommandPalette.tsx` (added `Hub Overview` + group-prefixed labels), `ShortcutsModal.tsx` (`1`–`5` pillars + `6` Guides, `7` Scholar, `8` Tutor, `9` Hifz), `SuperAdminView.tsx` banner targets, `WorshipView.tsx` & `AccountSettingsSheet.tsx` copy, and `vite.config.ts` PWA shortcuts (`/?tab=quran`, `/?tab=hadith`, `/?tab=worship`, `/?tab=hub&section=practice`).
- **Verification**: `npm test` (12/12 passing), `tsc --noEmit` (0 errors), production build (`compile_applet`) succeeded, zero `any`/unsafe DOM calls/removed imports in `src/` & `tests/`.

## 2026-12-19 — Five-Pillar Information Architecture, Unified Hub & Legacy Route Adapter
- **5-Pillar Shell** (`Home`, `Read`, `Worship`, `Learn`, `Hub`): Reorganized desktop sidebar, tablet rail, and mobile bottom bar into 5 direct pillars, retiring the hidden mobile `More` drawer while keeping verified `Super Admin` in Account & Settings ([ADR-0011](../decisions/0011-five-pillar-information-architecture.md)).
- **Read & Learn Pillar Sub-Bars** (`src/components/navigation/PillarSubNav.tsx`): Added `ReadPillarBar` (`Quran | Hadith | Hifz | Tutor`, displaying `dueHifzCount` on `Hifz` and preserving **both Quran and Hadith SM-2 cards**) and `LearnPillarBar` (`Guides | Lessons | Topics | AI Scholar`).
- **Worship Consolidation** (`src/components/WorshipView.tsx`): Simplified 6 tabs to 4 crisp tabs — `Prayer` (inline `Times | Qibla`), `Duas & Dhikr` (`Tasbeeh | Adhkar | Duas | 99 Names` with extracted `AsmaUlHusnaPanel.tsx`), `Fasting & Zakat` (`Fasting | Zakat`), and `Calendar` (linking straight to `Hub → Reminders`).
- **Unified Personal Hub** (`src/components/HubView.tsx`): Consolidated `Saved` (Bookmarks, drag-reorder folders, Reflection Notes, cloud pagination), `Goals` (Daily Reading Goal & 30-Juz Khatam), `Stats` (7d/30d Ibadah Insights, 30-day Dhikr fetch, Recitation mistakes, Hifz Q+H links), and `Reminders` (single unified alert control panel incl. `ReminderCategoriesCard`).
- **De-duplication & Zero Feature Loss**: Replaced duplicated reminder toggles in `AccountSettingsSheet.tsx` and `WorshipView.tsx` with clean links to `Hub → Reminders`; converted `HomeDashboard.tsx` Salah buttons into a compact read-only progress summary (`X/5 Fard logged`) with a 1-tap jump to `Worship → Prayer`; slimmed `DailyLearningView.tsx` to `Guides`, `Lessons`, and `Topics` while transparently redirecting legacy sub-sections.
- **Legacy Route Adapter & Unified Offline Search**: Added pure `src/utils/navigationRoutes.ts` (`resolveLegacyRoute`, session jump helpers) keeping every old URL/PWA deep link valid plus compatibility hotkeys `6`–`8`, updated `vite.config.ts` PWA shortcuts, and added pure `src/utils/unifiedSearchIndex.ts` indexing Guides (9), Duas (42), Adhkar (9), Topics (8), Lessons (6), and Hijri Events (21+) in `CommandPalette.tsx`.
- **Verification**: `npm test` (12/12 passing), `tsc --noEmit` (0 errors), production build (`compile_applet`) succeeded, zero `any`/unsafe DOM calls in touched files.

## 2026-12-18 — Bundled Sacred Content JSON, Multi-Madhhab Guides Hub, Verified Events & Granular Reminders
- **Bundled Offline JSON Content Layer** (`src/data/content/`): Extracted sacred core data verbatim (zero altered Arabic text/diacritics) into `worshipBasics.json`, `masnoonDuas.json`, `islamicKnowledge.json`, `islamicEvents.json`, and `practiceGuides.json` ([ADR-0009](../decisions/0009-bundled-json-and-remote-config-content-layer.md)).
- **Verified Islamic Events & Scholarly Notes**: Enriched 21 canonical events with `rulingType`, `dateConfidence`, `scholarlyNote`, and `sources` (including Seerah, Sahaba, Shuhada, and Forbidden Fasting days; zero invented Prophet birth dates). Added `forbidden_fast` calendar filter, expandable scholarly notes, and optional additive Remote Config overlay (`curated_events_overlay_json` merged safely via `mergeEventOverlays()`).
- **Multi-Madhhab Practice & Fiqh Guides Hub** (`src/components/worship/PracticeGuidesHub.tsx`): Replaced the legacy 3-guide block in `DailyLearningView.tsx` with a searchable, audio-enabled hub covering 9 guides with All/Hanafi/Majority notes, ruling badges, and person sub-tabs for *Ghusl al-Mayyit & Kafan* (Adult Male, Adult Female, Child & Stillborn/Miscarried) and *Salat al-Janazah* (Adult Male, Adult Female, Child) ([ADR-0010](../decisions/0010-multi-madhhab-guides-and-verified-events.md)).
- **Forbidden Fasting Warnings & Cross-Links**: Added `getForbiddenFastingNotice()` banner in `FastingAndQadaPanel.tsx` (1 Shawwal, 10–13 Dhul Hijjah) and Quick Worship & Fiqh Guides strip in `WorshipView.tsx` while keeping existing deep links (e.g. `/?tab=worship&section=tasbeeh`) intact.
- **Granular Opt-In Reminders & Bug Fix**: Added `ReminderCategoriesCard.tsx` (`localStorage`-backed so `firestore.rules` stays unchanged) and updated `src/services/messagingService.ts` to use `isEventReminderAllowed()` — fixing a bug where `ev.reminderEnabled === false` was ignored — plus optional White Days, Jumu'ah Surah Al-Kahf, and Daily Adhkar reminders.
- **Verification**: `npm test` (10/10 passing), `tsc --noEmit` (0 errors), production build (`compile_applet`) succeeded, and relative Markdown links checked.
- **Follow-up Note**: Recommend qualified local scholar spot-check of exact Arabic diacritics/wording in newly added *Janazah* duas, *Kafan* details, and *Ikhtilaf* notes before wide public launch, plus real-device notification/sensor testing.

## 2026-12-18 — Provider-Agnostic Knowledge Base & Living Docs Governance
- **Added**: Canonical root [`AGENTS.md`](../../AGENTS.md) with non-negotiable guardrails, progressive-disclosure doc routing, and mandatory Change-to-Doc Update Matrix.
- **Added**: Thin redirect-only assistant pointers at `.github/copilot-instructions.md`, `GEMINI.md`, and `CLAUDE.md` (zero duplicated rules).
- **Added**: Compact provider-agnostic workflow guide (`docs/standards/AGENTIC_WORKFLOW.md`) linked from `AGENTS.md` and `docs/README.md`, covering the 6-step lifecycle, quality-first 1–3 starting doc budget with mandatory cross-layer escalation, code-to-architecture/doc impact matrix, risk-level review triggers (+ Sacred/Islamic overlay), risk-mitigation & owner notification protocol, and copy-paste prompt templates.
- **Added**: Modular knowledge base under `docs/`:
  - Islamic domain & fiqh standards (`docs/domain/ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md`) with legal classifications (`Fard`/`Wajib`, `Sunnah Mu'akkadah`, `Sunnah Ghair Mu'akkadah`/`Mustahabb`/`Nafl`, `Mubah`, `Makruh`, `Haram`), sacred text/media integrity, no-fatwa guardrails, and prayer/fasting/Zakat invariants
  - Product catalog (`docs/product/PRODUCT_AND_FEATURES.md`)
  - Architecture suite (`SYSTEM_ARCHITECTURE.md`, `DATA_SYNC_AND_OFFLINE.md`, `SECURITY_AUTH_AND_ENTITLEMENTS.md`, `AI_AND_SERVER_ENDPOINTS.md`, `DESIGN_SYSTEM_AND_UX.md`)
  - Standards suite (`AGENTIC_WORKFLOW.md`, `CODING_GUIDELINES.md`, `TESTING_AND_QUALITY.md`, `PRODUCTION_AND_RELEASE.md`, `ADVANCED_THINKING.md`)
  - 8 accepted ADRs + index + blank template (`docs/decisions/`)
  - 6 reusable vendor-neutral task playbooks (`docs/playbooks/`)
  - Living history logs (`CHANGELOG.md`, `BUGS_AND_LESSONS_LEARNED.md`, `TECH_DEBT_AND_ROADMAP.md`)
- **Scope**: Documentation and governance only — zero application source, UI, or `firestore.rules` changes.

## 2026-12-18 — Complete Code, Architecture & Security Review Fixes
- **Security & Entitlements**:
  - Aligned client entitlement checks (`src/services/subscriptionCatalogService.ts`, `src/services/entitlementService.ts`) with `server/entitlementGuard.ts` so `ai_recitation_voice` and `ai_recitation_personas` strictly require the `voice_coach` Add-On even during trials/previews (see [ADR-0004](../decisions/0004-strict-voice-coach-addon-parity.md)).
  - Hardened `server.ts` and `server/entitlementGuard.ts`: JSON parse error middleware, centralized API error handler, `AbortSignal.timeout(8_000)` on outbound fetches, caught `verifier.verify()` errors, tightened usage-create fallback, and returned `400` on invalid `voiceName` before `403` entitlement rejection.
  - Updated and deployed `firestore.rules` with bounded custom Islamic event validations (`npx eslint firestore.rules` clean with 0 warnings/errors).
- **Architecture, Data & Reliability**:
  - Added strict custom Islamic event/task TypeScript models (`src/types/app.ts`) removing `as unknown as` casts.
  - Extracted pure sanitizer module `src/utils/islamicEventSanitizers.ts` (bounds enforcement, safe numeric day parsing preventing `NaN`).
  - Fixed silent drop of `autoNightMode` and `elderComfort` during `loadAndMergeCloudState` in `src/services/syncRepository.ts`.
  - Wired custom event reminders in `src/services/messagingService.ts`.
  - Updated `src/components/worship/IslamicCalendarEventsSection.tsx` and `src/components/worship/HijriAndJumuahSection.tsx` to index events per cell (avoiding O(n) per-cell scans) and only show completion checkboxes on task-type items.
  - Improved resilience in `src/services/recitationService.ts`, `src/context/RemoteConfigContext.tsx`, `src/components/ErrorBoundary.tsx`, and `src/components/HomeDashboard.tsx`.
- **Verification**: `npm test` (9/9 passing), `npx eslint firestore.rules` (0 warnings/errors), production build and `tsc --noEmit` passing.

## 2026-12-18 — UI & UX Polish (Calendar Actions, Banners, Responsiveness)
- **Worship Calendar**: Moved the **Add Event & Task** button into the calendar view card next to the pagination controls for clearer discoverability.
- **Home Dashboard Banners**: Updated `HomeDashboard.tsx` so both the announcement banner and seasonal reflection banner render simultaneously instead of the announcement banner hiding seasonal reflection.
- **Responsiveness Fix**: Resolved horizontal overflow caused by the Sunnah Quick Surahs strip using `min-w-0` on flex/grid containers and cards, `flex-wrap`, and `xl:grid-cols-6` for smooth desktop/tablet/mobile adaptation.
