# Multi-Device Architecture, Companion Sync, Linked Devices UI & Daily Companion Roadmap

> **Document Status**: Architectural & Feature Plan (Plan-Only Deliverable)  
> **Scope Boundary**: This document strictly separates **Verified Existing Implementation** (files and symbols currently present in the repository) from **Target Architecture / Planned Contracts** (proposed schemas, Express routes, Firestore rules extensions, native plugins, and UI sub-views). Nothing in this plan alters production code, build configurations, `firestore.rules`, `firebase-blueprint.json`, or `security_spec.md`.

---

## Executive Summary & Architectural Principles

**Nimat - Live with Islam** (*Learn · Worship · Inspire*) serves worshippers across eight platform tiers: **Web/PWA**, **Android (Capacitor)**, **iOS / iPadOS (Capacitor)**, **Desktop (Tauri v2: Windows/macOS/Linux)**, **Wear OS**, **Apple Watch**, **Android TV / Google TV**, and **Apple tvOS**. Expanding seamless cross-device continuity and daily-life Islamic companion workflows must uphold five foundational architectural invariants already established in the codebase:

1. **Offline-First Sacred Core ([ADR-0001](../decisions/0001-offline-first-sacred-core.md))**: Core Quran reading, Hadith library, Hifz spaced repetition, astronomical Prayer Times, Qibla direction, Tasbeeh/Adhkar, Fasting/Qada, Zakat calculation, Hijri Calendar, and Practice Guides must function **free, ad-free, and 100% offline** with zero login walls or network gating across every tier—including standalone watches and 10-foot TVs.
2. **Strict Single-Owner Cloud Isolation ([ADR-0002](../decisions/0002-strict-single-owner-firestore-isolation.md))**: All personal worship logs, bookmarks, Hifz cards, reflection notes, and linked device metadata reside exclusively under `/users/{userId}` and require verified Google authentication (`email_verified == true`). Household or Masjid sharing applies **only** to opt-in schedules and community notices—never exposing individual worship compliance (*satr*).
3. **Single-Project `nimat-ai` Dual-Database Environment Isolation ([ADR-0016](../decisions/0016-single-project-nimat-ai-dual-app-release.md))**: While Firebase Auth is shared at the `nimat-ai` project level, development (`ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438`) and production (`(default)`) Firestore databases are strictly isolated via `src/utils/firebaseEnv.ts` (`resolveFirebaseClientConfig`, `resolveFirebaseServerConfig`). Multi-device device registries and ephemeral TV pairing sessions must carry and enforce explicit environment binding so QA and live user devices never cross-wire.
4. **Five-Pillar Information Architecture Stability ([ADR-0012](../decisions/0012-standalone-quran-hadith-and-hub-overview.md))**: The primary shell preserves the five visible pillars (`Home`, `Quran`, `Hadith`, `Worship`, `Hub` in `src/components/navigation/navConfig.ts`). Multi-device management integrates cleanly as a dedicated `Hub` sub-view (`?tab=hub&section=devices`) rather than adding a 6th navigation pillar.
5. **Server-Authoritative AI & Entitlements ([ADR-0003](../decisions/0003-server-side-gemini-proxy-and-monotonic-quotas.md), [ADR-0004](../decisions/0004-strict-voice-coach-addon-parity.md))**: `GEMINI_API_KEY` remains strictly server-side in `server.ts`, and `server/entitlementGuard.ts` remains the sole authority for Plus Core and Add-On quotas (`voice_coach`, `deep_scholar`, `extra_quota`). Companion watches and TVs never call Gemini directly.

---

### Verified Repository Inventory (Existing Implementation Baseline)

Every path and symbol below has been directly verified in the repository:

| Layer / Tier | Verified File Paths | Verified Symbols & Current Behavior |
| --- | --- | --- |
| **Web / PWA Shell & Routing** | `src/App.tsx`, `src/utils/navigationRoutes.ts`, `src/components/navigation/navConfig.ts`, `src/components/navigation/AppTopBar.tsx`, `src/components/navigation/PillarSubNav.tsx` | `SanctuaryRouter`, `PILLAR_NAV_ITEMS` (5 pillars), `PillarId`, `HubGroupId`, `HubSubTab`, `resolveLegacyRoute()`, `setPendingHubTab()`, `consumePendingHubTab()`, `HubStudyBar`, `HubPracticeBar` |
| **Hub, Settings & Directory** | `src/components/HubView.tsx`, `src/components/navigation/AccountSettingsSheet.tsx`, `src/components/CommandPalette.tsx`, `src/components/platforms/PlatformsDownloadSheet.tsx`, `src/data/platformsCatalog.ts` | `HubView` (`overview`, `saved`, `goals`, `stats`, `reminders`), `AccountSettingsSheet`, `CommandPalette`, `PlatformsDownloadSheet`, `PLATFORMS_CATALOG` (`web`, `mobile`, `desktop`, `watch`, `tv`), `getPlatformsByCategory()` |
| **State, Sync & Local Storage** | `src/types/app.ts`, `src/context/AppContext.tsx`, `src/services/syncRepository.ts`, `src/services/firebase.ts`, `src/utils/firebaseEnv.ts` | `LocalAppState`, `UserPreferences`, `ReadingProgress`, `DailySalahRecord`, `DailyDhikrStat`, `HifzCard`, `BookmarkItem`, `ReflectionNote`, `AppProvider`, `useApp()`, `loadLocalState()`, `saveLocalState()`, `loadAndMergeCloudState()`, `syncProfileToCloud()`, `upsertDhikrStatCloud()`, `mergeCustomIslamicEvents()`, `pruneDhikrByDate()`, `toSafeFirestoreId()`, `isFirestoreDegraded()`, `resolveFirebaseClientConfig()` |
| **Worship, Time & Content** | `src/services/prayerService.ts`, `src/services/hijriCalendar.ts`, `src/services/sm2.ts`, `src/services/messagingService.ts`, `src/services/hadithSpeechController.ts`, `src/data/content/islamicKnowledge.json` | `PRAYER_METHODS`, `computeDailyPrayerSchedule()`, `resolveLocationTimeZone()`, `getCityDateKey()`, `getHijriDate()`, `clampHijriOffset()`, `reviewHifzCard()`, `getPushSupportState()`, `enableNotificationsAndPush()`, `startLocalReminderScheduler()`, `DEVICE_TOKEN_ID_KEY`, `dhikrPresets` (`subhanallah`, `alhamdulillah`, `allahuakbar`, `astaghfirullah`, `salawat`, `subhanallah_wabihamdihi`, `tahlil`) |
| **PWA & Caching** | `vite.config.ts` | `VitePWA` (`registerType: 'prompt'`), Workbox precache + runtime caching (`fonts.googleapis.com`, `fonts.gstatic.com`, `api.quran.com`, `api.alquran.cloud`, `cdn.jsdelivr.net`), manifest shortcuts (`/?tab=quran`, `/?tab=hadith`, `/?tab=worship`, `/?tab=hub&section=practice`) |
| **Android (Capacitor 9)** | `capacitor.config.json`, `package.json`, `android/app/build.gradle`, `android/app/src/main/java/com/ibdalabs/nimat/MainActivity.java`, `src/services/nativePlatform.ts` | `appId: "com.ibdalabs.nimat"`, `MainActivity extends BridgeActivity` (`EdgeToEdge.enable(this)`), Capacitor plugins (`@capacitor-firebase/authentication`, `@capacitor-firebase/crashlytics`, `@capacitor/local-notifications`, `@capacitor/push-notifications`, `@capacitor/haptics`, `@capacitor-community/keep-awake`, `@capacitor/share`, `@capacitor/status-bar`), `getRuntimePlatform()` |
| **iOS / iPadOS (Capacitor 9)** | `capacitor.config.json`, `ios/App/App/AppDelegate.swift`, `ios/App/App/SceneDelegate.swift`, `ios/App/App/App.swift`, `ios/App/App/CapacitorView.swift` | Bundle ID `com.ibdalabs.nimat`, `AppDelegate` (`ApplicationDelegateProxy.shared`), `SceneDelegate`, Google Sign-In + Firebase config |
| **Desktop (Tauri v2)** | `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src-tauri/capabilities/default.json`, `src/services/nativePlatform.ts` | `identifier: "com.ibdalabs.nimat"`, `run()`, `focus_main_window()`, `TrayIconBuilder` ("Open Nimat", "Quit"), global shortcut `CmdOrCtrl+Shift+N`, `tauri-plugin-notification` (`dispatchDesktopNotification()`), `tauri://localhost` & `http://tauri.localhost` CORS origins |
| **Wear OS** | `android/wear/build.gradle.kts`, `android/wear/src/main/AndroidManifest.xml`, `android/wear/src/main/java/com/ibdalabs/nimat/wear/MainActivity.kt`, `android/wear/src/main/java/com/ibdalabs/nimat/wear/sync/WearDataSyncManager.kt`, `android/wear/src/main/java/com/ibdalabs/nimat/wear/ui/WearHomeScreen.kt` | `applicationId = "com.ibdalabs.nimat.wear"`, `minSdk = 30`, `com.google.android.wearable.standalone = true`, `WearDataSyncManager` (`DataClient` / `MessageClient` on `/nimat/prayer-schedule`, `/nimat/qibla`, `/nimat/tasbeeh`), `WearPrayerState` (`DEFAULT_MAKKAH_PRAYERS`), `computeMakkahBearing()`, `WearHomeScreen` (`PrayerSummaryCard`, `TasbeehCounterCard`, `QiblaIndicatorCard`) |
| **Apple Watch** | `ios/WatchApp/Info.plist`, `ios/WatchApp/NimatWatchApp.swift`, `ios/WatchApp/WatchSyncManager.swift`, `ios/WatchApp/WatchContentView.swift` | `CFBundleIdentifier = "com.ibdalabs.nimat.watchkitapp"`, `WKCompanionAppBundleIdentifier = "com.ibdalabs.nimat"`, `WatchSyncManager` (`WCSessionDelegate`, `UserDefaults` key `"nimat_watch_cached_sync_payload_v1"`, `sendTasbeehUpdate(phrase:count:)`, `computeMakkahBearing(lat:lon:)`), `WatchContentView`, `PrayerSummaryView`, `TasbeehView` (`DhikrPhrase` enum, `WKInterfaceDevice` haptics) |
| **Android TV / Google TV** | `android/tv/build.gradle.kts`, `android/tv/src/main/AndroidManifest.xml`, `android/tv/src/main/java/com/ibdalabs/nimat/tv/MainActivity.kt`, `android/tv/src/main/java/com/ibdalabs/nimat/tv/prayer/PrayerTimeCalculator.kt`, `android/tv/src/main/java/com/ibdalabs/nimat/tv/ui/TvDashboardScreen.kt` | `applicationId = "com.ibdalabs.nimat.tv"`, `LEANBACK_LAUNCHER`, `FLAG_KEEP_SCREEN_ON`, `PrayerTimeCalculator` (pure Kotlin solar math across 8 `TvCityPreset` cities), `TvDashboardScreen` (`CitySwitcherBar`, `NextSalahHeroCard`, `PrayerTimeCard`, `HijrahDate`, live `HH:mm:ss` countdown, Surah Ar-Ra'd 13:28 footer) |
| **Apple tvOS** | `ios/TVApp/Info.plist`, `ios/TVApp/NimatTVApp.swift`, `ios/TVApp/TVPrayerCalculator.swift`, `ios/TVApp/TVDashboardView.swift` | `CFBundleIdentifier = "com.ibdalabs.nimat.tv"`, `TVPrayerCalculator` (pure Swift solar math across 8 `TVCityPreset` cities), `TVDashboardView` (`@AppStorage("nimat_tv_selected_city_id")`, `@FocusState`, `TimelineView(.periodic)`, `cityPickerBar`, `nextSalahHero`, `prayerRow`, Surah Ar-Ra'd 13:28 footer) |
| **Backend & Rules** | `server.ts`, `server/entitlementGuard.ts`, `firestore.rules`, `firebase-blueprint.json`, `security_spec.md` | Express server (`PORT = 3000`, `Permissions-Policy: camera=(), microphone=(self), payment=()`, `scholarRateLimiter`, `ACTIVE_FIREBASE_SERVER_CONFIG`), Zero-IAM Firestore REST (`verifyFirebaseIdToken()`, `authorizeAiRoute()`, `checkFeatureAccessServer()`, `recordAuthoritativeDailyUsage()`), `firestore.rules` default-deny + `isVerifiedOwner(userId)` + `isValidId()` + bounded collections |

---

## 1. Per-Platform Capability & Value Matrix (R1)

### 1.1 Ecosystem Topology

Nimat uses a **Hub-and-Bridge** multi-device topology where Primary Sanctuary Hubs own full offline scripture storage and cloud sync, Watches tether locally to their host phone (with standalone offline fallbacks), and TVs operate autonomously offline by default with an optional, strictly scoped read-only sync channel:

```text
                        ┌─────────────────────────────────────────┐
                        │    Firebase Auth & Firestore (nimat-ai) │
                        │  • /users/{uid}/... (Owner-Isolated)    │
                        │  • /shared_schedules/{scheduleId} [Plan]│
                        └────────┬───────────────────────┬────────┘
                                 │                       │
        ┌────────────────────────▼──────┐       ┌────────▼────────────────────────┐
        │   Primary Sanctuary Hubs      │       │  Express Server (server.ts)     │
        │  (Cloud-Direct + Local-First) │       │  • /api/ai/* (GEMINI_API_KEY)   │
        │  • Web / PWA                  │◄─────►│  • /api/tv/pair/* [Planned]     │
        │  • Android (Capacitor 9)      │ HTTPS │  • /api/tv/schedule [Planned]   │
        │  • iOS / iPadOS (Capacitor 9) │       └────────────────┬────────────────┘
        │  • Desktop (Tauri v2)         │                        │ Optional Scoped
        └───┬───────────────────────┬───┘                        │ Read-Only Sync
            │                       │                            │ (Standalone Offline
   Wear Data Layer           WatchConnectivity                   │  by Default)
  (DataClient / Msg)        (WCSession Context)                  ▼
            │                       │               ┌─────────────────────────────┐
            ▼                       ▼               │  10-Foot Ambient Displays   │
   ┌─────────────────┐     ┌─────────────────┐      │  • Android TV / Google TV   │
   │    Wear OS      │     │   Apple Watch   │      │  • Apple tvOS               │
   │ (Standalone +   │     │ (Offline Cache  │      │  (Pure Offline Solar Math + │
   │  Phone Bridge)  │     │  + Phone Bridge)│      │   Optional QR/Code Board)   │
   └─────────────────┘     └─────────────────┘      └─────────────────────────────┘
```

### 1.2 Eight-Tier Capability & Value Matrix

| Tier | Verified ID & Runtime Stack | Sync Role & Topology | Hardware, OS & Input Capabilities / Constraints | Offline Fallback Behavior | Unique User Value Proposition |
| --- | --- | --- | --- | --- | --- |
| **1. Web / PWA** | Origin-scoped (`vite.config.ts` `VitePWA`, `id: "/"`, `WEB_APP_URL`); React 19 + Vite 8 + Tailwind v4 + Workbox | **Primary Sanctuary Hub** (Cloud-Direct + `localStorage` + Cache API) | **Capabilities**: Instant zero-install access, Workbox precache, Web Push (VAPID via `firebase-messaging-sw.js`), `MediaRecorder` mic for AI Recitation Tutor, `DeviceOrientationEvent` compass + manual bearing fallback, keyboard shortcuts (`1`–`5`, `Cmd/Ctrl+K`, `?`).<br>**Constraints**: `server.ts` sets `Permissions-Policy: camera=()` (no in-browser camera QR scan); iOS Safari limits background push unless installed to Home Screen. | Full local `localStorage` (`noor_al_huda_state_v1`), bundled Surahs/Duas/Guides/Events, local `adhan` + `hijriCalendar.ts` calculations, StaleWhileRevalidate scripture cache. | Universal instant sanctuary across any browser with zero app-store friction and full study/AI/worship parity. |
| **2. Android (Capacitor)** | `com.ibdalabs.nimat` (`capacitor.config.json`, `android/app/build.gradle`); Capacitor 9 WebView + `MainActivity` (`EdgeToEdge`) | **Primary Sanctuary Hub** + **Wear OS Bridge Host** | **Capabilities**: Native Google Sign-In (`@capacitor-firebase/authentication`), exact local notifications (`@capacitor/local-notifications`), FCM push (`@capacitor/push-notifications`), tactile haptics (`@capacitor/haptics`), screen wake lock (`@capacitor-community/keep-awake`), native share sheet (`@capacitor/share`), status bar theming (`@capacitor/status-bar`), magnetometer compass, Android Wear Data Layer bridge (**Planned Native Plugin**).<br>**Constraints**: Battery optimization (Doze) requires exact/alarm scheduling permissions for punctual Adhan reminders. | 100% functional without network or sign-in; local state + bundled corpus + device-local reminders; Wear bridge works over Bluetooth even without internet. | Always-in-pocket daily worship driver: native Adhan alerts, hardware Qibla compass, pocket Tasbeeh, and seamless phone-to-Wear OS sync. |
| **3. iOS / iPadOS (Capacitor)** | `com.ibdalabs.nimat` (`capacitor.config.json`, `ios/App/App/AppDelegate.swift`); Capacitor 9 WKWebView + Swift scene lifecycle | **Primary Sanctuary Hub** + **Apple Watch Bridge Host** | **Capabilities**: Native Google Sign-In, `UNUserNotificationCenter` local/push alerts, Taptic Engine haptics, `KeepAwake`, native share sheet, iPad multi-column split reading (`1380px` max width), `WatchConnectivity` `WCSession` bridge (**Planned Native Plugin**), CarPlay/Lock-Screen media controls (**Planned**).<br>**Constraints**: Strict iOS background execution limits; local notification cap (64 pending iOS notifications requires rolling 7–10 day prayer scheduler). | 100% offline local worship & scripture sanctuary; `WCSession` caches and transfers context over Bluetooth/local Wi-Fi independently of internet. | Refined iPhone pocket companion & iPad tablet Mushaf study experience, tightly coupled to Apple Watch and iOS Focus/lock-screen controls. |
| **4. Desktop (Tauri v2: Win / macOS / Linux)** | `com.ibdalabs.nimat` (`src-tauri/tauri.conf.json`, `mainBinaryName: "nimat"`); Rust Tauri v2 + native WebView + React SPA | **Primary Sanctuary Hub** (Cloud-Direct + Local-First) | **Capabilities**: Native system tray (`TrayIconBuilder` in `src-tauri/src/lib.rs`), global quick-open shortcut `CmdOrCtrl+Shift+N`, native OS notifications (`tauri-plugin-notification` via `dispatchDesktopNotification()`), large-canvas multi-pane layouts (`1280x820` default, `800x600` min), full keyboard navigation.<br>**Constraints**: No built-in camera QR scanning or magnetometer compass; relies on city presets/manual coordinates for Qibla bearing. | Full local `localStorage`/WebView storage, offline Adhan + Hijri scheduling, tray/hotkey restore with zero internet needed. | Distraction-free deep Quran/Tafsir/Hifz study workstation and quiet desk-side prayer countdown companion via system tray & global hotkey. |
| **5. Wear OS** | `com.ibdalabs.nimat.wear` (`android/wear/build.gradle.kts`, `minSdk = 30`); Kotlin + Jetpack Compose Wear M3 + Horologist + Play Services Wearable | **Phone-Tethered Companion** (Wear Data Layer primary + Standalone Offline Fallback) | **Capabilities**: `ScalingLazyColumn` round/square watch ergonomics, wrist haptics (`VIBRATE` / `HapticFeedbackType`), `WAKE_LOCK`, `DataClient` & `MessageClient` (`/nimat/prayer-schedule`, `/nimat/qibla`, `/nimat/tasbeeh`), `standalone = true` manifest flag; **Planned**: Wear Tiles, Watch Face Complications, on-watch magnetometer compass.<br>**Constraints**: Tiny viewport (glanceable 1–3 data points max), constrained battery, no long-form reading or AI chat. | `WearPrayerState` ships `DEFAULT_MAKKAH_PRAYERS` and cached last-synced `DataItem`s; **Planned**: port lightweight local solar calculator so untethered watches recalculate locally for last known city. | Eyes-free, phone-in-pocket wrist companion: silent haptic Tasbeeh beads, glanceable Next Salah countdown, Qibla bearing, and one-tap Salah check-in. |
| **6. Apple Watch** | `com.ibdalabs.nimat.watchkitapp` (`ios/WatchApp/Info.plist`); SwiftUI (`watchOS`) + `WatchConnectivity` | **Phone-Tethered Companion** (`WCSession` primary + `UserDefaults` Offline Cache) | **Capabilities**: SwiftUI `.page` `TabView`, `WKInterfaceDevice.current().play(.click | .success)` Taptic feedback, `WCSession` `sendMessage` + `updateApplicationContext`, `UserDefaults` cache (`nimat_watch_cached_sync_payload_v1`); **Planned**: WidgetKit complications (`AccessoryCircular` / `AccessoryRectangular`), watch magnetometer heading, App Group defaults.<br>**Constraints**: No direct Firebase Auth SDK; must rely on iPhone host for cloud sync and heavy corpus storage. | Boots immediately from `UserDefaults` cached payload or `WatchSyncManager.defaultPrayers`; counts Tasbeeh offline and flushes context when iPhone becomes reachable. | Instant Digital Crown & Taptic wrist dhikr ring, Hijri/Next Salah watch-face complications, and effortless Qibla bearing at a glance. |
| **7. Android TV / Google TV** | `com.ibdalabs.nimat.tv` (`android/tv/build.gradle.kts`, `minSdk = 26`); Kotlin + Jetpack Compose for TV (`androidx.tv:tv-material:1.0.0`, `LEANBACK_LAUNCHER`) | **Standalone Offline Autonomous** + **Optional Paired Read-Only Display** | **Capabilities**: 10-foot high-contrast dark sanctuary palette (`NimatTvColorScheme`), D-pad directional focus engine (`CitySwitcherBar` `LazyRow`), `FLAG_KEEP_SCREEN_ON`, pure Kotlin astronomical `PrayerTimeCalculator` (`18°/17°` + `HijrahDate`), zero touchscreen required; **Planned**: optional ephemeral QR/6-char pairing (`GET /api/tv/schedule`), Masjid Iqamah & Jumu'ah board, 30-day cached schedule.<br>**Constraints**: Shared living-room/Masjid hardware—**must never** hold personal Google OAuth tokens or personal worship logs; D-pad only (minimal text entry). | 100% standalone offline from first boot using pure Kotlin solar math and 8 `TvCityPreset` cities (expanding to full city list + 30-day paired cache). | Serene 10-foot household wall clock and Masjid prayer/Iqamah board with live `HH:mm:ss` countdown and daily Quranic reflection—requiring zero account or Wi-Fi. |
| **8. Apple tvOS** | `com.ibdalabs.nimat.tv` (`ios/TVApp/Info.plist`); SwiftUI for tvOS + `@AppStorage` + `TimelineView` | **Standalone Offline Autonomous** + **Optional Paired Read-Only Display** | **Capabilities**: Siri Remote `@FocusState` & `.focusSection()`, leak-free `TimelineView(.periodic(from: .now, by: 1.0))` clock, pure Swift `TVPrayerCalculator` (`TVCityPreset`), `@AppStorage("nimat_tv_selected_city_id")`, Arabic + English Surah Ar-Ra'd 13:28 footer; **Planned**: optional ephemeral QR/6-char pairing (`GET /api/tv/schedule`), Hijri calendar header, Masjid Iqamah board, pure-vocal Adhan chime option.<br>**Constraints**: Shared screen privacy boundary (zero personal account state); tvOS does not support WebView/Capacitor or local web servers. | 100% standalone offline from first boot using `TVPrayerCalculator` and `@AppStorage`; retains last paired 30-day schedule across reboots without internet. | Calm Apple TV living-room & Masjid sanctuary centerpiece matching Nimat's Emerald & Parchment editorial aesthetic. |

---

## 2. Device Linking & Companion Data Sync Architecture (R2)

### 2.1 Four Concrete Device-Linking Flows

#### Flow A — Primary Account-Linked Devices (Web/PWA, Android, iOS, Desktop)
1. **Local-First Boot (Unlinked / Guest Mode)**: Every primary tier boots immediately from `localStorage` (`noor_al_huda_state_v1` in `src/services/syncRepository.ts`) with full sacred-core functionality and zero network dependency.
2. **Verified Authentication**: User optionally signs in with Google (`email_verified == true` enforced by `firestore.rules` `isVerifiedOwner(userId)`). Native Android/iOS use `@capacitor-firebase/authentication`; Web/PWA and Desktop use popup/OAuth within Firebase Auth (`nimat-ai`).
3. **Stable `deviceId` Registration (Target Architecture)**: Extending the existing `DEVICE_TOKEN_ID_KEY` pattern (`noor_al_huda_push_token_id_v1` in `src/services/messagingService.ts`), each installation generates/persists a stable device identifier (`nimat_device_id_v1`, matching `/^[a-zA-Z0-9_-]{8,64}$/`). Upon sign-in or foreground resume, the client upserts `/users/{uid}/devices/{deviceId}` (**Planned Collection**) with `platformTier`, `deviceName`, `appVersion`, `capabilities`, `syncCategories`, and `lastSyncedAt`.
4. **Bidirectional Merge & Incremental Sync**: `loadAndMergeCloudState(uid, localState)` runs on sign-in and reconciles profile, bookmarks, Hifz cards, notes, and Dhikr stats deterministically (Section 2.4). Subsequent mutations write locally first and flush incrementally via `syncProfileToCloud()`, `upsertBookmarkCloud()`, `upsertHifzCardCloud()`, `upsertNoteCloud()`, and `upsertDhikrStatCloud()`.

#### Flow B — Wear OS Local Bridge (Android Phone ↔ Wear OS)
1. **OS-Level Pairing**: Paired via Google Play Services Wearable node pairing (`WearDataSyncManager.kt` using `Wearable.getDataClient()` and `Wearable.getMessageClient()`).
2. **Phone → Watch Schedule & Qibla Push**: A **Planned Capacitor Native Plugin** (`NimatWearBridgePlugin` in `android/app/`) observes `AppContext` preference/location/day changes and writes:
   - `/nimat/prayer-schedule` (`DataClient.putDataItem` with `DataMap`: `fajr`, `sunrise`, `dhuhr`, `asr`, `maghrib`, `isha`, `nextPrayerName`, `nextPrayerTime`, `cityName`, `dateKey`, `hijriDate`, `calculationMethod`, `asrMadhab`, `timestamp`).
   - `/nimat/qibla` (`qiblaBearing`, `lat`, `lon`, `cityName`, `timestamp`).
   - **Planned Extensions**: `/nimat/salah-status` (today's checked obligatory prayers) and `/nimat/adhkar-summary` (morning/evening completion flags).
3. **Watch → Phone Delta Push**: `WearDataSyncManager.sendTasbeehUpdate(phraseId, count)` writes urgent `DataItem`s to `/nimat/tasbeeh` (extending to target `WatchTasbeehDeltaPayload` with `delta`, `resetEpoch`, `dateKey`, `deviceId`) and future `/nimat/salah-checkin`.
4. **Cloud Escalation & Status Discovery**: The Android phone host normalizes Watch updates via the **Watch-to-Phone Normalization Adapter** (Section 2.2), updates `LocalAppState`, persists to Firestore if signed in, and queries Play Services `NodeClient` / `CapabilityClient` to surface the live Wear OS card inside **Hub → Linked Devices**.

#### Flow C — Apple Watch Local Bridge (iPhone ↔ Apple Watch)
1. **OS-Level Pairing**: Paired via Apple `WatchConnectivity` (`WCSession` in `ios/WatchApp/WatchSyncManager.swift`, matched to `WKCompanionAppBundleIdentifier = "com.ibdalabs.nimat"`).
2. **iPhone → Watch Context Transfer**: A **Planned Capacitor Native Plugin** (`NimatWatchBridgePlugin` in `ios/App/`) activates `WCSession.default` on iOS and pushes the canonical `WatchPrayerSyncPayload` via `updateApplicationContext(_:)` (guaranteed latest snapshot delivery on Watch wake) plus immediate `sendMessage(_:)` when `session.isReachable == true`.
3. **Watch Persistence & Outbound Updates**: `WatchSyncManager` caches the payload in `UserDefaults` (`"nimat_watch_cached_sync_payload_v1"`), renders offline even when the iPhone is out of Bluetooth range, and dispatches `sendTasbeehUpdate(phrase:count:)` (extending to `WatchTasbeehDeltaPayload` + `salah_checkin`) via `sendMessage` with `updateApplicationContext` fallback.
4. **Cloud Escalation & Status Discovery**: The iOS Capacitor bridge normalizes inbound payloads, updates `LocalAppState`, syncs to Firestore if signed in, and exposes `isPaired`, `isWatchAppInstalled`, and `isReachable` to **Hub → Linked Devices**.

#### Flow D — Standalone-by-Default TV & Optional Ephemeral QR / 6-Digit Pairing (Android TV / Apple tvOS)
1. **Standalone Offline Default (Zero Friction, Zero Gate)**: On launch, Android TV (`TvDashboardScreen.kt` + `PrayerTimeCalculator.kt`) and Apple tvOS (`TVDashboardView.swift` + `TVPrayerCalculator.swift`) immediately display the full-screen prayer timetable, Hijri date, and live countdown using local astronomical calculation across city presets. **No sign-in, pairing code, or internet connection is ever required or nagged.**
2. **Server-Side IAM Credential Boundary (Required for `/api/tv/*`)**: Because `server/entitlementGuard.ts` currently uses Zero-IAM Firestore REST forwarding the caller's Firebase `idToken` (and `package.json` includes no `firebase-admin` SDK), Express `/api/tv/*` routes accessing server-only collections (`allow read, write: if false;` on `/tv_pairings`, `/tv_pairing_codes`, `/tv_channels`) and reading `/shared_schedules` on behalf of TVs must acquire a Google Cloud IAM OAuth2 access token (`https://www.googleapis.com/auth/datastore`):
   - **Production (Firebase App Hosting / Cloud Run)**: Fetch short-lived ADC access tokens from the GCE/Cloud Run Metadata Server (`http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token`).
   - **Local / AI Studio Dev**: Sign JWT-to-OAuth2 token exchange using `GOOGLE_APPLICATION_CREDENTIALS` or a dedicated runtime service-account JSON secret (`RUNTIME`-only in `apphosting.yaml`).
3. **Optional Pairing Initiation (TV → Express Server)**: When a homeowner or Masjid administrator explicitly navigates to `Settings → Optional Sync → Pair with Nimat App` on the TV:
   - If the TV is offline, it displays a calm message (*"Internet needed only for initial pairing — offline schedule remains active"*) and continues operating locally.
   - If online, the TV calls **`POST /api/tv/pair/init`** (Planned Express route, dedicated per-IP limiter `5 req / 60s`). Using its IAM service credential, the server writes `/tv_pairings/{sessionId}` and an index doc `/tv_pairing_codes/{code}` (mapping `code -> { sessionId, env, expiresAt, expireAt }`, where `expireAt` is a Firestore `Timestamp` configured with a Firestore TTL policy for automatic cleanup):
     - `sessionId` (cryptographically random ID, `1..128` safe chars),
     - `code` (6-character uppercase unambiguous Crockford-style alphabet `23456789ABCDEFGHJKLMNPQRSTUVWXYZ` — excluding `0/O/1/I`),
     - `pollSecret` (256-bit random secret held **only in memory** on the initiating TV; server stores only `pollSecretHash = SHA-256(pollSecret)`),
     - `expiresAt` (`now + 300_000` ms, **300-second TTL**),
     - `env` (`ACTIVE_FIREBASE_SERVER_CONFIG.environment`: `'development' | 'production'`),
     - QR deep-link URI: `https://<origin>/?tab=hub&section=devices&pairCode=<CODE>&sessionId=<SESSION_ID>&env=<ENV>` (and native `com.ibdalabs.nimat://pair-tv?code=<CODE>&sessionId=<SESSION_ID>&env=<ENV>`, matching the `com.ibdalabs.nimat` scheme already registered in `android/app/src/main/AndroidManifest.xml` and `ios/App/App/Info.plist`, or an added `nimat://` scheme + HTTPS App Links).
4. **Authenticated Claim (Primary Device → Express Server)**:
   - On Web/PWA, Mobile, or Desktop, the verified user (`Authorization: Bearer <Firebase ID token>`, `email_verified == true`) opens **Hub → Linked Devices → Pair a TV / Masjid Display**, chooses **Household Display** or **Masjid Schedule Board**, enters the 6-character code (or scans via OS camera / Capacitor native scanner), and configures the **Shared Schedule Scope**: City/Location, Calculation Method, Asr Madhhab, Prayer Offsets, Hijri Offset (`-2..+2`), Theme/Auto-Night/Elder Comfort, and optional Masjid Iqamah offsets + Jumu'ah time + plain-text notice.
   - Primary device calls **`POST /api/tv/pair/claim`**. Server verifies the Firebase ID token via `verifyFirebaseIdToken()`, verifies `env === ACTIVE_FIREBASE_SERVER_CONFIG.environment` (preventing dev/prod cross-claim across `nimat-ai`), enforces **both**:
     1. **Per-`verifiedUser.uid` failed-claim rate limit**: max **5** failed claims per `uid` per 5 minutes (stopping brute-force guessing across codes when `sessionId` is not known on manual entry), and
     2. **Session-bound `failedAttempts` lockout**: when `sessionId` is supplied (via QR/deep-link), wrong-code attempts increment `/tv_pairings/{sessionId}.failedAttempts` and lock the session (`status = 'locked'`) at `failedAttempts >= 5`.
   - On valid lookup via `/tv_pairing_codes/{code}` (checking `!expired && status === 'pending' && env === activeEnv`), the server atomically creates/updates `/shared_schedules/{scheduleId}`, creates `/users/{uid}/devices/{tvDeviceId}`, and marks `/tv_pairings/{sessionId}` `'claimed'` with a transient `handoffChannelId` + short-lived encrypted/one-time handoff payload (cleared after ack).
5. **Token Minting, Idempotent Ack Window & Handshake (TV → Express Server)**:
   - TV polls **`POST /api/tv/pair/poll`** presenting `{ sessionId, pollSecret, ackChannelId? }`, protected by a **dedicated `(sessionId + ip)` rate limiter (`30 req / 60s`)** separate from `scholarRateLimiter` and `init`/`claim` limiters so 3–5s polling neither self-DoSes nor starves phones behind the same NAT.
   - Server verifies `SHA-256(pollSecret) === pollSecretHash`:
     - When `status === 'claimed'`, server mints `secret` (256-bit random), constructs framed **`tvChannelToken = "${channelId}.${secret}"`**, stores **only** `tokenHash = SHA-256(secret)` in server-only `/tv_channels/{channelId}` (`revoked: false`), sets `consumedGraceUntil = now + 30_000` (a **30-second idempotent ack window**), and returns `{ status: 'paired', channelId, tvChannelToken, schedule: PublicSharedDisplaySchedule }`.
     - If the HTTP response drops on Wi-Fi, retries within the 30s grace window before `ackChannelId` is sent receive the same response idempotently; once the TV persists `tvChannelToken` in platform secure storage (Android EncryptedSharedPreferences / tvOS Keychain) and sends `{ sessionId, pollSecret, ackChannelId }` (or the 30s window expires), the server marks `/tv_pairings/{sessionId}` `'consumed'` and scrubs transient handoff data.
   - TV caches the **30-day calculated + paired schedule** locally (`@AppStorage` / DataStore) so subsequent power cycles and Wi-Fi outages remain 100% offline-capable.
6. **Steady-State Sync & Hard Server-Side Revocation**:
   - Paired TVs refresh periodically (e.g., every 6 hours or manual refresh) via **`GET /api/tv/schedule`** with `Authorization: Bearer <channelId>.<secret>`.
   - Server splits `<channelId>.<secret>`, fetches `/tv_channels/{channelId}` in O(1) via IAM service credentials, verifies `!channel.revoked`, `channel.env === activeEnv`, and constant-time `crypto.timingSafeEqual(SHA-256(secret), channel.tokenHash)`, updates `lastPolledAt`, and serves `PublicSharedDisplaySchedule` (**stripping `ownerUid`**).
   - When the user taps **Unpair / Revoke Display** in **Hub → Linked Devices**, the primary client calls **`POST /api/tv/channel/revoke`** (authenticated via `verifyFirebaseIdToken` + `emailVerified == true`). The server verifies `channel.ownerUid === verifiedUser.uid`, sets `/tv_channels/{channelId}.revoked = true`, increments `/shared_schedules/{scheduleId}.channelRevokedVersion`, and deletes `/users/{uid}/devices/{tvDeviceId}`. The TV's next `GET /api/tv/schedule` receives `401 TV_CHANNEL_REVOKED`, prompting the TV to purge its paired schedule and cleanly revert to its standalone offline preset without retaining household/Masjid board data.

---

### 2.2 Concrete TypeScript & JSON Payload Contracts (**Target Architecture / Planned Contracts**)

All proposed interfaces below are typed strictly with zero `any` and align with `src/types/app.ts` and `src/data/content/islamicKnowledge.json`:

```typescript
// Target Architecture / Planned Contracts (extends src/types/app.ts)

export type PlatformTier =
  | 'web_pwa'
  | 'android'
  | 'ios'
  | 'desktop_win'
  | 'desktop_mac'
  | 'desktop_linux'
  | 'wear_os'
  | 'apple_watch'
  | 'android_tv'
  | 'apple_tv';

export type SyncTransport =
  | 'cloud_firestore'
  | 'wear_data_layer'
  | 'watch_connectivity'
  | 'tv_paired_channel';

export type SyncConnectionState =
  | 'connected_live'
  | 'synced_cached'
  | 'syncing'
  | 'standalone_offline'
  | 'pairing_pending'
  | 'stale_offline'
  | 'degraded_firestore'
  | 'auth_required'
  | 'revoked';

export type SyncCategoryKey =
  | 'prayerSchedule'
  | 'tasbeehAndAdhkar'
  | 'salahAndFastingLogs'
  | 'quranPosition'
  | 'hifzAndBookmarks'
  | 'preferencesAndTheme'
  | 'tvScheduleBoard';

export type DeviceCapability =
  | 'prayer_times'
  | 'qibla_compass'
  | 'tasbeeh_haptics'
  | 'quran_reader'
  | 'hifz_deck'
  | 'ai_scholar'
  | 'ai_recitation'
  | 'push_alerts'
  | 'tray_hotkey'
  | 'ten_foot_display'
  | 'offline_cache';

export interface LinkedDeviceRecord {
  id: string; // /^[a-zA-Z0-9_-]{8,64}$/
  ownerId: string;
  deviceName: string; // <= 60 chars
  platformTier: PlatformTier;
  appVersion: string; // <= 32 chars
  syncTransport: SyncTransport;
  pairingMode: 'account' | 'tethered' | 'household_tv' | 'masjid_tv';
  connectionState: SyncConnectionState;
  capabilities: DeviceCapability[]; // <= 12 items
  syncCategories: Record<SyncCategoryKey, boolean>; // <= 8 keys
  hostDeviceId?: string; // Required for 'tethered' watches; points to phone deviceId
  scheduleId?: string; // Required for 'household_tv' | 'masjid_tv'
  channelId?: string; // Server-issued channel ID for paired TVs
  revoked: boolean;
  lastSyncedAt: number; // UTC epoch ms
  createdAt: number; // Hydrated from Firestore Timestamp via .toMillis() on client
  updatedAt: number; // Hydrated from Firestore Timestamp via .toMillis() on client (written as serverTimestamp())
}
```

#### Unified Watch Prayer & Qibla Payload (`WatchPrayerSyncPayload`)

Extends existing `WearDataSyncManager.kt` keys (`cityName`, `nextPrayerName`, `nextPrayerTime`, `fajr`..`isha`, `qiblaBearing`, `timestamp`) and `WatchSyncManager.swift` keys (`cityLabel`, `prayers[]`, `nextPrayerName`, `qiblaBearing`, `updatedAt`) into one backwards-compatible canonical snapshot. The planned `NimatWearBridgePlugin` (Android) and `NimatWatchBridgePlugin` (iOS) emit dual-alias keys (`cityName` + `cityLabel`, `updatedAtMs` + `timestamp` on Wear OS / `updatedAt` epoch seconds on watchOS) so both v1 and v2 Watch receivers hydrate seamlessly:

```typescript
export interface WatchPrayerSlot {
  id: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  name: string;
  arabicName: string;
  time: string; // "HH:mm" in city timezone
  isNext: boolean;
}

export interface WatchPrayerSyncPayload {
  schemaVersion: 2;
  dateKey: string; // YYYY-MM-DD anchored to city timezone
  cityName: string; // Mapped to both Wear cityName and watchOS cityLabel
  hijriDate: string; // e.g., "14 Sha'ban 1448 AH"
  calculationMethod: string; // PrayerMethodKey
  asrMadhab: 'shafi' | 'hanafi';
  sunrise: string; // "HH:mm"
  prayers: WatchPrayerSlot[]; // Also flattened as fajr..isha for Wear DataMap compat
  nextPrayerName: string;
  nextPrayerTime: string;
  qiblaBearing: number; // [0, 360)
  latitude: number;
  longitude: number;
  salahCompletedToday?: Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', boolean>;
  updatedAtMs: number; // UTC epoch ms
}
```

#### Watch Tasbeeh Sync (`WatchTasbeehDeltaPayload`) & Watch-to-Phone Normalization Adapter

Existing v1 Watch implementations emit single-slot overwrites (`DataClient.putDataItem` on fixed path `/nimat/tasbeeh` in `WearDataSyncManager.kt`, and `WCSession.updateApplicationContext` in `WatchSyncManager.swift`) with slightly different shapes:
- **Wear OS (`WearHomeScreen.kt` + `WearDataSyncManager.kt`)**: Sends `phraseId` (`"subhanallah"`, `"alhamdulillah"`, `"allahu_akbar"`), `count` (`1..33`, then wraps to `0` at `nextCount >= 33` or sends `0` on `onReset`; note `onCyclePhrase` currently resets `count = 0` locally without emitting a message), and `timestamp` in **epoch milliseconds**.
- **Apple Watch (`WatchContentView.swift` + `WatchSyncManager.swift`)**: Sends `type: "tasbeeh_update"`, `phrase` (`"SubhanAllah"`, `"Alhamdulillah"`, `"Allahu Akbar"`), `count` (`0` on `onChange(selectedPhrase)` or `reset()`, monotonic up on tap), and `updatedAt` (`Date().timeIntervalSince1970`) in **epoch seconds**.

Because `DataClient.putDataItem` (same URI path) and `WCSession.updateApplicationContext` are **single-slot overwrite-in-place** stores, switching phrases or resetting while offline on v1 Watches overwrites prior unread slot data. Therefore, **v2 Watch builds** upgrade to **lossless per-`(dateKey, phraseId)` monotonic daily counter snapshots** (`dailyPhraseCounts: Record<CanonicalDhikrPresetId, number>`, plus `WCSession.transferUserInfo` on watchOS and unique-path `/nimat/tasbeeh/<dateKey>/<txId>` or acked `MessageClient` outbox on Wear OS when sending event deltas), and `WearHomeScreen.kt` `onCyclePhrase` is updated to emit `sendTasbeehUpdate(nextPhrase.id, 0)`.

On the phone bridge (`NimatWearBridgePlugin` / `NimatWatchBridgePlugin`), the **Watch-to-Phone Normalization Adapter** persists `WatchAdapterCursor` per `deviceId` in `localStorage` (`nimat_watch_cursor_v1_<deviceId>`) and native preferences so phone restarts never double-count persistent `DataItem` / `receivedApplicationContext` snapshots:

```typescript
export type CanonicalDhikrPresetId =
  | 'subhanallah'
  | 'alhamdulillah'
  | 'allahuakbar'
  | 'astaghfirullah'
  | 'salawat'
  | 'subhanallah_wabihamdihi'
  | 'tahlil';

export interface WatchTasbeehDeltaPayload {
  type: 'tasbeeh_update' | 'tasbeeh_daily_snapshot';
  deviceId: string;
  dateKey: string; // YYYY-MM-DD via getCityDateKey(now, resolveLocationTimeZone(prefs.location))
  phraseId: CanonicalDhikrPresetId;
  count: number; // Current watch session counter (>= 0)
  delta: number; // Monotonic increment since last emission (>= 0)
  resetEpoch: number; // Increments on explicit reset or 33-count round wrap
  /** Lossless v2 snapshot: monotonic daily total per canonical phrase for `dateKey` */
  dailyPhraseCounts?: Partial<Record<CanonicalDhikrPresetId, number>>;
  updatedAtMs: number; // UTC epoch ms
}

export interface WatchAdapterCursor {
  deviceId: string; // Persisted under `nimat_watch_cursor_v1_<deviceId>`
  lastSeenCount: number;
  lastPhraseId: CanonicalDhikrPresetId | null;
  lastResetEpoch: number;
  lastUpdatedAtMs: number;
}

const WATCH_PHRASE_ALIASES: Readonly<Record<string, CanonicalDhikrPresetId>> = {
  subhanallah: 'subhanallah',
  'subhan_allah': 'subhanallah',
  alhamdulillah: 'alhamdulillah',
  'allahu_akbar': 'allahuakbar',
  'allahu akbar': 'allahuakbar',
  allahuakbar: 'allahuakbar',
  astaghfirullah: 'astaghfirullah',
  salawat: 'salawat',
  'subhanallah_wabihamdihi': 'subhanallah_wabihamdihi',
  tahlil: 'tahlil',
};

export function normalizeWatchPhraseId(raw: string): CanonicalDhikrPresetId | null {
  const key = raw.trim().toLowerCase();
  return WATCH_PHRASE_ALIASES[key] ?? null;
}

export function normalizeWatchTimestampMs(rawTimestamp: number): number {
  if (!Number.isFinite(rawTimestamp) || rawTimestamp <= 0) return Date.now();
  // Values < 1e11 represent epoch seconds (e.g., watchOS Date().timeIntervalSince1970)
  return rawTimestamp < 100_000_000_000 ? Math.round(rawTimestamp * 1000) : Math.round(rawTimestamp);
}

/**
 * Reconciles both v1 count-only messages (Wear OS wrap at 33 / watchOS reset-on-switch)
 * and v2 delta+resetEpoch payloads into a safe monotonic delta >= 0.
 */
export function adaptWatchTasbeehMessage(
  raw: {
    deviceId: string;
    phraseRaw: string;
    count: number;
    delta?: number;
    resetEpoch?: number;
    dailyPhraseCounts?: Readonly<Record<string, number>>;
    timestampRaw: number;
    dateKey: string;
  },
  cursor: WatchAdapterCursor | undefined,
): { payload: WatchTasbeehDeltaPayload | null; nextCursor: WatchAdapterCursor | undefined } {
  const phraseId = normalizeWatchPhraseId(raw.phraseRaw);
  const count = Math.max(0, Math.round(raw.count));
  const updatedAtMs = normalizeWatchTimestampMs(raw.timestampRaw);
  if (!phraseId) return { payload: null, nextCursor: cursor };

  // Deduplicate replayed ApplicationContext deliveries with identical timestamp & count
  if (
    cursor &&
    cursor.lastPhraseId === phraseId &&
    cursor.lastSeenCount === count &&
    cursor.lastUpdatedAtMs >= updatedAtMs
  ) {
    return { payload: null, nextCursor: cursor };
  }

  // Native v2 lossless daily-snapshot payload (overwrite-safe across offline phrase switches)
  if (raw.dailyPhraseCounts && typeof raw.dailyPhraseCounts === 'object') {
    const cleanSnapshot: Partial<Record<CanonicalDhikrPresetId, number>> = {};
    for (const [k, v] of Object.entries(raw.dailyPhraseCounts)) {
      const canonical = normalizeWatchPhraseId(k);
      const num = Number(v);
      if (canonical && Number.isFinite(num) && num >= 0) {
        cleanSnapshot[canonical] = Math.min(1_000_000, Math.round(num));
      }
    }
    const resetEpoch = Math.max(0, Math.round(raw.resetEpoch ?? cursor?.lastResetEpoch ?? 0));
    return {
      payload: {
        type: 'tasbeeh_daily_snapshot',
        deviceId: raw.deviceId,
        dateKey: raw.dateKey,
        phraseId,
        count,
        delta: Math.max(0, Math.round(raw.delta ?? 0)),
        resetEpoch,
        dailyPhraseCounts: cleanSnapshot,
        updatedAtMs,
      },
      nextCursor: {
        deviceId: raw.deviceId,
        lastSeenCount: count,
        lastPhraseId: phraseId,
        lastResetEpoch: resetEpoch,
        lastUpdatedAtMs: updatedAtMs,
      },
    };
  }

  // Native v2 queued delta payload carries explicit delta & resetEpoch
  if (typeof raw.delta === 'number' && Number.isFinite(raw.delta) && raw.delta >= 0) {
    const resetEpoch = Math.max(0, Math.round(raw.resetEpoch ?? cursor?.lastResetEpoch ?? 0));
    const delta = Math.round(raw.delta);
    return {
      payload: {
        type: 'tasbeeh_update',
        deviceId: raw.deviceId,
        dateKey: raw.dateKey,
        phraseId,
        count,
        delta,
        resetEpoch,
        updatedAtMs,
      },
      nextCursor: {
        deviceId: raw.deviceId,
        lastSeenCount: count,
        lastPhraseId: phraseId,
        lastResetEpoch: resetEpoch,
        lastUpdatedAtMs: updatedAtMs,
      },
    };
  }

  // Legacy v1 count-only reconciliation (pre-upgrade limitation: if an offline reset is
  // overwritten by taps reaching the exact same count on the same phrase before sync, the
  // single-slot transport hides the intermediate reset; resolved by v2 dailyPhraseCounts)
  const prevEpoch = cursor?.lastResetEpoch ?? 0;
  let computedDelta = 0;
  let nextEpoch = prevEpoch;

  if (count === 0) {
    // Explicit reset() or watchOS onChange(selectedPhrase) clearing counter
    computedDelta = 0;
    nextEpoch = prevEpoch + 1;
  } else if (!cursor || cursor.lastPhraseId !== phraseId || count < cursor.lastSeenCount) {
    // New phrase started, first tap, or post-wrap/post-reset tap
    computedDelta = count;
    if (cursor && count < cursor.lastSeenCount) {
      nextEpoch = prevEpoch + 1;
    }
  } else {
    computedDelta = count - cursor.lastSeenCount;
  }

  return {
    payload: {
      type: 'tasbeeh_update',
      deviceId: raw.deviceId,
      dateKey: raw.dateKey,
      phraseId,
      count,
      delta: computedDelta,
      resetEpoch: nextEpoch,
      updatedAtMs,
    },
    nextCursor: {
      deviceId: raw.deviceId,
      lastSeenCount: count,
      lastPhraseId: phraseId,
      lastResetEpoch: nextEpoch,
      lastUpdatedAtMs: updatedAtMs,
    },
  };
}
```

#### TV Pairing, Channel & Shared Display Schemas (**Target Architecture / Planned Contracts**)

```typescript
export interface TvPairingSession {
  sessionId: string; // Server doc ID in /tv_pairings/{sessionId}
  code: string; // 6-char unambiguous uppercase code
  pollSecretHash: string; // SHA-256 hex of TV's in-memory pollSecret
  tvDeviceId: string; // TV-generated local device ID
  tvPlatform: 'android_tv' | 'apple_tv';
  env: 'development' | 'production'; // Bound to ACTIVE_FIREBASE_SERVER_CONFIG.environment
  failedAttempts: number; // 0..5; locked when >= 5 (on session-scoped QR/deep-link claims)
  status: 'pending' | 'claimed' | 'consumed' | 'locked' | 'expired';
  claimedByUid?: string;
  displayMode?: 'household' | 'masjid';
  scheduleId?: string;
  handoffChannelId?: string; // Transient until TV sends ackChannelId or 30s ack window ends
  consumedGraceUntil?: number; // UTC epoch ms (30s idempotent retry window)
  expiresAt: number; // UTC epoch ms (createdAt + 300_000)
  expireAt: unknown; // Firestore Timestamp for native Firestore TTL garbage collection
  createdAt: number;
}

export interface TvPairingCodeIndex {
  code: string; // Server doc ID in /tv_pairing_codes/{code}
  sessionId: string;
  env: 'development' | 'production';
  expiresAt: number;
  expireAt: unknown; // Firestore Timestamp for native Firestore TTL cleanup
}

export interface TvChannelRecord {
  channelId: string; // Server doc ID in /tv_channels/{channelId}
  ownerUid: string;
  scheduleId: string;
  tvDeviceId: string;
  tvPlatform: 'android_tv' | 'apple_tv';
  env: 'development' | 'production';
  tokenHash: string; // SHA-256 hex of secret in "<channelId>.<secret>" (never stored raw)
  revoked: boolean;
  createdAt: number;
  lastPolledAt: number;
}

export interface SharedDisplaySchedule {
  id: string; // /shared_schedules/{scheduleId}
  ownerUid: string;
  displayMode: 'household' | 'masjid';
  displayTitle: string; // <= 80 chars, e.g. "Home Sanctuary" or "Masjid Al-Noor"
  location: {
    name: string;
    country: string;
    latitude: number;
    longitude: number;
    timeZone?: string;
    recommendedMethod: string;
  };
  prayerMethod: string; // PrayerMethodKey
  asrMadhab: 'shafi' | 'hanafi';
  prayerOffsets: {
    fajr: number;
    dhuhr: number;
    asr: number;
    maghrib: number;
    isha: number;
  };
  hijriOffsetDays: number; // -2..+2
  iqamahOffsetsMinutes?: {
    fajr: number;
    dhuhr: number;
    asr: number;
    maghrib: number;
    isha: number;
  };
  jumuahTime?: string; // e.g. "13:15"
  masjidNotice?: string; // <= 240 chars plain text (never HTML)
  themeMode: 'dark' | 'oled' | 'mushaf' | 'elder';
  autoNightMode: boolean;
  elderComfort: boolean;
  channelRevokedVersion: number;
  updatedAt: number;
}

/** Stripped schedule payload returned to TVs via /api/tv/pair/poll and GET /api/tv/schedule */
export type PublicSharedDisplaySchedule = Omit<SharedDisplaySchedule, 'ownerUid'>;
```

#### Planned Express REST Endpoints (`/api/tv/*` in `server.ts`)

| Route | Auth, IAM & Rate Limit | Request / Response Contract |
| --- | --- | --- |
| `POST /api/tv/pair/init` | Public (TV pre-login); dedicated per-IP sliding-window limiter (`5 req / 60s`); server uses IAM OAuth2 service credentials for Firestore REST | Req: `{ tvDeviceId, tvPlatform, appVersion }` → Writes `/tv_pairings/{sessionId}` + `/tv_pairing_codes/{code}` (with `expireAt` TTL), Res `201`: `{ sessionId, code, pollSecret, qrUri, expiresAt, env }` |
| `POST /api/tv/pair/claim` | `Authorization: Bearer <Firebase ID token>` (`email_verified == true` via `verifyFirebaseIdToken`); per-IP limiter (`10 req / 60s`) + **per-`uid` failed-claim limiter (`5 failed / 300s`)** + session `failedAttempts` lockout at 5 when `sessionId` supplied | Req: `{ code, sessionId?, env, displayMode, displayTitle, scheduleConfig }` → Resolves `code` via `/tv_pairing_codes/{code}`, verifies `env` match, creates/updates `/shared_schedules/{scheduleId}` + `/users/{uid}/devices/{tvDeviceId}` (via IAM service credentials), marks `/tv_pairings/{sessionId}` `'claimed'`, Res `200`: `{ scheduleId, tvDeviceId, tvPlatform, displayMode }` |
| `POST /api/tv/pair/poll` | `{ sessionId, pollSecret, ackChannelId? }` verified against `pollSecretHash`; **dedicated `(sessionId + ip)` rate limiter (`30 req / 60s`)** | Returns `{ status: 'pending' }` until claimed; when `'claimed'`, mints `<channelId>.<secret>`, writes `tokenHash` to `/tv_channels/{channelId}`, opens a **30s idempotent ack window** (`consumedGraceUntil`), and returns `{ status: 'paired', channelId, tvChannelToken, schedule: PublicSharedDisplaySchedule }`; marks `'consumed'` on `ackChannelId` or window expiry |
| `GET /api/tv/schedule` | `Authorization: Bearer <channelId>.<secret>`; server splits `channelId`, fetches `/tv_channels/{channelId}` in O(1) via IAM service credentials, checks `!revoked && env match` + constant-time `SHA-256(secret) === tokenHash` | Returns `{ schedule: PublicSharedDisplaySchedule, serverTimeMs }` (`ownerUid` stripped) or `401 TV_CHANNEL_REVOKED` if revoked |
| `POST /api/tv/channel/revoke` | `Authorization: Bearer <Firebase ID token>` (`email_verified == true`); verifies `channel.ownerUid === verifiedUser.uid` via IAM service credentials | Req: `{ channelId, tvDeviceId? }` → Sets `/tv_channels/{channelId}.revoked = true`, increments `/shared_schedules/{scheduleId}.channelRevokedVersion`, deletes `/users/{uid}/devices/{tvDeviceId}`, Res `200`: `{ revoked: true }` |

---

### 2.3 Planned `firestore.rules`, `firebase-blueprint.json` & `syncRepository.ts` Extensions (**Target Architecture Reference**)

> **Plan-Only Reminder**: None of the rules or blueprint entries below exist in `firestore.rules` or `firebase-blueprint.json` today. They are specified here as the exact implementation blueprint for Phase 1–3 engineering tickets (and must pass `npx eslint firestore.rules` and `firestore.rules.test.ts` when implemented).

| Collection / Field Path | Proposed `firestore.rules` Constraints | Proposed `firebase-blueprint.json` & `syncRepository.ts` Updates |
| --- | --- | --- |
| `/users/{userId}/devices/{deviceId}` (**New Subcollection**) | `allow get: if isValidId(userId) && isValidId(deviceId) && isOwner(userId);`<br>`allow list: if isOwner(userId);`<br>`allow create: if isVerifiedOwner(userId) && isValidId(deviceId) && userProfileExistsForCreate(userId) && incoming().createdAt == request.time && incoming().updatedAt == request.time` (plus `ownerId == userId`, `hasAll`/`hasOnly`, `deviceName.size() <= 60`, `appVersion.size() <= 32`, `capabilities.size() <= 12`, `syncCategories.keys().size() <= 8`).<br>`allow update: if isVerifiedOwner(userId) && isValidId(deviceId) && incoming().createdAt == existing().createdAt && incoming().updatedAt == request.time` + field bounds.<br>`allow delete: if isVerifiedOwner(userId);` | Add `UserDevice` entity to `firebase-blueprint.json` (`createdAt`/`updatedAt` as Firestore `Timestamp`, mapped via `.toMillis()` on client); add `upsertLinkedDeviceCloud()`, `listLinkedDevicesCloud()`, `deleteLinkedDeviceCloud()` in `syncRepository.ts`. |
| `/tv_pairings/{sessionId}`, `/tv_pairing_codes/{code}` & `/tv_channels/{channelId}` (**New Server-Only Collections**) | `allow read, write: if false;` — Strictly inaccessible to direct Firestore client SDK calls; manipulated exclusively by Express `/api/tv/*` using IAM OAuth2 service credentials (Cloud Run Metadata ADC in prod / `GOOGLE_APPLICATION_CREDENTIALS` in dev), preventing unauthenticated enumeration or brute-forcing. | Document in `firebase-blueprint.json` as server-managed collections (`read/write: server-only`, with Firestore TTL `expireAt` on `/tv_pairings` and `/tv_pairing_codes`). |
| `/shared_schedules/{scheduleId}` (**New Scoped Schedule Collection**) | `allow list: if false;` (zero global enumeration).<br>`allow get: if isAuthenticated() && isValidId(scheduleId) && (resource == null || isVerifiedOwner(existing().ownerUid));` (TVs read via Express `GET /api/tv/schedule` using `<channelId>.<secret>` + server IAM credentials, never direct Firestore reads).<br>`allow create, update: if isValidId(scheduleId) && isVerifiedOwner(incoming().ownerUid)` with `displayTitle <= 80`, `masjidNotice <= 240`, `iqamahOffsetsMinutes.keys().size() <= 5`, `hijriOffsetDays >= -2 && <= 2`.<br>`allow delete: if isVerifiedOwner(existing().ownerUid);` | Add `SharedDisplaySchedule` entity to `firebase-blueprint.json` + Express `PublicSharedDisplaySchedule` serializer (omitting `ownerUid` on TV responses). |
| `/users/{userId}/pushTokens/{tokenId}` (**Existing Extension**) | Expand line 548 of `firestore.rules` from `data.platform in ['web', 'pwa']` to `data.platform in ['web', 'pwa', 'android', 'ios', 'desktop']`. | Update `isValidPushToken` in `firestore.rules` + `messagingService.ts` native Capacitor / Tauri token registration. |
| `/users/{userId}/hifzCards/{cardId}` (**Existing Extension**) | Extend `isValidHifzCard` `hasOnly` (`firestore.rules` lines 358–374) and `update` `affectedKeys().hasOnly(...)` (lines 884–897) to permit optional `lastReviewedAt` (`number >= 0`, matching `sm2.ts` line 69). | Add optional `lastReviewedAt` to `firebase-blueprint.json` `HifzCard`, `buildHifzUpdateFields()` (`syncRepository.ts:1014–1028`), and `mapHifzDoc()` (`1311–1333`). |
| `/users/{userId}/dhikrStats/{dateKey}` (**Existing Extension**) | Extend `isValidDhikrStat` `hasOnly` whitelist (`firestore.rules` lines 457–464) and `update` `affectedKeys().hasOnly(...)` (lines 958–963) to optionally permit `countsByDeviceAndPreset` (map `<= 8` devices, each inner map `<= 30` presets) and `resetEpochs` (map `<= 8`). Keep `totalCount >= 0 && totalCount <= 1000000`. | Extend `DailyDhikrStat` in `src/types/app.ts` and `buildDhikrDocPayload()`, `mapDhikrDoc()`, `pruneDhikrByDate()` in `syncRepository.ts` (with `> 8` device bucket folding into `'legacy'`). |
| `/users/{userId}` (`preferences` & `progress`) (**Existing Extension**) | Keep existing `prefs.keys().size() <= 60` and `prog.keys().size() <= 40` (`firestore.rules` lines 78, 89). Permit optional sync metadata keys inside `preferences` (`preferencesUpdatedAt` timestamp map `<= 12`) and `progress` (`readingPositionUpdatedAt` number, `deletedBookmarkIds` bounded list `<= 50`, `qadaUpdatedAt` map `<= 6`, and per-day `fieldUpdatedAt` map `<= 6` inside `dailySalahLogs` `<= 14`). | Extend `buildCleanProfileData()`, `sanitizeDailySalahLogs()`, `sanitizeQadaCounts()`, and `loadAndMergeCloudState()` in `syncRepository.ts`. |
| `/users/{userId}/bookmarks/{bookmarkId}` (**Existing Immutability Preserved**) | Retain `allow update: if false;` (`firestore.rules` line 855) and `allow delete: if isValidId(userId) && isValidId(bookmarkId) && isVerifiedOwner(userId);`. | Reconcile offline deletions using `progress.deletedBookmarkIds` tombstones (`<= 50` IDs) paired with `deleteBookmarkCloud()`. |

---

### 2.4 Deterministic Offline Conflict-Resolution Rules

When two or more primary hubs or tethered watches accumulate offline changes and later sync, `loadAndMergeCloudState()` applies deterministic, zero-loss rules per domain slice:

1. **Timezone-Consistent `dateKey` Anchoring**:
   - All daily records (`dhikrStats/{dateKey}`, `dailySalahLogs[dateKey]`, Watch `dateKey`, `fastingLog[dateKey]`) must resolve via `getCityDateKey(now, resolveLocationTimeZone(prefs.location))` (`src/services/prayerService.ts`) rather than raw UTC or shifting device-local clocks, preventing split-day counters during air travel. Align `getTodayDateKey()` in `src/services/syncRepository.ts` (`line 449` and `loadAndMergeCloudState` `line 2025`) with the active city timezone.
2. **Tasbeeh & Daily Adhkar (`dhikrStats/{dateKey}`) — Per-Device Pn/G-Counter + Multi-Day Dirty Write-Back**:
   - Upgrade from flat `Math.max(cloud.totalCount, local.totalCount)` to **per-device monotonic counters**: `countsByDeviceAndPreset[deviceId][phraseId]`.
   - Merge rule across devices: for each `deviceId` and `phraseId`, `merged[d][p] = Math.max(local[d][p] ?? 0, cloud[d][p] ?? 0)` (or for v2 `dailyPhraseCounts` watch snapshots, `max(local[watchId][p], snapshot[p])`). Aggregate `countsByPreset[p] = sum_over_d(merged[d][p])` and `totalCount = min(1_000_000, sum_over_p(countsByPreset[p]))`.
   - **8-Device Bucket Folding Rule**: When `Object.keys(countsByDeviceAndPreset)` reaches the `<= 8` `firestore.rules` limit (e.g., if cleared `localStorage` creates a new `nimat_device_id_v1`), fold the oldest inactive device bucket(s) into the `'legacy'` key by summing per-preset counts before serializing so writes never fail rules validation.
   - **Multi-Day Offline Write-Back**: Update `loadAndMergeCloudState()` (`syncRepository.ts:2025`) to queue `set(..., { merge: true })` into `batchOps` for **all dirty `dhikrByDate` keys** in the sync window (not only `todayKey`) so prior-day offline Watch/Phone Dhikr is uploaded upon reconnect.
   - Legacy single-device docs lacking `countsByDeviceAndPreset` fall back seamlessly to the existing `Math.max` rule (`syncRepository.ts` line 1906) under `'legacy'`. `completedAdhkarIds` uses deterministic set-union capped at `100` items.
3. **Daily Salah Logs (`dailySalahLogs[dateKey]`) — OR-Merge + Interactive Uncheck LWW**:
   - Preserves existing OR-merge for obligatory prayers (`Boolean(a?.prayers?.[pk] || b?.prayers?.[pk])` in `syncRepository.ts` line 1746) and `Math.max(a.sunnahCount, b.sunnahCount)` when offline check-ins arrive from Watch + Phone simultaneously.
   - **Planned Enhancement**: If a user explicitly unchecks a prayer interactively on a primary device, attach `fieldUpdatedAt[pk] = Date.now()` so an intentional correction is not overwritten by an older cached `true` from another device; newer `fieldUpdatedAt[pk]` wins.
4. **Hifz SM-2 Cards (`hifzCards/{cardId}`) — `(lastReviewedAt, repetitions)` Dominance & Winning Local Write-Back**:
   - Preserves existing `cloudReps >= localCard.repetitions` check (`syncRepository.ts` line 1876), refined to lexicographic comparison on `(lastReviewedAt ?? 0, repetitions)` (backed by persisting `lastReviewedAt` in `firestore.rules` and `buildHifzUpdateFields()`/`mapHifzDoc()`).
   - **Winning Local Write-Back**: Update `loadAndMergeCloudState()` (`syncRepository.ts:1972`) so when a local card beats an existing cloud card (`cloudHifzIds.has(c.id)` and local `(lastReviewedAt, repetitions)` is greater), it is **not skipped**—it queues `batch.update(...)` into `batchOps`.
5. **Bookmarks & Reflection Notes**:
   - **Bookmarks**: Set-union by `toSafeFirestoreId(id)` filtered against `deletedBookmarkIds` tombstones (bounded `<= 50`), issuing `deleteBookmarkCloud()` for any tombstoned IDs discovered in cloud snapshots while keeping `bookmarks/{bookmarkId}` immutable (`allow update: if false`).
   - **Reflection Notes**: Last-Write-Wins (LWW) by `note.updatedAt` timestamp (currently `notesSnap` overwrites blindly in `syncRepository.ts` line 1890 and skips `cloudNoteIds.has(n.id)` at line 1999; upgrading to `cloudNote.updatedAt >= localNote.updatedAt` and queueing `batch.update(...)` when `localNote.updatedAt > cloudNote.updatedAt` prevents losing newer offline edits).
6. **Quran Reading Position & User Preferences**:
   - `lastSurahNumber` / `lastAyahNumber` use explicit `readingPositionUpdatedAt` LWW (with a non-destructive "Resume where you read on `<DeviceName>`" toast/banner if the remote device is ahead on a different Surah).
   - `UserPreferences` fields use per-group `preferencesUpdatedAt` LWW while enforcing the `DATA_SYNC_AND_OFFLINE.md` invariant: **`autoNightMode` and `elderComfort` are never silently reset to `false`** when merging older cloud profiles (`Boolean(cloud ?? local)` unless explicitly toggled with a newer timestamp).
7. **Custom Islamic Events, Fasting & Qada**:
   - `customIslamicEvents`: Retain `mergeCustomIslamicEvents(cloud, local)` (`src/utils/islamicEventSanitizers.ts`, cloud wins on duplicate ID, offline-only local items preserved, capped at `50`).
   - `fastingLog`: Union across distinct `YYYY-MM-DD` keys; timestamped LWW on conflicting date keys (capped at `60` entries).
   - `qadaCounts`: Upgrade from cloud-overwrites-all (`syncRepository.ts` lines 1777–1784) to per-key `qadaUpdatedAt[key]` LWW so completing a makeup prayer (`fajr`..`isha`) on mobile isn't clobbered by stale desktop state on another key. **Known LWW Trade-Off**: Concurrent offline decrements to the *same* `qadaCounts[key]` on two devices before sync keep only the newer timestamped total; if strict multi-device concurrent decrement commutativity is required in Phase 3+, introduce a bounded per-device monotonic completion delta map (`qadaCompletedByDevice`) mirroring the Dhikr Pn-Counter pattern.

---

### 2.5 Security & Isolation Boundaries

- **Single-Owner Personal Data Boundary**: All personal documents live under `/users/{userId}` (`isVerifiedOwner(userId)`). Neither Watches nor TVs ever store or read another user's data.
- **Zero Personal Data on Shared TVs**: Paired TVs **never** receive Google OAuth tokens, Firebase Auth sessions, email addresses, bookmarks, notes, Hifz cards, Salah/Fasting/Qada logs, or Zakat numbers. They hold only an opaque, revocable `tvChannelToken` scoped to a single `SharedDisplaySchedule`.
- **Brute-Force & Replay Defenses**:
  - 6-character pairing codes expire in **300 seconds**, carry a Firestore `expireAt` TTL field, are **single-use** (with a 30s idempotent ack window for Wi-Fi drops), are **rate-limited per IP** (`init`/`claim`) and per **`(sessionId + ip)`** (`poll`), enforce **max 5 failed claims per `uid` per 5 minutes**, and **lock at `failedAttempts >= 5`** on session-bound QR/deep-link claims.
  - `pollSecret` stays in memory on the TV (server stores only `pollSecretHash`) so an attacker who guesses a `sessionId` cannot hijack the `tvChannelToken`.
  - `tvChannelToken` is framed as `<channelId>.<secret>`, stored exclusively as a SHA-256 `tokenHash` of `secret` in server-only `/tv_channels/{channelId}`, validated on every `GET /api/tv/schedule` call using server-side IAM credentials, and hard-revoked via `POST /api/tv/channel/revoke` (with `ownerUid` stripped from all TV schedule responses).
- **Server-Side AI & Entitlement Integrity**: `GEMINI_API_KEY` stays strictly in `server.ts`, `entitlementGuard.ts` validates RS256 ID tokens and `voice_coach` / Plus Core quotas, and Watches/TVs never invoke `/api/ai/*` directly.
- **Web Hygiene**: Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `window.alert`/`confirm`/`open`; `MasjidNotice` plain text is stripped and rendered strictly as React text nodes; all download URLs are validated with `isValidHttpsUrl`.

---

## 3. Linked Devices Management UI Specification (R3)

### 3.1 Placement in the Five-Pillar Navigation Shell

Per [ADR-0012](../decisions/0012-standalone-quran-hadith-and-hub-overview.md), the five primary pillars (`Home`, `Quran`, `Hadith`, `Worship`, `Hub` in `src/components/navigation/navConfig.ts`) remain untouched. The Linked Devices screen is placed as a **dedicated `Hub` sub-view**:

- **Route, Deep-Link & State Normalization (Planned Extension)**:
  - Add `'devices'` to `HubSubTab` and `VALID_HUB_SUBTABS` in `src/utils/navigationRoutes.ts`, mapped under `HubGroupId = 'alerts'` (or dedicated `'devices'` group) with `?tab=hub&section=devices` resolved by `resolveLegacyRoute()`.
  - **TV QR Deep-Link Persistence (Critical Fix)**: In `src/App.tsx:123–152`, `SanctuaryRouter` reads `tab`/`section` and immediately strips query parameters via `window.history.replaceState(..., cleanUrl)` **before** lazy-loaded `HubView` mounts. Add `setPendingTvPairTarget({ code, sessionId?, env })` / `consumePendingTvPairTarget()` in `src/utils/navigationRoutes.ts` (`sessionStorage`), populated in `SanctuaryRouter` **before** `replaceState` clears `pairCode`/`sessionId`/`env`. Similarly, extend `CapacitorApp.addListener('appUrlOpen')` (`src/App.tsx:178–198`) to parse `pair-tv` host/path links (`com.ibdalabs.nimat://pair-tv?code=...` — scheme already registered in `android/app/src/main/AndroidManifest.xml:29` and `ios/App/App/Info.plist:64` — plus optional `nimat://` scheme & HTTPS App Links) and populate `setPendingTvPairTarget()` before routing to `Hub → Devices`.
  - Extend `LocalHubView` in `src/components/HubView.tsx` to render `<LinkedDevicesPanel />` when `section === 'devices'`, featuring the standard **`← Hub`** return button (`ArrowLeft` + `Hub` matching `HubStudyBar` / `HubPracticeBar` and `HubView` `PageHeader` actions).
- **Three Entry Points**:
  1. **`HubView.tsx` Overview**: A dedicated **"Linked Devices & Displays"** card/row inside the Hub Overview (alongside the existing `Get Nimat on All Devices` card / `PlatformsDownloadSheet`).
  2. **`AccountSettingsSheet.tsx`**: A new action button **"Linked Devices & Sync"** (above or paired with `Get Nimat on All Devices`, showing a live summary such as `3 synced · Watch paired · 1 TV`) that calls `setPendingHubTab('devices')`, `setActiveTab('hub')`, and `onClose()`.
  3. **`CommandPalette.tsx`**: A Quick Action entry `"Hub · Linked Devices & TV Pairing"` (keywords: `devices sync watch wear tv pair masjid household`) jumping straight to `section === 'devices'`.

### 3.2 Device List Card Specification

Each linked or detected device renders inside a semantic `SurfaceCard` (`bg-surface`, `border-hairline`, `min-w-0`):

| Field | Visual Presentation & Token Rules |
| --- | --- |
| **Platform Icon & Badge** | Matches `PlatformsDownloadSheet.tsx` Phosphor icons (`Globe`, `DeviceMobile`, `Desktop`, `Watch`, `Television` with `text-accent` `weight="duotone"`). |
| **Device Name (`deviceName`)** | Editable inline alias via `BottomSheet` (`<= 60` chars), e.g., `"Pixel 9 Pro"`, `"Home Living Room TV"`, `"Masjid Al-Noor Lobby"`. Includes a subtle `"This Device"` pill when `device.id === currentDeviceId`. |
| **App Version & Transport** | `v1.0.0` (`font-mono tabular-nums text-ink-muted`) + transport badge (`Cloud Sync`, `Wear Data Layer`, `WatchConnectivity`, or `Paired TV Channel`). |
| **Connection & Sync Status Pill** | Semantic pill driven by the 8-state machine in Section 3.3 (`tabular-nums` relative timestamp e.g. `Synced 2m ago`). |
| **Capabilities Chips** | Compact wrap-safe badges (`Prayer Times`, `Tasbeeh Haptics`, `Qibla`, `10-ft Display`, `Offline Cache`). |
| **Quick Actions** | `Sync Now` (when reachable/online), `Configure Sync Scope`, and `Unpair / Revoke` (minimum `44px × 44px` touch targets on mobile). |

### 3.3 Sync & Connection Status State Machine

| State ID | Display Label | Semantic Styling (CSS Tokens Only) | Trigger & Transition Rules |
| --- | --- | --- | --- |
| `connected_live` | `Live` | `bg-accent/15 text-accent border-accent/30` | Active cloud listener, reachable Watch (`WCSession.isReachable` / Wear node connected), or active TV heartbeat within 24h. |
| `synced_cached` | `Synced · Cached` | `bg-subtle text-accent border-hairline` | Last sync succeeded within 24h; device is currently sleeping or offline-ready with valid local cache. |
| `syncing` | `Syncing…` | `bg-accent/10 text-accent border-accent/25` (subtle pulse) | Active Firestore batch flush, Watch context push, or TV pairing poll in flight. |
| `standalone_offline` | `Standalone Offline` | `bg-subtle text-ink-muted border-hairline` | Normal healthy state for Guest mode, unpaired Watches, or standalone TVs running local astronomical math. |
| `pairing_pending` | `Pairing… (04:42)` | `bg-gold/15 text-gold border-gold/30 tabular-nums` | Ephemeral TV pairing session active before 300s TTL expires. |
| `stale_offline` | `Offline > 24h` | `bg-warning/15 text-warning border-warning/30` | Device has not checked in or received a schedule refresh for > 24 hours. |
| `degraded_firestore` | `Cloud Sync Paused` | `bg-warning/15 text-warning border-warning/30` | Driven by `isFirestoreDegraded()` (`src/services/firebase.ts`); displays *"Cloud sync paused — saved on this device"*. |
| `auth_required` / `revoked` | `Re-Auth Needed` / `Revoked` | `bg-danger/15 text-danger border-danger/30` | Token expired, email unverified, or TV channel hard-revoked via `tvChannelToken` invalidation. |

### 3.4 Pairing & Unpairing Flows (UI & Browser Policy Grounding)

All confirmation and wizard flows use the app's `BottomSheet` primitive and `showToast`—**never** `window.alert`, `window.confirm`, or `window.open`.

1. **Primary Devices (Web/PWA, Android, iOS, Desktop)**:
   - Automatic registration upon verified Google Sign-In.
   - Users can rename the device or tap **Unlink This Device** (`BottomSheet` confirmation explaining: *"Cloud sync stops on this device; your offline Quran, bookmarks, and worship logs stay safely on this device."*).
2. **Wear OS & Apple Watch Bridge Section**:
   - Displays tethered watch status (`Wear Data Layer` on Android Capacitor / `WatchConnectivity` on iOS Capacitor).
   - Offers **"Sync Prayer Schedule & Qibla Now"** button, **"Test Wrist Haptic"** diagnostic, and an install helper card linking to `PlatformsDownloadSheet` when no watch app is detected.
3. **Pair a TV / Masjid Display (`BottomSheet` 3-Step Wizard)**:
   - **Step 1 — Select Display Profile**: Choose **Household Living-Room Display** vs **Masjid Schedule Board** (shows clear privacy assurance: *"Personal Salah logs, Hifz, Notes, and Zakat are never sent to TVs"*).
   - **Step 2 — Enter 6-Character Pairing Code (Camera Policy Aware)**:
     - **Important Constraint**: `server.ts` enforces `Permissions-Policy: camera=()` (line 216). Therefore, on **Web/PWA and Desktop (Tauri v2)**, the **primary flow is manual 6-character code entry** (`Input` with uppercase formatting + `tabular-nums`) plus **OS-camera deep-linking** (scanning the TV's QR with the phone's built-in camera opens `https://<origin>/?tab=hub&section=devices&pairCode=...&sessionId=...&env=...` or `com.ibdalabs.nimat://pair-tv?code=...`, captured by `setPendingTvPairTarget()` into Step 3).
     - On **Capacitor native Android/iOS**, an optional **"Scan TV QR Code"** button uses native camera permissions without relaxing server `Permissions-Policy` for browsers.
   - **Step 3 — Configure Shared Schedule Scope**: Select City/Location, Calculation Method, Asr Madhhab, Hijri Offset (`-2..+2`), Theme/Night/Elder Comfort, and (for Masjid Mode) Iqamah offsets (`Fajr`–`Isha`), Jumu'ah time, and plain-text announcement notice (`<= 240` chars).
4. **Unpair / Revoke Flow**:
   - `BottomSheet` confirmation calls `POST /api/tv/channel/revoke` (setting `/tv_channels/{channelId}.revoked = true`, incrementing `channelRevokedVersion`, and deleting `/users/{uid}/devices/{deviceId}`), and notifies the user that the TV will revert to standalone offline presets on its next refresh (or immediately if offline reset is chosen on the TV).

### 3.5 Per-Device & Per-Category Sync Controls (`SettingToggleRow` + `Switch`)

Users control global and per-device sharing via `SettingToggleRow` and `Switch` (`src/components/ui/Primitives.tsx`):

| Sync Category (`SyncCategoryKey`) | Primary Hubs | Watches (Wear / watchOS) | TVs (Household / Masjid) |
| --- | --- | --- | --- |
| `prayerSchedule` (Location, Method, Qibla, Hijri Offset) | Toggleable (default ON) | Toggleable (default ON) | Toggleable (default ON when paired) |
| `tasbeehAndAdhkar` (Tasbeeh counters & Daily Adhkar) | Toggleable (default ON) | Toggleable (default ON) | **Locked OFF** (Personal privacy) |
| `salahAndFastingLogs` (Salah check-in, Fasting, Qada) | Toggleable (default ON) | Toggleable (Salah check-in ON) | **Locked OFF** (Personal privacy) |
| `quranPosition` (Last Surah/Ayah & daily goal) | Toggleable (default ON) | **Locked OFF** (Unsupported) | **Locked OFF** (Personal privacy) |
| `hifzAndBookmarks` (SM-2 deck, bookmarks, notes) | Toggleable (default ON) | **Locked OFF** (Badge count only via local bridge) | **Locked OFF** (Personal privacy) |
| `preferencesAndTheme` (Theme, `autoNightMode`, `elderComfort`) | Toggleable (default ON) | Theme accent hint | Toggleable (`themeMode`, `autoNightMode`, `elderComfort`) |
| `tvScheduleBoard` (Iqamah offsets, Jumu'ah time, Masjid notice) | Authoring only | **Locked OFF** | Toggleable for paired TVs |

### 3.6 Accessibility, RTL, Responsive & Theme Discipline

- **8-Theme Compatibility**: Zero hardcoded hex colors—use `bg-canvas`, `bg-surface`, `bg-subtle`, `text-ink`, `text-ink-muted`, `text-accent`, `text-gold`, `text-warning`, `text-danger`, `border-hairline` across all 8 themes (`mushaf`, `light`, `sepia`, `sage`, `elder`, `kids`, `dark`, `oled`).
- **Touch & Layout**: Every button, toggle row, and device card action enforces `min-h-[44px]` on mobile and `min-w-0` on flex/grid children (`flex-wrap`) to prevent horizontal overflow.
- **Typography & RTL**: Relative timestamps, pairing codes, and counters use `tabular-nums`; any Arabic Masjid title or prayer label sets `dir="rtl"`.
- **Keyboard & Screen Readers**: Pairing wizard and sync switches support `Tab`/arrow navigation, `aria-pressed`, `role="status"` live updates on pairing state changes, and explicit `<label htmlFor="...">` bindings.

---

## 4. Daily-Life Imaan, Deen & Personal Companion Feature Roadmap (R4)

### 4.1 Phased Roadmap & 8-Tier Feature Mapping

| Phase | Goal | Web/PWA | Android / iOS (Capacitor) | Desktop (Tauri v2) | Wear OS / Apple Watch | Android TV / Apple tvOS |
| --- | --- | --- | --- | --- | --- | --- |
| **Phase 1: Foundation & Continuity** | Reliable device registry, Watch normalization, standalone+paired TV foundation, Linked Devices UI | `Hub → Devices` UI, `dhikrStats` Pn-Counter merge, LWW timestamps, manual TV pairing wizard | Native Wear Data Layer & `WCSession` bridge plugins, native QR scan for TV pairing | `Hub → Devices` UI, tray Next Salah countdown tooltip, native Adhan/chime alerts | Unified `WatchPrayerSyncPayload`, v2 `WatchTasbeehDeltaPayload`, offline solar fallback on Watch | Optional `GET /api/tv/schedule` + QR/code pairing modal, 30-day local schedule cache, Hijri parity on tvOS |
| **Phase 2: Daily Imaan & Sunnah Routines** | Seamless Adhkar, Salah check-in, Fasting/Qada, Muhasabah & Quran/Hifz continuity | Evening Muhasabah card, Hifz/Quran "Continue on..." banner, Fasting forbidden-day guards | Interactive notification actions ("Mark Salah Prayed", "+1 Adhkar"), lock-screen controls | `CmdOrCtrl+Shift+N` direct jump to due Adhkar/Quran, side-by-side Mushaf + Tafsir + Notes | Wrist Salah check-in (`Fajr`–`Isha`), Morning/Evening Adhkar quick taps, Wear Tiles & WidgetKit complications | Subtle "White Day / Mon-Thu Sunnah Fast" (suppressed on Eid & Tashreeq) & Jumu'ah Surah Al-Kahf ambient badges |
| **Phase 3: Contextual Moments & Household / Masjid** | Eyes-free commute, travel awareness, quiet/focus hours, Masjid & Household boards | Masjid/Household schedule editor, local offline QR/JSON schedule export | Travel timezone/city prompt, CarPlay/Android Auto pure-vocal Quran/Hadith/Dua audio queue | "Salah Break / Worship Focus" tray mode + forbidden-time (*Zawal*/Sunrise/post-Asr) awareness | Watch magnetometer Qibla compass (`SensorManager` / `CoreLocation`), travel city auto-update from phone | Dedicated **Masjid Board Mode** (Adhan + Iqamah countdowns, Jumu'ah time, plain-text notice), Household Mode |
| **Phase 4: Deep Ambient & Ecosystem Polish** | Seasonal Ramadan sanctuary, Elder-First sync, Jumu'ah prep & full offline resilience | Ramadan Suhoor/Iftar + Last-10-Nights Khatam pace, `elderComfort` cross-device sync | Jumu'ah Friday morning checklist notifications, offline audio pack manager | Ramadan desk countdown widget in tray, Elder high-contrast desktop typography sync | Ramadan Suhoor/Iftar complication, Jumu'ah checklist quick-ticks, Elder large-font Watch mode | Ramadan Suhoor/Iftar 10-ft mode, Elder high-contrast TV theme, offline bundled Ayah/Hadith rotation |

---

### 4.2 Detailed Feature Specifications Across All 4 Areas

#### Area 1 — Cross-Device Worship Continuity
- **Watch ↔ Phone Bidirectional Worship Sync**:
  - *Tasbeeh*: Offline wrist taps accumulate locally and sync via `WatchTasbeehDeltaPayload` (`delta` + `resetEpoch`), merging via per-device Pn-Counter into `dhikrByDate`.
  - *Wrist Salah Check-In*: Quick tap on the current prayer card marks `Fajr`–`Isha` (*Fard*) as prayed; Watch updates `salahCompletedToday` and syncs back to `dailySalahLogs[dateKey]`.
  - *Watch Qibla Compass*: Uses on-watch magnetometer (`SensorManager` on Wear OS / `CLLocationManager` heading on watchOS) combined with phone-synced `qiblaBearing`, falling back cleanly to static cardinal bearing when a watch lacks a magnetometer.
  - *Glanceable Surfaces*: Wear OS Tiles (`Next Salah` + `Tasbeeh Quick Launch`) and watchOS WidgetKit complications (`AccessoryCircular` countdown arc + `AccessoryRectangular` Next Salah & Hijri date).
- **Desktop Focus & Tray Worship Companion (Tauri v2)**:
  - Live system-tray tooltip (`"Nimat · Asr in 24m (15:46)"`) updated locally via Tauri events without polling the network.
  - Configurable prayer alert audio: silent visual banner, non-musical neutral chime tone, or **pure human-voice Adhan** (zero musical instruments).
  - Global hotkey (`CmdOrCtrl+Shift+N`) opens directly to the active worship moment (next prayer window, due Morning/Evening Adhkar, or last Quran position) and supports side-by-side Mushaf + Tafsir + Reflection Notes at desktop widths (`1380px`).
- **TV Living-Room & Masjid Ambient Display (Android TV / Apple tvOS)**:
  - Always boots standalone offline; optionally pairs to sync exact local city, calculation method, Asr madhhab, prayer offsets, Hijri offset, and calm Ayah/Hadith reflection rotation from Nimat's verified bundled corpus (`islamicKnowledge.json`, `masnoonDuas.json`).

#### Area 2 — Daily Imaan & Sunnah Routines
- **Adhkar & Masnoon Duas Across Tiers**: Morning, Evening, and After-Salah Adhkar (`dailyAdhkar` in `islamicKnowledge.json`) sync completion IDs (`completedAdhkarIds`) across Web, Mobile, Desktop, and Watch (3x/33x wrist counter mode).
- **Merciful Muhasabah & Habit Reflection**: Respecting `mercifulConsistencyEnabled` (`src/types/app.ts`), an optional calm evening reflection card invites the user to review daily obligatory Salah (*Fard*), Sunnah acts (*Sunnah Mu'akkadah* / *Nafl*), Quran reading goal, and private single-owner `ReflectionNote`s—free of shaming streaks or manipulative gamification.
- **Fasting & Qada Continuity**: Tracks Ramadan (*Fard*), Qada make-up fasts, and *Sunnah/Nafl* fasts (Mondays/Thursdays, White Days 13–15, Ashura, Arafah) across Web, Mobile, and Desktop, while Watch & TV surface non-intrusive `"White Day Today"` / `"Sunnah Fast Reminder"` indicators. **Strict Prohibited-Fasting Suppression Rule (§3.C)**: Watch, TV, and local reminder schedulers (`hijriCalendar.ts` and `messagingService.ts`, which currently flag `hijri.day >= 13 && hijri.day <= 15` and any Mon/Thu unconditionally) **must suppress** `"White Day"` (specifically **excluding 13 Dhul Hijjah**) and `"Mon/Thu Sunnah Fast"` ambient badges and notifications on **1 Shawwal** (Eid al-Fitr) and **10–13 Dhul Hijjah** (Eid al-Adha + Days of Tashreeq), surfacing `"Fasting Prohibited (Eid / Days of Tashreeq)"` awareness instead per `ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md` §3.C.
- **Quran & Hifz Continuity**: Instant `"Continue at Surah X:Y"` synced via `readingPositionUpdatedAt`, audio-first Hifz SM-2 deck across Web/Desktop/Mobile, and a subtle due-count badge pushed to Watch context without duplicating heavy Arabic decks onto watch storage.

#### Area 3 — Contextual Daily-Life Companion Moments
- **Commute & Eyes-Free Audio Mode**: Pure-vocal Quran recitation (`ReciterId` streams/cached audio), Hadith narration (`hadithSpeechController.ts`), and spoken Masnoon travel/commute Duas (`masnoonDuas.json` `"Home & Travel"` category) exposed with standard OS MediaSession metadata for safe lock-screen, Bluetooth headphone, CarPlay, and Android Auto playback.
- **Travel, Qibla & Hijri Awareness**: Detects significant timezone/location shifts on Mobile and **prompts gently** (*"Looks like you're in a new city — update Prayer Times & Qibla?"*, never overriding user-confirmed coordinates silently). Pairs with multi-madhhab educational notes on *Traveler Prayer (Qasr & Jam')* citing Hanafi vs. Majority positions neutrally with a clear reminder to consult a local scholar for personal rulings.
- **Quiet / Focus Hours & Auto-Night**: Synchronizes `autoNightMode` (Maghrib-to-Fajr dark theme across Web, Desktop, Mobile, and paired TVs), adds Desktop "Salah Break / Worship Focus" mode (silencing non-prayer study popups during prayer windows), and clearly marks disliked/prohibited voluntary prayer windows (*Makruh/Haram* times: ~15–20m after Fajr sunrise, solar zenith *Zawal*, and post-Asr until sunset per `ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md` §3.B).

#### Area 4 — Family, Household & Masjid Community Features
- **Masjid Display Mode (Android TV / Apple tvOS)**: Full-screen 10-foot Masjid wall timetable displaying Adhan + Iqamah countdowns (`iqamahOffsetsMinutes`), Jumu'ah prayer time, Hijri + Gregorian date, and an optional plain-text Masjid notice (`masjidNotice <= 240` chars, zero ads, zero internet required once synced).
- **Household Living-Room Display & Shared Schedule Sync (Strict Privacy / *Satr* Boundary)**:
  - Opt-in household pairing via `/shared_schedules/{scheduleId}` shares **only** household prayer timings, Hijri offset, White Day / Jumu'ah reminders, and `elderComfort` / `autoNightMode` display defaults.
  - **Strict Privacy Invariant**: Individual Salah completion (`dailySalahLogs`), Qada counts (`qadaCounts`), Fasting logs (`fastingLog`), Hifz mastery, Zakat calculations, and Reflection Notes **never** leave `/users/{userId}` and are **never** visible to other household members or on shared TVs—honoring both ADR-0002 and Islamic *satr* (concealing private worship and personal shortcomings).
- **Local Offline Schedule Sharing**: Primary apps and Masjid boards can export a compact offline QR / JSON schedule card (`SharedDisplaySchedule` subset) so visitors scanning at a Masjid entrance can load local Adhan & Iqamah timings into their app offline without creating an account.

#### High-Impact Companion Modes (Cross-Tier)
- **Ramadan & Last-10-Nights Sanctuary Mode**: Coordinates Suhoor (Fajr) and Iftar (Maghrib) countdowns on Watch and TV, Laylatul Qadr Adhkar & Duas on Mobile/Watch, and 30-Juz Khatam pacing on Web/Desktop.
- **Elder-First Multi-Device Accessibility**: Syncs `elderComfort` across primary devices, automatically selecting high-contrast 10-foot typography on paired household TVs and simplified large-font prayer cards on Watches.
- **Jumu'ah Preparation Continuity**: Syncs the 6-item `jumuahCheck` checklist (`worshipBasics.json`: Ghusl, Surah Al-Kahf, early arrival, Salawat, etc.) on Friday mornings across Phone, Desktop, and Watch.

---

### 4.3 Guardrails & Fiqh Compliance Audit Matrix

| Proposed Feature | `AGENTS.md` & `ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md` Rule | Enforcement Mechanism in Architecture |
| --- | --- | --- |
| **All Sacred Core Tools across 8 Tiers** | Sacred core (Quran, Hadith, Hifz, Prayer, Qibla, Tasbeeh, Fasting, Zakat, Calendar, Guides) must remain **free, ad-free, and offline-capable forever** | Plus Core & Add-Ons (`server/entitlementGuard.ts`) gate **only** server-side Gemini AI routes (`/api/ai/*`); Watches & TVs carry zero paywalls, zero ads, and zero mandatory sign-in. |
| **Salah, Sunnah, Fasting & Forbidden-Time Labels** | Strictly distinguish **Fard/Wajib**, **Sunnah Mu'akkadah**, **Sunnah/Nafl**, **Mubah**, **Makruh**, and **Haram** (§2, §3.B, §3.C) | Watch/TV/Desktop UI badges explicitly label `Fard` prayers vs `Sunnah/Nafl` fasts, **suppress `"White Day"` (excluding 13 Dhul Hijjah) and `"Mon/Thu"` badges/reminders on 1 Shawwal and 10–13 Dhul Hijjah** (updating `hijriCalendar.ts` / `messagingService.ts`), surface prohibited-fasting awareness on Eids/Tashreeq, and mark *Makruh/Haram* prayer windows (Sunrise, Zawal, post-Asr). |
| **Adhan, Chimes & Commute Audio** | **Zero musical instruments** in spiritual audio (§3.G); pure human voice or neutral non-musical chime only | Desktop tray alerts, Mobile Adhan notifications, TV Adhan chimes, and Commute mode allow only pure human-voice recitation/Adhan or a single neutral non-musical tone. |
| **Traveler Prayer (Qasr & Jam') & Multi-Madhhab Notes** | **No fatwa generation**; neutral *Ikhtilaf* across Hanafi, Maliki, Shafi'i, Hanbali + scholar referral (§1, §3.F) | Travel mode surfaces bundled multi-madhhab educational summaries (`practiceGuides.json` pattern) with explicit *"consult a local scholar for personal rulings"* disclaimer; Watches/TVs never run AI Q&A. |
| **TV Reflections, Watch Duas & Icons** | Preserve Uthmanic Arabic text unchanged; cite authentic Hadith gradings; **zero depictions of Prophets or Angels** (§1, §3.A, §3.G) | TV reflection footer and commute audio pull strictly from verified bundled JSON (`islamicKnowledge.json`, `masnoonDuas.json`); UI uses geometric/calligraphic ornaments (`IslamicOrnaments.tsx`), never figurative Prophet/Angel imagery. |
| **Personal Worship & Household Privacy** | Single-owner `/users/{userId}` isolation (`email_verified == true`), Zakat local-only | `firestore.rules` isolates all personal worship data; `/shared_schedules/{scheduleId}` contains zero personal logs, zero Zakat data, and zero OAuth credentials on TVs. |

---

## 5. Implementation Sequencing & Verification Checklist (R5)

### 5.1 Phased Implementation Gates

1. **Gate 1 (Contracts & Offline Tests)**:
   - Implement pure TypeScript adapters (`adaptWatchTasbeehMessage`, per-device Dhikr Pn-Counter merge, tombstone bookmark merge, `navigationRoutes.ts` `'devices'` sub-tab) with exhaustive `node:test` unit tests under `tests/`.
   - Update `firebase-blueprint.json`, `firestore.rules`, and `firestore.rules.test.ts`; verify with `npx eslint firestore.rules` and rules tests.
2. **Gate 2 (Server TV Pairing & Linked Devices UI)**:
   - Add Express `/api/tv/pair/{init,claim,poll}`, `GET /api/tv/schedule`, and `POST /api/tv/channel/revoke` using server IAM OAuth2 service credentials (Cloud Run Metadata ADC in prod / `GOOGLE_APPLICATION_CREDENTIALS` in dev), ADR-0016 `env` binding, 300s TTL (`expireAt`), per-`uid` failed-claim limiter + 5-attempt session lockout, 30 req/60s `(sessionId + ip)` poll limiter with 30s ack window, `<channelId>.<secret>` token framing, and `ownerUid` stripping.
   - Ship `HubView` `section === 'devices'` (`LinkedDevicesPanel`), `setPendingTvPairTarget()`/`consumePendingTvPairTarget()` deep-link capture before `replaceState`, and entry points in `AccountSettingsSheet` and `CommandPalette`.
3. **Gate 3 (Native Companion Bridges & TV Clients)**:
   - Add `NimatWearBridgePlugin` (Android Capacitor) and `NimatWatchBridgePlugin` (iOS Capacitor) with dual-key field mapping (`cityName`/`cityLabel`, `timestamp`/`updatedAt`), persisted `WatchAdapterCursor`, `WearHomeScreen.kt` `onCyclePhrase` emission, and v2 lossless `dailyPhraseCounts` Watch sync.
   - Add optional QR/code pairing screen + 30-day cached `SharedDisplaySchedule` to `android/tv/` and `ios/TVApp/` while keeping standalone offline mode as the instant default.
4. **Gate 4 (Contextual & Seasonal Companion Modes)**:
   - Roll out Wear Tiles, watchOS WidgetKit complications, Desktop tray countdown + Salah Focus mode, Commute pure-vocal audio queue, and Ramadan/Masjid board enhancements.

### 5.2 Verification Checklist for Any Implementation PR

- [ ] `npm test` passes (pure domain sync/adapter/route unit tests).
- [ ] `npm run lint` (`tsc --noEmit`) passes with zero `any`.
- [ ] `npm run build` succeeds cleanly.
- [ ] `npx eslint firestore.rules` and `firestore.rules.test.ts` pass whenever rules change.
- [ ] Living docs updated per `AGENTS.md` Section 5 (`firebase-blueprint.json`, `docs/architecture/DATA_SYNC_AND_OFFLINE.md`, `docs/architecture/SECURITY_AUTH_AND_ENTITLEMENTS.md`, `docs/product/PRODUCT_AND_FEATURES.md`, `docs/history/CHANGELOG.md`).
- [ ] Manual offline & multi-theme audit: verify TV & Watch boot 100% offline, verify Web/Desktop manual TV pairing works under `Permissions-Policy: camera=()`, and verify all 8 themes + RTL Arabic + `44px` mobile touch targets.
