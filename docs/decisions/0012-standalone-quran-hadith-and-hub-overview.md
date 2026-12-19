# ADR-0012: Standalone Quran & Hadith Pillars and Overview-First Grouped Hub

- **Status**: Accepted
- **Date**: 2026-12-19
- **Supersedes**: [ADR-0011](0011-five-pillar-information-architecture.md)
- **Area**: Product / Architecture / UX

## Context
After adopting the 5-pillar model in ADR-0011 (`Home`, `Read`, `Worship`, `Learn`, `Hub`), user feedback highlighted two clear usability improvements:
1. **Scripture priority**: Both **Quran** and **Hadith** deserve direct, single-tap top-level pillars without an extra `ReadPillarBar` consuming vertical reading space above sacred texts.
2. **Unified companion workspace**: **Hifz (Quran + Hadith)**, **AI Recitation Tutor**, and **Learn** (`Guides`, `Lessons`, `Topics`, `AI Scholar`) belong together inside **Hub**, organized into clear groups with an at-a-glance overview landing screen, while keeping **AI Scholar** effortlessly reachable from a top-bar quick shortcut.

## Decision
1. **Standalone 5-Pillar Order** across Desktop Sidebar, Tablet Rail, and Mobile Bottom Bar:
   - **Home** (`home`, key `1`)
   - **Quran** (`quran`, key `2`) — opens `QuranReader` full-bleed with zero sub-bar overhead.
   - **Hadith** (`hadith`, key `3`) — opens `HadithLibrary` full-bleed with zero sub-bar overhead.
   - **Worship** (`worship`, key `4`) — `Prayer (Times | Qibla)`, `Duas & Dhikr (Tasbeeh | Adhkar | Duas | 99 Names)`, `Fasting & Zakat`, `Calendar`.
   - **Hub** (`hub`, key `5`) — displays the due-Hifz indicator across Sidebar, Tablet Rail, and Mobile Bottom Bar; opens the **Overview-first Hub Grid** (pressing `5` or clicking `Hub` resets back to `overview`).
   - Verified `Super Admin` remains in Account & Settings.
2. **Overview-First Grouped Hub (`src/components/HubView.tsx`)**:
   - Unboxed live summary strip (`Hifz Due`, `Reading Streak`, `Khatam Progress`, `Alerts`).
   - 2×2 grouped cards mapping every migrated feature cleanly:
     - **Study**: Guides (9 multi-madhhab), Lessons, Topics, AI Scholar (`HubStudyBar` with `← Hub`).
     - **Practice**: Hifz Studio (both Quran & Hadith SM-2 cards), AI Recitation Tutor (`HubPracticeBar` with `← Hub` and `dueHifzCount`).
     - **Library**: Saved (Bookmarks, drag-reorder folders, Notes, cloud pagination), Goals (Daily Goal & 30-Juz Khatam), Stats (7d/30d Insights, 30d Dhikr fetch).
     - **Alerts**: Unified Reminders & Notifications (`ReminderCategoriesCard` + master push + prayer lead + Hifz reminder).
3. **Top-Bar AI Scholar Quick Shortcut (`src/components/navigation/AppTopBar.tsx`)**:
   - Adds a compact `Scholar` shortcut (`md+`: icon + label; `<md`: `44px × 44px` icon button) wired directly to `setActiveTab('scholar')`, keeping `isFullHeightView` pinned-composer ergonomics intact.
4. **Zero-Loss Route Adapter & Shortcuts**:
   - Updated `src/utils/navigationRoutes.ts` (`HubGroupId`, `HubSubTab`, `getHubGroupForSubTab`, `resolveLegacyRoute`) so every legacy `?tab=read`, `?tab=learn`, `?tab=hifz`, `?tab=recitation`, `?tab=scholar`, and `?tab=hub&section=...` URL resolves cleanly.
   - Updated hotkeys: `1`–`5` pillars plus `6` Guides, `7` AI Scholar, `8` Recitation Tutor, `9` Hifz Studio.
   - Updated `vite.config.ts` PWA shortcuts (`/?tab=quran`, `/?tab=hadith`, `/?tab=worship`, `/?tab=hub&section=practice`).

## Consequences
- Quran and Hadith open in 1 tap with maximum vertical scripture space and zero extra navigation bar chrome.
- Hub cleanly houses all study, memorization, recitation, personal library, and alert tools without losing a single screen, card type, pagination hook, or theme.
- AI Scholar stays 1 tap away from any pillar via the top bar, hotkey `7`, or Command Palette (`⌘K` / `/`).
- `firestore.rules` remains untouched, and `tests/core.test.ts` covers the new pillar mapping, Hub group mapping, and legacy redirects (12/12 passing).
