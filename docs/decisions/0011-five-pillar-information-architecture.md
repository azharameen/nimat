# ADR-0011: Five-Pillar Information Architecture & Legacy Route Adapter

- **Status**: Superseded by [ADR-0012](0012-standalone-quran-hadith-and-hub-overview.md)
- **Date**: 2026-12-19
- **Area**: Product / Architecture / UX

## Context
As Noor al-Huda grew across Quran, Hadith, Hifz (both Quran & Hadith SM-2 cards), AI Recitation Tutor, Prayer Times, Qibla, Tasbeeh, Adhkar, 42 Masnoon Duas, 99 Names, Fasting/Qada, Zakat, Hijri Calendar, 9 Multi-Madhhab Practice Guides, Daily Lessons, Life Guidance Topics, AI Scholar, Bookmarks/Notes, Khatam Goals, Ibadah Insights, and Reminders, navigation became fragmented across 8+ primary items, a hidden mobile "More" drawer, and duplicated controls (Salah toggles on Home + Worship, reminder toggles in Account Settings + Calendar, 99 Names separated from Duas/Dhikr).

The user approved a cleaner **5-pillar Information Architecture** modeled on best-in-class companions (Islam360, Quranly, Muslim Pro, Quran.com, Tarteel, Pillars) with a hard requirement: **zero feature loss**, **zero broken deep links**, and full consistency across web, desktop, tablet, mobile, PWA, and Capacitor builds.

## Decision
1. **5 Primary Pillars** across Desktop Sidebar, Tablet Rail, and Mobile Bottom Bar (retiring the hidden mobile `More` drawer):
   - **Home** (`home`, key `1`)
   - **Read** (`read`, key `2`) → `Quran | Hadith | Hifz (Quran + Hadith) | Tutor` (`ReadPillarBar`)
   - **Worship** (`worship`, key `3`) → `Prayer (Times | Qibla) | Duas & Dhikr (Tasbeeh | Adhkar | Duas | 99 Names) | Fasting & Zakat (Fasting | Zakat) | Calendar`
   - **Learn** (`learn`, key `4`) → `Guides | Lessons | Topics | AI Scholar` (`LearnPillarBar`)
   - **Hub** (`hub`, key `5`) → `Saved (Bookmarks/Folders/Notes) | Goals (Daily Goal & 30-Juz Khatam) | Stats (7d/30d Insights) | Reminders (Unified Alert Center)`
   - Verified `Super Admin` remains accessible via Account & Settings.
2. **Legacy Route Adapter (`src/utils/navigationRoutes.ts`)**: Keep all legacy `AppTab` IDs (`quran`, `hadith`, `hifz`, `recitation`, `scholar`) valid internally while translating every old or new `?tab=...&section=...` URL deterministically to its canonical 5-pillar destination. Maintain compatibility hotkeys `6` (Guides), `7` (AI Scholar), and `8` (Recitation Tutor).
3. **De-duplication Without Removal**:
   - `AccountSettingsSheet` and `Worship → Calendar` link straight into **`Hub → Reminders`** rather than duplicating notification toggles.
   - `HomeDashboard` displays a compact read-only Salah summary (`X/5 Fard logged`) with a 1-tap jump to `Worship → Prayer`.
   - `AsmaUlHusnaPanel` lives under `Worship → Duas & Dhikr → 99 Names`.
   - `DailyLearningView` focuses on the 3 study views (`Guides`, `Lessons`, `Topics`) while routing legacy calls (`names`, `khatam`, `insights`, `bookmarks`) transparently.
4. **Unified Offline Search Index (`src/utils/unifiedSearchIndex.ts`)**: Expand Command Palette (`⌘K` / `/`) to index bundled Practice Guides (9), Masnoon Duas (42), Daily Adhkar (9), Life Topics (8), Daily Lessons (6), and Verified/Custom Hijri Events (21+) completely offline.

## Consequences
- Every primary destination is visible in a single tap on mobile (`≥ 44px` touch targets, no hidden drawer).
- `DailyLearningView.tsx` dropped from ~1,315 lines to ~315 lines by extracting `AsmaUlHusnaPanel.tsx` and moving personal tracking into `HubView.tsx`.
- All existing PWA shortcuts, push notification URLs, Remote Config banner targets, Hifz Quran+Hadith decks, cloud pagination hooks, drag-reorder folders, 8 themes, and `firestore.rules` remain intact.
- Pure helpers (`navigationRoutes.ts`, `unifiedSearchIndex.ts`) are directly unit-tested in `tests/core.test.ts` (12/12 passing).
