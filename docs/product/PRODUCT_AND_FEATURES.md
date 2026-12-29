# Product & Features Guide

## 1. Mission & Core Promise

**Nimat - Live with Islam** (*Learn · Worship · Inspire*) is a calm, offline-first Islamic companion PWA built for multi-generational daily use across web, installable PWA, and Capacitor Android/iOS builds.

- **Sacred Free-Forever Commitment**: Quran reading, authentic Hadith, Hifz spaced-repetition memorization, Prayer Times, Qibla compass, Tasbeeh & Adhkar, Fasting/Qada tracker, Zakat calculator, Hijri calendar & custom events/tasks, and the Learning Library remain **free, ad-free, and offline-capable forever**.
- **AI Compute Sustainability**: Optional **Plus Core** and modular **Add-Ons** fund only server-side Gemini compute (AI Scholar Q&A, AI Recitation Tutor, Spoken Teacher Voice).

## 2. Target Personas

| Persona | Primary Needs | Key Product Accommodations |
| --- | --- | --- |
| Everyday Reader | Daily Quran, prayer times, Adhkar, quick Sunnah surahs | Classic `mushaf` default theme, offline caching, Home dashboard |
| Hifz Student | Memorization, repetition, recitation feedback | SM-2 Hifz Studio, audio range repeat, AI Recitation Tutor |
| Elder Reader | High readability, calm low-stress navigation | `elder` theme, `elderComfort` preference, 44px+ mobile touch targets |
| Young Learner / Family | Gentle exploration, simple streaks, shared reminders | `kids` theme, merciful consistency grace dates, custom Hijri events |
| Super Admin | Feature flags, catalog pricing, maintenance switch, grants | Dedicated `admin` console gated by verified email |

## 3. Complete 5-Pillar Workspace Inventory

Primary navigation is defined in `src/components/navigation/navConfig.ts`, mapped via `src/utils/navigationRoutes.ts`, and routed via `src/App.tsx`:

| Pillar | Internal ID(s) | Shortcut | Sub-Sections & Highlights |
| --- | --- | --- | --- |
| **Home** | `home` | `1` | Serene **Live Companion** (zero Salah checkboxes on Home): time-aware hero (personalized with `preferredName`), one-time dismissible welcome setup card linking to **Account & Settings**, conditional notices, sticky **Current & Next Prayer** + compact Daily Study card alongside one continuous scrollable **24h Live Flow** personalized to your wake–sleep rhythm with collapsible **Earlier / Missed** (up to 9, Fard & Qada first), open **Right Now** (`Fard`, `Wajib`, `Sunnah Mu'akkadah`, permissible `Nafl`, exact-count Tasbeeh/Surah with verified benefits & sources, charity/Zakat, and `Mubah` Sunnah well-being nudges), and collapsible **Coming Up Next** (strictly next 12–24h rolling into tomorrow morning when late; all multi-day Hijri dates stay strictly in **Worship → Calendar** via the header link), full-width **4-column progress card strip** (`Reading Streak`, `Khatam Planner`, `Hifz Studio`, `Today's Tasbeeh`), and Daily Reflection |
| **Quran** | `quran` (legacy `read`) | `2` | Full-height standalone `QuranReader` (zero sub-bar): Surah/Juz/Page, Verse/Word/Mushaf Book, 3 scripts, up to 3 translations, Tafsir, Sajdah, Pin/Compare, tactile bookmark/pin haptics, audio dock |
| **Hadith** | `hadith` | `3` | Full-height standalone `HadithLibrary` (zero sub-bar): 10 authentic collections + narration dock |
| **Worship** | `worship` | `4` | **Prayer** (inline `Times \| Qibla`, read-only location/method/school summary linking to **Account & Settings**, collapsible local Masjid clock offsets, compact Prayer Audio & Masjid Quiet status row + 1-tap `45m Quiet` toggle linking to **Reminders & Alerts**, Salah check-in w/ haptics, magnetometer + ±3° Kaaba alignment lock haptic), **Duas & Dhikr** (`Tasbeeh \| Adhkar \| Duas (42) \| 99 Names`), **Fasting & Zakat** (`Fasting & Qada` w/ forbidden fast warnings + `Zakat` calculator), **Calendar** (Hijri grid, read-only sighting offset linking to **Account & Settings**, Jumu'ah checklist, 21 verified canonical + custom events/tasks, Remote Config overlay, Quick Guides → `Hub → Study` & link to **Reminders & Alerts**) |
| **Hub** | `hub` / `learn` / `scholar` / `hifz` / `recitation` | `5` (`6` Guides, `7` Scholar, `8` Tutor, `9` Hifz) | Focused **3-group launchpad** (`Study`, `Practice`, `Library`) with live counts directly on rows (no duplicate overview metrics banner): **Study** (`Guides` 9 multi-madhhab, `Lessons`, `Topics`, `AI Scholar` w/ top-bar shortcut & `HubStudyBar`), **Practice** (`Hifz` **both Quran & Hadith SM-2 cards**, `Tutor` AI Recitation Tutor w/ `HubPracticeBar`), **Library** (`Saved` Bookmarks/drag-reorder folders/Notes, `Goals` read-only daily/Khatam targets linking to **Account & Settings** + interactive 30-Juz grid, `Stats` 7d/30d Insights & 30d Dhikr fetch). **Reminders & Alerts** (including Prayer Audio, Smart Masjid Auto-Silent, and Bedtime Wind-Down) and Linked Devices remain single-owned in **Account & Settings** with legacy redirects (`?tab=hub&section=reminders`, `?tab=hub&section=devices`). |
| **Settings** | `settings` (`?tab=settings` / `?tab=account`) | Avatar / ⌘K | Routed single-column **Account & Settings** overview hub (matching `HubView`) with live Account card, Google Sign-In & Cloud Sync, Account ID copy, drill-down rows under **Personalization & Appearance** for **Profile & Worship** (`?tab=settings&section=profile`), **Appearance & Comfort** (`?tab=settings&section=appearance`), **Reminders & Alerts** (`?tab=settings&section=reminders` — Back returns to Account), and **Health & Wellness** (`?tab=settings&section=health` — private local-only Steps, Hydration, Sleep, Sitting Timer, Heart Rate & Active Calories with Android Health Connect / Apple HealthKit bridges, fasting-aware hydration alerts, and verified Dua/Tasbeeh suggestions), **Connected Devices** (Linked Devices & All-Devices install), combined **Membership, System & Privacy** (Plans, Super Admin when verified, and App Diagnostics), and bottom **Sign Out** with confirmation |
| **Admin** | `admin` | — | Verified Super Admin only (via Account & Settings): `SubscriptionCatalogConsole`, `UserGrantsConsole`, feature flags, AI model settings, maintenance mode |

> **Quick Access**: **AI Scholar (Islamic Q&A)** renders inside the main Header and Sidebar shell (`fullHeight` chat mode, hiding only the mobile bottom tab bar during chat) with a clean workspace toolbar, reachable from the persistent **top-bar `Scholar` shortcut**, **`Hub → Study`**, Command Palette, and hotkey `7`. Features an agentic companion experience: Web Speech API live voice dictation (STT), SpeechSynthesis read-aloud (TTS), searchable Quran scripture & multimodal image/document attachments, Madhhab perspectives (Balanced, Hanafi, Maliki, Shafi'i, Hanbali), and response depths (Standard, Concise, Deep Study).

## 4. Mobile & PWA Deep Links

Configured in `vite.config.ts` and normalized by the pure **Legacy Route Adapter** (`resolveLegacyRoute` in `src/utils/navigationRoutes.ts`):
- Canonical shortcuts: `/?tab=quran`, `/?tab=hadith`, `/?tab=worship`, `/?tab=hub&section=practice`, `/?tab=settings`, `/?tab=scholar`
- All legacy URLs stay supported via smart redirects: `/?tab=account`, `/?tab=read`, `/?tab=read&section=hadith|hifz|tutor`, `/?tab=hifz`, `/?tab=recitation`, `/?tab=scholar`, `/?tab=worship&section=qibla|tasbeeh|fasting|zakat|calendar`, `/?tab=learn&section=lessons|topics|guides|insights|names|khatam|bookmarks`, `/?tab=hub&section=study|practice|library|alerts|saved|goals|stats|reminders`

## 5. Membership & Modular Add-On Model

Managed dynamically via the Super Admin `SubscriptionCatalog` (`/system_config/subscriptions`) with defaults in `src/services/subscriptionCatalogService.ts` and server enforcement in `server/entitlementGuard.ts`:

- **Free Tier**: All sacred core features unlimited offline + metered daily free quotas for AI Scholar (`ai_scholar_qa`) and written AI Recitation Tutor (`ai_recitation_tutor`).
- **Plus Core**: Higher daily AI quotas and optional self-service trial / interactive preview (when enabled by admin).
- **Modular Stackable Add-Ons** (`voice_coach`, `deep_scholar`, `extra_quota`):
  - `voice_coach`: Unlocks `ai_recitation_voice`, `ai_recitation_personas` (all 5 voices), and `ai_recitation_bilingual`. **Strictly required even during trial/preview** to match server enforcement.
  - `deep_scholar`: Unlocks Deep Balagah, Arabic Root & Comparative Fiqh mode in AI Scholar.
  - `extra_quota`: Stacks additional daily allowances for recitation and scholar queries.
- **Note**: External checkout links are HTTPS-validated (`isValidHttpsUrl`) before rendering.

## 6. Key Product Rules & Edge Cases

- **Both banners show simultaneously**: On the Home dashboard, if both an Announcement banner and a Seasonal Reflection banner are active (and not dismissed), both render rather than one hiding the other.
- **Custom Hijri Events vs. Tasks**: Custom entries live inside the Hijri Calendar & Events view under the Worship `calendar` sub-tab. Only items with `category === 'task'` render completion checkboxes; festivals, birthdays, historical milestones, and worship reminders do not.
- **Add Event / Task placement**: Located inside the Hijri calendar card header alongside month pagination buttons.
- **Offline graceful degradation**: AI tabs inform users cleanly when offline and keep all local scripture/worship tabs functional.
- **Verified Islamic dates only**: No invented birth dates are listed for Prophets other than Prophet Muhammad ﷺ. Historical milestones carry explicit `dateConfidence` badges, scholarly notes, and citations, and `historicalMilestones` / `dailyAdhkar` reminders are opt-in (off by default).
- **Forbidden Fasting Days**: Fasting prohibitions on Eid al-Fitr (1 Shawwal), Eid al-Adha (10 Dhul Hijjah), and Days of Tashreeq (11–13 Dhul Hijjah) are clearly surfaced in both the Hijri calendar (`forbidden_fast` filter) and the Fasting & Qada tracker.
- **Sensors & permissions**: Geolocation and microphone are requested only when triggered; Qibla falls back to manual calibration if no magnetometer is present.
