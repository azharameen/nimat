# Data Model, Sync & Offline Architecture

> **Canonical Schema**: Always inspect `firebase-blueprint.json` for exact Firestore entity fields, required keys, patterns, and collection paths. Do not duplicate that schema here.

## 1. Local-First Source of Truth

The app boots immediately from `localStorage` (`loadLocalState()` in `src/services/syncRepository.ts`) so zero network access or sign-in is required for core worship and scripture features.

Top-level `LocalAppState` slices (`src/types/app.ts`):
- `preferences` — Reader, theme, typography, translations (max 3), reciter, prayer settings, location, bookmark folders (max 16), pinned verses (max 12), notifications (`prayerSoundMode`, `fardDndBypassEnabled`, `fardSilentVibrateOnly`, `perPrayerAlerts`, `fardDutiesAlerts`, `reminderCategories`, `masjidQuietEnabled`, `masjidAutoSilenceDevice`, `hapticsEnabled`), membership metadata, recitation voice settings, `hijriOffsetDays` (`-2..+2`), `autoNightMode`, `elderComfort`, `personalProfile` (`preferredName`, `wakeTime`, `sleepTime`, `heightCm`, `weightKg`, `age`, `gender`, `activityLevel`, `setupCompletedAt`, `welcomeDismissedAt`, `updatedAt`), `customIslamicEvents` (max 50), `disabledEventReminders` (max 50).
- `progress` — Streaks, reading counters, last Surah/Ayah, completed Juz, mastered 99 Names, daily AI usage mirrors, `dailySalahLogs`, `recitationMistakeLog`, `graceDates`, `totalHasanatEstimate`, `fastingLog`, `qadaCounts`, `jumuahCheck`.
- `bookmarks`, `hifzCards`, `notes`, `dhikrByDate` — Stored locally and mirrored into strict single-owner Firestore subcollections when signed in with a verified email.

## 2. Sanitization & Cloud Merge Rules

Every persisted structure is sanitized on **local load**, **before cloud writes**, and **during cloud merge**:

- **Personal Profile** (`src/utils/syncStateSanitizers.ts`, `src/utils/syncMergeHelpers.ts`):
  - `preferredName` strips angle brackets, collapses whitespace, and caps at 60 characters (`PERSONAL_PROFILE_NAME_MAX_LEN`).
  - `wakeTime` and `sleepTime` enforce strict 24h `HH:mm` format (`TIME_OF_DAY_HHMM_REGEX`), defaulting to `'05:30'` / `'22:30'`.
  - Biometric fields are strictly bounded in both client sanitizers and `firestore.rules`: `heightCm` (`50..250`), `weightKg` (`20..300`), `age` (`5..120`), `gender` (`'male' | 'female' | 'unspecified'`), `activityLevel` (`'sedentary' | 'light' | 'moderate' | 'active'`).
  - `mergePersonalProfileWithCloud()` prefers the newer `updatedAt` for editable fields, retains a non-empty name fallback when the newer record is blank, and merges `setupCompletedAt` and `welcomeDismissedAt` monotonically via `Math.max`.
- **Islamic Calendar Events & Disabled Reminders** (`src/utils/islamicEventSanitizers.ts`, re-exported by `syncRepository.ts`):
  - `MAX_CUSTOM_ISLAMIC_EVENTS = 50`, `MAX_DISABLED_EVENT_REMINDERS = 50`.
  - Safe ID regex: `/^[a-zA-Z0-9_-]+$/` (deduplicated).
  - Hijri dates clamped (`month: 1..12`, `day: 1..30`); non-finite numbers rejected.
  - Strings trimmed and bounded (`title <= 120`, `arabicTitle <= 120`, `gregorianApprox <= 60`, `description <= 400`, `virtueOrSignificance <= 260`).
  - `mergeCustomIslamicEvents(cloud, local)` preserves offline-only local entries while letting cloud entries win on duplicate IDs (capped at 50).
- **Display Comfort Flags**: `autoNightMode` and `elderComfort` are explicitly merged in `loadAndMergeCloudState` so cloud sync never silently resets them.
- **Dhikr History**: Bounded by day count and preset counts (`<= 30` presets, `<= 100` completed Adhkar IDs).

## 3. Hijri Calendar & Reminder Scheduler

- `src/services/hijriCalendar.ts` computes JDN-based Hijri dates, month grids, and `clampHijriOffset` (`-2..+2`).
- `src/components/worship/HijriAndJumuahSection.tsx` pre-indexes canonical + custom events into a `Map<string, IslamicEventItem[]>` keyed by `${hijriMonth}:${hijriDay}` for O(1) cell lookups.
- `src/utils/notificationPlanner.ts` (`generateRollingNotificationPlan`, `resolveNotificationDeliveryPolicy`, `buildIcsCalendarExport`) builds a 7-day rolling plan (capped at 56 notifications for iOS `64`-pending safety) across 12 categories: 5 daily Fard prayers + lead times (`0/10/15m`), Friday Jumu'ah Fard + Kahf + pre-Maghrib Hour of Acceptance, Ramadan & voluntary Suhoor/Iftar, Last Third of Night (Tahajjud), Bedtime Sunnah & Wind-Down (`bedtimeWindDown`, scheduled 35m before `sleepTime`), Morning/Evening Adhkar, Hifz due reviews, Daily Quran goal protection, White Days (13–15 Hijri excluding forbidden Eid/Tashreeq days), canonical & custom Hijri events, Wajib Zakat al-Fitr (27 Ramadan) / Hawl, and Qada makeup nudges.
- `src/services/messagingService.ts` + `src/utils/notificationActionHelpers.ts` coordinate:
  1. **Offline Native 7-Day Scheduling** (`syncScheduledLocalNotifications`): schedules up to 56 local notifications via Capacitor with Android channels (`fard_dnd_bypass`, `fard_vibrate_only`, `fard_system`, `fard_standard`, `sunnah_gentle`, `sunnah_system`) and iOS `interruptionLevel` (`timeSensitive` for opt-in Fard only, `active`/`passive` otherwise), debounced on state changes and re-synced on foreground resume.
  2. **FCM Push Lifecycle & Sign-Out Isolation** (`syncActivePushSession`, `revokePushTokenOnSignOut`, `registerNotificationActionListeners`): preserves Capacitor `pushNotificationActionPerformed` and `localNotificationActionPerformed` handles, forwards iOS APNs device tokens via `AppDelegate.swift`, auto-registers verified signed-in sessions, revokes cloud `/users/{uid}/pushTokens` on sign-out without wiping offline local prayer alarms, and routes all taps/URL `?markPrayed=` params idempotently via `parseSalahPrayerKey` + `resolveNotificationNavigationTarget` + `resolveLegacyRoute` (including `qada`, `zakat`, `hifz`, `quran`, and `calendar`).
  3. **60s Foreground Scheduler, Tab Countdown & Tray Persistence** (`startLocalReminderScheduler`, `syncBrowserTabCountdownTitle`, `syncDesktopTrayCountdownSnapshot`): triggers Web/PWA `ServiceWorkerRegistration.showNotification` / Tauri desktop notifications / foreground vocal Adhan or chime playback, updates live Web/PWA tab titles (`formatTabCountdownTitle`), Desktop tray countdown tooltips (keeping Tauri Desktop alive in the tray on window close), & PWA app icon badges (`navigator.setAppBadge`), and pairs Android ringer snapshots with `MasjidQuietRestoreReceiver` (`AlarmManager` restore, `BOOT_COMPLETED`, ongoing `"Restore Sound"` notification, and `reconcileExpiredMasjidRingerSnapshot` on resume).
  4. **Smart Masjid Auto-Silent Vault & Audio Cache**: `src/services/masjidQuietService.ts` persists personal GPS pins, Android saved Masjid Wi-Fi SSIDs, manual 45m timer, and 14-day regional OpenStreetMap Overpass caches (8km radius, zero paid Maps API) in `localStorage` (`nimat_masjid_quiet_vault_v1`). `src/services/prayerAudioEngine.ts` synthesizes pure sine chimes cleanly (resuming suspended `AudioContext`s) and caches offline vocal Adhan MP3 in `CacheStorage` (`nimat-prayer-audio-v1`).
- Sent reminder keys are deduplicated per local day in `localStorage` (`SENT_REMINDERS_KEY`), while synced `reminderCategories` mirror to `noor_al_huda_reminder_categories_v1`.

## 4. Bundled Offline JSON & Remote Config Overlays

- **Sacred core content** lives in bundled JSON under `src/data/content/`:
  - `worshipBasics.json` (6 Jumu'ah checklist items, 6 Sunnah Quick Surahs)
  - `masnoonDuas.json` (42 Masnoon & Rabbana Duas)
  - `islamicKnowledge.json` (7 Dhikr presets, 9 Daily Adhkar, 6 Daily Lessons, 99 Names, 8 Life Guidance Topics)
  - `islamicEvents.json` (21 verified canonical events with `rulingType`, `dateConfidence`, `scholarlyNote`, `sources`)
  - `practiceGuides.json` (9 multi-madhhab guides including Hanafi vs. Majority notes and adult male/female/child Janazah guides)
- **Optional Remote Config overlay**: `curated_events_overlay_json` (mapped to `curatedEventsOverlayJson` in `src/services/remoteConfigService.ts`) lets admins publish additive seasonal/community events without an app release. `mergeEventOverlays()` in `src/utils/islamicContentHelpers.ts` safely falls back on invalid JSON, caps overlays at 20 items, validates Hijri dates and IDs, deduplicates against canonical and overlay IDs, and prefixes IDs with `rc_`.
- **Guide & pillar deep-linking**: `setPendingGuideTarget()` (`noor_al_huda_target_guide_v1`), `setPendingWorshipTarget()` (`noor_al_huda_pending_worship_target_v1`), and `setPendingHubTab()` (`noor_al_huda_pending_hub_tab_v1`) use `sessionStorage` for cross-pillar deep-links without bloating `AppContext`.
- **Unified Reminders Control Center**: Push registration, prayer lead time (`0/10/15m`), daily Hifz reminder, and `ReminderCategoriesCard` are consolidated in **`Hub → Alerts`** (`src/components/HubView.tsx`); `AccountSettingsSheet` and `Worship → Calendar` link straight to it instead of duplicating controls.

## 5. Firestore Offline Resilience & Degraded Mode

To avoid repeated hangs or Firestore SDK `INTERNAL ASSERTION FAILED` (`ca9`/`b815`) loops in restricted networks:
- `src/services/firebase.ts` tracks degraded connectivity (`isFirestoreDegraded()`, `markFirestoreDegraded()`, `isInternalAssertionFirestoreError()`).
- Read-mostly global config (`system_config/global`, `system_config/subscriptions`) prefers one-time fetches on boot and refreshes on `noor:remote-config-updated` or `online` events, catching transient rejections cleanly.
- Always route Firestore errors through `handleFirestoreError(error, operationType, path)`.

## 6. Offline Caching Strategy (Workbox PWA)

Configured in `vite.config.ts`:
- Precaches built JS, CSS, HTML, icons, fonts, WAV chime (`sounds/nimat_chime.wav`), and WebP assets (excluding `src/assets/**` and `og-card.jpg`; `navigateFallbackDenylist` protects `/api/` and `/firebase-messaging-sw.js`).
- `registerType: 'prompt'` lets `PWAUpdatePrompt` notify users before reloading.
- Runtime caching: Google Fonts (`CacheFirst`) and scripture APIs (`StaleWhileRevalidate`, 200 entries, 30 days).


## Multi-Device Sync, Watch Normalization & Conflict Resolution (Phases 1–3)
- **Linked Devices Registry (`/users/{uid}/devices/{deviceId}`)**: Managed via `src/services/syncRepository.ts` (`listLinkedDevicesCloud`, `upsertLinkedDeviceCloud`, `deleteLinkedDeviceCloud`) and `Hub → Devices` (`LinkedDevicesPanel.tsx`).
- **Watch Normalization (`src/utils/watchSyncAdapter.ts`, `src/services/watchBridge.ts`)**: Normalizes Wear OS (`NimatWearBridgePlugin.java`) and watchOS (`NimatWatchBridgePlugin.swift`) Tasbeeh events into `WatchTasbeehDeltaPayload` using persisted `WatchAdapterCursor` (`nimat_watch_cursor_v1_<deviceId>`).
- **Deterministic Conflict Resolution (`src/utils/syncConflictMerge.ts`)**:
  - `dhikrStats/{dateKey}` uses per-device Pn/G-Counter (`countsByDeviceAndPreset`) with automatic `> 8` device bucket folding into `'legacy'` and multi-day dirty write-back.
  - `hifzCards/{cardId}` uses lexicographic `(lastReviewedAt, repetitions)` dominance with winning local write-back.
  - `notes/{noteId}` uses `updatedAt` Last-Write-Wins with winning local write-back.
- **TV Offline-First Cache**: `TvPairingManager.kt` and `TVPairingManager.swift` always boot standalone offline and optionally cache `SharedDisplaySchedule` for 30 days.
