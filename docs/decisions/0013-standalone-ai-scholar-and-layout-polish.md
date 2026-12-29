# ADR-0013: Standalone Full-Screen AI Scholar, Scroll Restoration & Edge-Aware Plain-English Tooltips

- **Status**: Superseded by [ADR-0017](0017-in-shell-account-settings-and-ai-scholar.md) (originally refined [ADR-0012](0012-standalone-quran-hadith-and-hub-overview.md))
- **Date**: 2026-12-19
- **Area**: Product / Architecture / UX

## Context
After adopting the 5-pillar navigation (`Home`, `Quran`, `Hadith`, `Worship`, `Hub`) in ADR-0012, three usability gaps remained:
1. **AI Scholar felt cramped inside Hub**: As a conversational chat workspace, rendering `AIScholarView` below `AppTopBar` and `HubStudyBar` compressed vertical reading space and made navigating back ambiguous.
2. **Subtle downward auto-scroll on screen loads & switches**: Multiple screens scrolled slightly below `y = 0` due to `bottomRef.current?.scrollIntoView()` firing on mount in `AIScholarView`, `min-h-dvh` instead of `h-dvh overflow-hidden` in full-height shell mode, `autoFocus` scrolling the page-jump input in `MushafBookView`, browser default `scrollRestoration: 'auto'`, and sub-tab switches inside `HubView`, `WorshipView`, and `DailyLearningView` not resetting scroll.
3. **Tooltip clipping & terse labels**: The legacy `Tooltip` used `whitespace-nowrap` with naive positioning, clipping right-edge top-bar tooltips (such as the Scholar and Account buttons) off-screen, while several controls used native `title=` attributes or unexplained Arabic jargon.

## Decision
1. **Dedicated Full-Screen AI Scholar Page with Smart Back**
   - Render `AIScholarView` standalone outside `NavigationShell` (no sidebar, bottom nav, or `HubStudyBar`), locked to `h-dvh overflow-hidden flex flex-col`.
   - Include a pinned header bar with a **Smart Back** button returning to `previousTab` (the last non-`scholar` `AppTab`, defaulting to `home`) and `Esc` shortcut support (blurs active input first, closes overlays first, then navigates back).
   - Keep the conversation column centered at `max-w-3xl` with a pinned safe-area bottom composer and a non-fatwa citation disclaimer.
   - Keep `AI Scholar` reachable from the persistent top-bar shortcut (desktop & mobile), `Hub → Study`, Command Palette, and hotkey `7`.

2. **Deterministic Scroll Hygiene Across All Screens**
   - Set `window.history.scrollRestoration = 'manual'` on mount in `App.tsx` and reset `window.scrollTo({ top: 0, behavior: 'instant' })`, `documentElement.scrollTop`, and `body.scrollTop` via `useLayoutEffect` on `activeTab` changes.
   - Switch `NavigationShell` `fullHeight` mode to `h-dvh overflow-hidden`.
   - In `AIScholarView`, scroll only the internal `threadScrollRef` container (never `window`), smoothly only when new messages are appended or pinned during streaming near bottom.
   - Replace `autoFocus` in `MushafBookView` with `requestAnimationFrame(() => input.focus({ preventScroll: true }))`.
   - Add guarded `didMountSectionRef` scroll-to-top resets on sub-tab switches in `HubView`, `WorshipView`, and `DailyLearningView`.

3. **Tailored Editorial Desktop Widths**
   - Parameterize `NavigationShell` via `maxWidthClass`: `Home`/`Admin` (`max-w-[1280px]`), `Quran`/`Hadith` (`max-w-[1380px]`), `Worship` (`max-w-[1160px]`), `Hub` (`max-w-[1200px]`), `Study`/`Hifz`/`Tutor` (`max-w-[1120px]`), and standalone `AI Scholar` (`max-w-3xl` centered thread inside full-bleed `h-dvh`).
   - Remove redundant inner horizontal padding in `RecitationTutorView` to prevent double gutters inside `<main>`.

4. **Edge-Aware Tooltips & Everyday English + Arabic Wording**
   - Measure rendered tooltip dimensions in `useLayoutEffect`, clamp within `12px` viewport margins, flip sides automatically, wrap cleanly (`max-w-[min(280px,calc(100vw-24px))]`), elevate to `z-index: 80`, and dismiss on Escape/scroll/resize.
   - Upgrade native `title=` attributes in `AppTopBar`, `DesktopSidebar`, `TabletNavRail`, `PillarSubNav`, `QuranReaderToolbar`, `HadithLibrary`, and `HubView` drag handles to the shared `Tooltip` component.
   - Standardize tooltip and label copy to clear everyday English with Arabic terms in parentheses (e.g., `Ask AI Scholar (Islamic Q&A)`, `Memorization (Hifz)`, `Focus mode (hide navigation)`, `Recitation Tutor (Tajweed)`).

## Consequences
- **Positive**: AI Scholar provides a distraction-free, chat-native experience on mobile and desktop with reliable Back navigation; pages open strictly at the top with zero unwanted jump; right-edge tooltips never clip; non-Arabic readers understand every control immediately.
- **Neutral**: `HubStudyBar` retains the `AI Scholar` tab as a launcher into the standalone full-screen route (Smart Back returns cleanly to Study/Hub).
- **Guardrails Preserved**: Zero feature loss, no changes to `firestore.rules`, database schemas, server AI routes, offline-first sacred core, or all 8 themes.
