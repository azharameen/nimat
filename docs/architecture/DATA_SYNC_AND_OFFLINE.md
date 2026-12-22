# Data Model, Sync & Offline Architecture

> **Canonical Schema**: Always inspect `firebase-blueprint.json` for exact Firestore entity fields, required keys, patterns, and collection paths. Do not duplicate that schema here.

## 1. Local-First Source of Truth

The app boots immediately from `localStorage` (`loadLocalState()` in `src/services/syncRepository.ts`) so zero network access or sign-in is required for core worship and scripture features.

Top-level `LocalAppState` slices (`src/types/app.ts`):
- `preferences` — Reader, theme, typography, translations (max 3), reciter, prayer settings, location, bookmark folders (max 16), pinned verses (max 12), notifications, membership metadata, recitation voice settings, `hijriOffsetDays` (`-2..+2`), `autoNightMode`, `elderComfort`, `customIslamicEvents` (max 50), `disabledEventReminders` (max 50).
- `progress` — Streaks, reading counters, last Surah/Ayah, completed Juz, mastered 99 Names, daily AI usage mirrors, `dailySalahLogs`, `recitationMistakeLog`, `graceDates`, `totalHasanatEstimate`, `fastingLog`, `qadaCounts`, `jumuahCheck`.
- `bookmarks`, `hifzCards`, `notes`, `dhikrByDate` — Stored locally and mirrored into strict single-owner Firestore subcollections when signed in with a verified email.

## 2. Sanitization & Cloud Merge Rules

Every persisted structure is sanitized on **local load**, **before cloud writes**, and **during cloud merge**:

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
- `src/services/messagingService.ts` (`startLocalReminderScheduler`) checks every 60s when `notificationsEnabled` is true:
  1. Obligatory prayer reminders based on `prayerReminderMinutes` (`0`, `10`, or `15`).
  2. Daily Hifz review reminder once after `09:00` local time if due cards > 0.
  3. Enabled canonical Islamic events (gated by `isEventReminderAllowed()`, which honors `ev.reminderEnabled === false`, `disabledEventReminders`, and `ReminderCategoryPrefs`) and active custom events (`reminderEnabled && !completed`) once after `08:00` local time on the matching Hijri month/day.
  4. Optional category reminders stored in `localStorage` (`noor_al_huda_reminder_categories_v1`, keeping `firestore.rules` untouched): Sunnah White Days (13–15), Friday Jumu'ah Surah Al-Kahf, Morning/Evening Adhkar, and Historical Milestones (off by default).
- Sent reminder keys are deduplicated per local day in `localStorage` (`SENT_REMINDERS_KEY`).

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
- Precaches built JS, CSS, HTML, icons, fonts, and WebP assets (excluding `src/assets/**` and `og-card.jpg`; `navigateFallbackDenylist` protects `/api/` and `/firebase-messaging-sw.js`).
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
