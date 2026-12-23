# ADR-0017: Routed Account Settings Page & In-Shell AI Scholar Workspace

- **Status**: Accepted (supersedes the standalone AI Scholar layout choice in [ADR-0013](0013-standalone-ai-scholar-and-layout-polish.md))
- **Date**: 2026-12-22
- **Decision Area**: Product | Architecture | UX

## Context
Previously, opening **Account & Settings** launched a slide-over `BottomSheet` modal (`AccountSettingsSheet`), and opening **AI Scholar** exited `NavigationShell` completely into an isolated `h-dvh` layout without the sticky Top Bar or Desktop Sidebar. This created three UX friction points:
1. Opening secondary dialogs (Membership comparison or Platform downloads) from Account & Settings stacked sheets on top of sheets and compressed desktop settings into a narrow modal column.
2. There was no shareable or browser-back-navigable route (`?tab=settings` / `?tab=account`) for Account & Settings.
3. AI Scholar looked disconnected from the primary navigation shell on desktop and tablet because it lacked the sidebar and app top bar.

## Decision
1. **Routed `AccountSettingsPage` (`?tab=settings`, alias `?tab=account`) inside `NavigationShell`**:
   - Retired `AccountSettingsSheet` in favor of a two-column (`lg:grid-cols-12`, `max-w-[1120px]`) page inside `<NavigationShell>`, keeping Top Bar, Sidebar, Tablet Rail, and Mobile Bottom Nav accessible.
   - Wired top-bar avatar click and Command Palette (`⌘K`) `"Account & Settings"` action to route to `'settings'` (leaving the Sidebar and Tablet Rail dedicated strictly to the 5 core pillars).
   - Removed the redundant in-header `← Back` button in favor of clean title/metadata headers, while keyboard `Esc` and browser back navigate seamlessly.
2. **In-Shell Full-Height AI Scholar Workspace (`?tab=scholar`)**:
   - Removed the detached outer render path in `App.tsx`; `AIScholarView` now renders inside `NavigationShell` with `fullHeight={true}` (`h-dvh overflow-hidden flex flex-col`) so Top Bar and Sidebar remain visible while scroll stays isolated inside `threadScrollRef`.
   - Replaced duplicate app header and in-header back button inside `AIScholarView` with a slim single-row workspace toolbar (`AI Scholar · Islamic Q&A`, quota status button, `New Chat`).
   - Kept the sidebar strictly focused on the 5 core pillars; AI Scholar is readily opened via the Top Bar quick button, Command Palette (`⌘K`), or Hub.
   - Suppressed `MobileBottomNav` (`hideMobileNav={true}`) only during AI Scholar chat on mobile `< 768px` so the pinned bottom message composer rests directly above the safe bottom edge without bottom-bar overlap.
3. **Browser History Synchronization & Non-Looping Back Stack**:
   - Synchronized tab changes to URL query strings (`buildUrlForAppTab`) with `popstate` support and bounded `pushNavigationHistory`/`popNavigationHistory` helpers so in-app Back, `Esc`, browser Back/Forward, and Capacitor Back stay consistent without looping between `settings` and `scholar`.

## Alternatives Considered
1. **Keep Account Settings in `BottomSheet` and only add URL hash triggers**: Rejected because nested sheets and cramped desktop forms still remained.
2. **Render AI Scholar inside normal document-scroll `NavigationShell`**: Rejected because losing viewport-locked `h-dvh` breaks sticky bottom chat composition and causes double scrollbars.

## Consequences
- **Positive**: Desktop and tablet gain continuous Header + Sidebar context across both Account & Settings and AI Scholar; settings get clean 2-column breathing room and direct URL routing; mobile AI Scholar keeps full composer ergonomics.
- **Negative / Trade-offs**: Scroll hygiene rules (`flex-1 min-h-0 flex flex-col overflow-hidden`) must remain intact across `App.tsx` -> `NavigationShell` -> `AIScholarView` so thread scrolling never leaks to the outer document.
- **Verification**: Enforced via unit tests in `tests/core.test.ts`, `npm run lint` (`tsc --noEmit`), and `npm run build`.

## Related Docs
- [ADR-0013 (Superseded)](0013-standalone-ai-scholar-and-layout-polish.md)
- [Design System & UX](../architecture/DESIGN_SYSTEM_AND_UX.md)
- [Product & Features](../product/PRODUCT_AND_FEATURES.md)
