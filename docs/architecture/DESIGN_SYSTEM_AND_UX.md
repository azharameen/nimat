# Design System, Themes & Accessibility

## 1. Visual Philosophy

Nimat - Live with Islam uses an editorial, glare-free reading aesthetic designed around a **60 / 30 / 10 visual ratio** (60% calm canvas, 30% structural surface, 10% emerald & brass accents). All colors, radii, spacing, and typography flow from semantic CSS variables in `src/index.css`.

## 2. Multi-Generational 8-Theme System

Defined in `src/data/themes.ts` and applied via `[data-theme="..."]` in `src/index.css`:

| Theme ID | Label | Polarity | Purpose |
| --- | --- | --- | --- |
| `mushaf` | Mushaf Cream (**Default**) | Light | Warm Madinah Mushaf paper for everyday glare-free reading |
| `light` | Parchment | Light | Crisp daylight study surface |
| `sepia` | Sepia | Light | Aged manuscript warmth for evening/pre-sunset reading |
| `sage` | Sage | Light | Soft botanical tint for calm focus |
| `elder` | Elder Comfort | Light | Elevated contrast & relaxed readability |
| `kids` | Kids | Light | Welcoming palette for younger learners |
| `dark` | Dark | Dark | Comfortable low-light study |
| `oled` | OLED | Dark | True-black energy-saving night reading |

## 3. Semantic Tokens (Use Instead of Hardcoded Colors)

Mapped via `@theme inline` in `src/index.css`:
- Surfaces: `bg-canvas`, `bg-surface`, `bg-subtle`, `bg-elevated`
- Text: `text-ink`, `text-ink-body`, `text-ink-muted`
- Accents: `bg-accent`, `text-accent`, `text-accent-ink`, `text-gold`
- Borders: `border-hairline`, `border-hairline-strong`
- Status: `text-danger`/`border-danger`, `text-warning`/`border-warning`
- Tajweed colors: `--tj-ghunnah`, `--tj-ikhfa`, `--tj-idgham`, `--tj-qalqalah`, `--tj-madd`, `--tj-iqlab`, `--tj-silent`
- Radii: `--ds-radius-sheet` (24px), `--ds-radius-overlay` (16px), `--ds-radius-card` (16px), `--ds-radius-control` (12px), `--ds-radius-inset` (8px)

## 4. Typography & RTL Arabic Discipline

- Display: `--ds-font-display` (`Fraunces`, Georgia, serif)
- UI / Body: `--ds-font-sans` (`Plus Jakarta Sans`, system-ui)
- Uthmani Quranic Arabic: `--ds-font-uthmani` (`Amiri Quran`, `Scheherazade New`)
- IndoPak Arabic: `--ds-font-indopak` (`Noto Nastaliq Urdu`, `Scheherazade New`)
- **Rule**: Always set `dir="rtl"` on Arabic text blocks and use `tabular-nums` on timers, prayer times, dates, quotas, and counters.

## 5. Shared UI Primitives (`src/components/ui/`)

Always prefer shared primitives over raw HTML controls:
- Layout & Surfaces: `PageHeader`, `SectionContainer`, `SurfaceCard`, `MasterDetailLayout`, `SplitStatStrip`, `ScrollArea`
- Form Controls: `Input`, `Select`, `Textarea`, `Switch`, `SettingToggleRow`, `SearchBar` (built with `surface="surface" | "canvas"`, error borders, and mobile-friendly sizing)
- Actions & Feedback: `Button`, `IconButton`, `SegmentedTabs`, `AdaptiveActionToolbar`, `AlertBanner`, `EmptyState`, `SkeletonCard`, `ProgressTrack`, `ToastViewport`, `Tooltip`
- Overlays: `BottomSheet` (mobile sheet + desktop dialog with accessible focus handling)

## 6. Responsive, Overflow & Accessibility Standards

- **Zero horizontal scrollbars**: Apply `min-w-0` on flex/grid containers and card children; use `flex-wrap` or responsive breakpoints (e.g., `xl:grid-cols-6` rather than cramming wide grids at `lg:`).
- **Touch targets**: Minimum `44px × 44px` on mobile (`min-h-[44px] sm:min-h-[36px..40px]`).
- **Labels & ARIA**: Associate every input with `<label htmlFor="...">`, provide `aria-label` on icon-only buttons, `aria-pressed` on toggles, and `role="tablist"` / `aria-selected` on category tabs.
- **No native popups**: Never call `window.alert`, `confirm`, or `window.open`; use `BottomSheet` and `showToast`.
- **Motion**: Wrap with `<MotionConfig>` and reuse tokens from `src/components/ui/motionTokens.ts`.

## 7. Five-Pillar Navigation Shell

- Desktop Sidebar (`DesktopSidebar.tsx`), Tablet Rail (`TabletNavRail.tsx`), and Mobile Bottom Bar (`MobileBottomNav.tsx`) share the exact same 5 pillars in order: **`Home`, `Quran`, `Hadith`, `Worship`, `Hub`** (shortcuts `1`–`5`).
- The hidden mobile `More` drawer is retired: every pillar is directly reachable in a single tap (`grid-cols-5`, ≥ 44px touch targets, unread due-Hifz indicator on `Hub`).
- **`Quran`** and **`Hadith`** open full-bleed with zero sub-bar overhead for maximum vertical scripture reading room.
- **`AppTopBar.tsx`** includes a compact **AI Scholar (Islamic Q&A)** quick shortcut (`Scholar` with icon on `md+`, `44px × 44px` icon button on mobile, hotkey `7`) with an edge-aware `Tooltip`.
- **Standalone Full-Screen AI Scholar**: Opening `AI Scholar` renders a dedicated `h-dvh overflow-hidden` full-screen chat view outside `NavigationShell` with a pinned header, **Smart Back** button (returning to the previous screen, or `Esc`), centered `max-w-3xl` chat column, and pinned safe-area composer ([ADR-0013](../decisions/0013-standalone-ai-scholar-and-layout-polish.md)).
- **Tailored Editorial Desktop Widths**: `NavigationShell` accepts `maxWidthClass` per screen — `Home`/`Admin` (`1280px`), `Quran`/`Hadith` (`1380px`), `Worship` (`1160px`), `Hub` (`1200px`), and `Study`/`Hifz`/`Tutor` (`1120px`).
- **Tooltips & Wording**: The shared `Tooltip` component measures its rendered box in `useLayoutEffect`, clamps to `12px` viewport edges, flips automatically, and wraps cleanly. All navigation and toolbar tooltips use clear everyday English with Arabic terms in parentheses (e.g., `Memorization (Hifz)`, `Recitation Tutor (Tajweed)`, `Focus mode (hide navigation)`).
- **`Hub`** defaults to an **Overview Grid** with an unboxed live summary strip and 2×2 grouped cards (`Study`, `Practice`, `Library`, `Alerts`). **`HubStudyBar`** (`← Hub | Guides | Lessons | Topics | AI Scholar`) and **`HubPracticeBar`** (`← Hub | Hifz | Tutor`) provide compact return and cross-tool switching.
- Verified `Super Admin` stays cleanly tucked inside `AccountSettingsSheet`.
