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

### Cross-Platform Token Codegen (Web → TV & Watch)
- `src/data/themes.ts` is the **single source of truth** for all 8 themes across Web/PWA, Desktop, Mobile, Android TV, Wear OS, Apple TV (`tvOS`), and Apple Watch (`watchOS`).
- Run `npm run tokens:generate` (`scripts/generate-design-tokens.ts`) after modifying any theme color to regenerate `NimatDesignTokens.kt` (Android TV & Wear OS) and `NimatDesignTokens.swift` (tvOS & watchOS).
- Run `npm run tokens:check` or `npm test` (`tests/designTokensParity.test.ts`) to verify zero drift, zero hardcoded native palette colors, and unified TV verse copy.

## 3. Semantic Tokens (Use Instead of Hardcoded Colors)

Mapped via `@theme inline` in `src/index.css`:
- Surfaces: `bg-canvas`, `bg-surface`, `bg-subtle`, `bg-elevated`
- Text: `text-ink`, `text-ink-body`, `text-ink-muted`
- Accents: `bg-accent`, `text-accent`, `text-accent-ink`, `text-gold`
- Borders: `border-hairline`, `border-hairline-strong`
- Status: `text-danger`/`bg-danger text-danger-ink`/`border-danger`, `text-warning`/`border-warning`, `text-success`/`border-success`, `text-info`/`border-info`
- Fixed Hero & Qibla Compass accents: `--ds-hero-bg`, `--ds-hero-ink`, `--ds-hero-ink-muted`, `--ds-hero-gold`, `--ds-hero-cta-bg`, `--ds-hero-cta-ink` (`bg-hero-bg`, `text-hero-ink`, `text-hero-ink-muted`, `text-hero-gold`, `bg-hero-cta-bg`, `text-hero-cta-ink`), `--ds-compass-brass`, `--ds-compass-kaaba`
- Semantic z-index layers: `--ds-z-sticky` (10), `--ds-z-bar` (20), `--ds-z-chrome` (30), `--ds-z-dock` (35), `--ds-z-overlay` (40), `--ds-z-sheet` (50), `--ds-z-popover` (70), `--ds-z-tooltip` (80), `--ds-z-toast` (100)
- Tajweed colors: `--tj-ghunnah`, `--tj-ikhfa`, `--tj-idgham`, `--tj-qalqalah`, `--tj-madd`, `--tj-iqlab`, `--tj-silent`
- Radii: `--ds-radius-sheet` (24px), `--ds-radius-overlay` (16px), `--ds-radius-card` (16px), `--ds-radius-control` (12px), `--ds-radius-inset` (8px)

## 4. Typography & RTL Arabic Discipline

- Display: `--ds-font-display` (`Fraunces`, Georgia, serif)
- UI / Body: `--ds-font-sans` (`Plus Jakarta Sans`, system-ui)
- Uthmani Quranic Arabic: `--ds-font-uthmani` (`Amiri Quran`, `Scheherazade New`)
- IndoPak Arabic: `--ds-font-indopak` (`Noto Nastaliq Urdu`, `Scheherazade New`)
- **Semantic Typography Scale (`@layer components` in `src/index.css`)**: `.type-title` (`--ds-text-title`), `.type-body`, `.type-meta` (`--ds-text-meta`, muted ink), and `.type-micro` (`--ds-text-micro` `12px` baseline with `tabular-nums`; scales up under `.elder-comfort`). Raw `text-[9|10|11px]` classes are disallowed across `src/` outside the 5 allowlisted geometric widgets (`IslamicOrnaments`, `DatePicker`, `HijriAndJumuahSection`, `TabletNavRail`, `MobileBottomNav`).
- **Rule**: Always set `dir="rtl"` on Arabic text blocks and use `tabular-nums` on timers, prayer times, dates, quotas, and counters. When pairing `.type-micro` with colored backgrounds or active tabs, include an explicit Tailwind utility ink color (e.g. `text-inherit` or `text-accent`).

## 4b. Adaptive Compact Density

- Controls, compact rows, and table cells scale via adaptive tokens in `src/index.css`: `--ds-control-h`, `--ds-control-h-sm`, `--ds-row-h`, `--ds-row-py`, and `--ds-table-cell-py`.
- **Mobile & Touch (`< 768px` or coarse pointer)**: Enforces comfortable `>= 44px` (`2.75rem`) minimum targets across interactive controls and rows.
- **Desktop Fine Pointer (`@media (min-width: 768px) and (pointer: fine)`)**: Automatically tightens desktop controls (`36px` / `32px`), compact rows (`38px`), and table density for high-information readability.
- **Elder Comfort (`.elder-comfort`)**: Overrides desktop tightening upward (`--ds-text-micro: 0.75rem`, `--ds-control-h: 2.75rem`, `--ds-row-h: 3.25rem`).

## 5. Shared UI Primitives (`src/components/ui/`)

`src/components/ui/Primitives.tsx` acts as a clean re-export barrel over modular files (`LayoutPrimitives.tsx`, `ControlPrimitives.tsx`, `FeedbackPrimitives.tsx`), alongside `DataTable.tsx`, `DataAndActions.tsx`, `DisplayPrimitives.tsx`, and `forms/`:
- Layout, Compact Rows & Disclosure: `PageHeader`, `SectionContainer`, `SectionHeading`, `SurfaceCard`, `MasterDetailLayout`, `SplitStatStrip`, `ScrollArea`, `Stack`, `Cluster`, `RowList`, `SettingRow`, `KeyValueRow`, `MetaLine`, `Disclosure`, `DataTable` / `DataTableSection`
- Form Controls (`src/components/ui/forms/`, helpers in `src/utils/formControls.ts`):
  - Structure: `FormField` (label, required/optional, meta, hint, icon+text error, charCount/maxLength), `FormSection`, `FormGrid`
  - Text & Search: `Input`, `Textarea`, `SearchBar` (`surface="surface" | "canvas"`, `fieldSize="sm" | "md"`, hover/focus/invalid hairline states)
  - Selection: `Select` (adaptive viewport-clamped popover on desktop `>= 768px`, swipe-to-dismiss `BottomSheet` on mobile `< 768px`; supports `surface="surface" | "canvas" | "inverse"`, structured `options` and legacy `<option>`/`<optgroup>` children, auto-search when `> 8` items, full keyboard nav), `Checkbox` (`plain` / `card`, indeterminate state), `RadioGroup` (`plain` / `card`, roving arrow-key focus), `Switch`, `SettingToggleRow`
  - Numeric & Range: `NumberInput` (`−`/`+` steppers with hold-to-step repeat, min/max clamping, decimal precision, prefix/suffix, `hideSteppers`, `tabular-nums`), `Slider` (filled emerald track, live floating tooltip on hover/focus/drag, optional `marks`, accessible range overlay)
  - Date, Time & Color: `DatePicker` (42-cell Gregorian calendar grid with optional offline Hijri subtitles powered by `getHijriDate`, min/max bounds, `Today`/`Clear`), `TimePicker` (`12h`/`24h`, hour/minute steppers, AM/PM toggle, `:00`/`:15`/`:30`/`:45` presets), `ColorSwatchPicker` (`DEFAULT_NIMAT_SWATCHES`, contrast-aware checks, validated hex input)
  - Adaptive Overlay Core: `PopoverSurface` (shared portal popover + mobile `BottomSheet` shell with `surface` and `scrollable` options)
  - Rule: Avoid raw `<select>`, `<table>`, `<a>`, `type="range"`, `type="date"`, `type="time"`, `type="color"`, `type="checkbox"`, `type="radio"`, or `type="number"` outside `src/components/ui/` (the borderless auto-grow chat composer in `AIScholarView.tsx` is the single intentional exception). Use `LinkButton`, `InteractiveRow href`, and `DataTable` instead of raw `<a>` and `<table>`.
- Actions, Data Display & Feedback: `Button` (`primary` | `secondary` | `ghost` | `accent-subtle` | `warning-subtle` | `danger` | `danger-subtle`; `size="sm" | "md" | "lg" | "tile"`), `ButtonGroup` / `ButtonGroupItem`, `IconButton` (`size="sm" | "md"`), `LinkButton`, `CopyButton`, `Badge` (`neutral` | `accent` | `success` | `info` | `gold` | `warning` | `danger`), `FilterChip` (`aria-pressed`, optional `icon`/`count`, `>= 44px` mobile target), `CardHeader`, `InteractiveRow` (button or safe `href` link row), `Item`, `Tabs` (`TabsList` / `TabsTrigger` / `TabsContent`, `underline` & `segmented`), `SegmentedTabs`, `Collapsible` / `Accordion` / `AccordionItem`, `Command` kit (`CommandInput` / `CommandList` / `CommandGroup` / `CommandItem` / `CommandEmpty` / `CommandSeparator` / `CommandShortcut`), `KeyboardShortcut` / `Kbd` / `KbdGroup` (standard tactile keycap component with platform adaptation `⌘` ↔ `Ctrl`, device-adaptive hiding on mobile touchscreens, and desktop/fine-pointer gating), `Breadcrumb`, `Stepper`, `Spinner`, `StatusDot` (live-only pulse), `Shimmer` / `ShimmerText` (reduced-motion safe), `AdaptiveActionToolbar`, `AlertBanner`, `EmptyState`, `SkeletonCard`, `SkeletonLines` (`.ds-shimmer`), `ProgressTrack`, `ToastViewport`, `Tooltip`
- Adaptive Action Overlays: `PopoverSurface`, `DropdownMenu` (`DropdownMenuItem` / `DropdownMenuLabel` / `DropdownMenuSeparator`, portal popover on desktop ↔ swipe `BottomSheet` on mobile), `BottomSheet`, `ConfirmSheet`
- Reusable Domain-Pure AI Elements (`src/components/ui/ai/`): `ChatContainer`, `ChatScrollToBottom`, `ChatMessage`, `ChatBubble` (`editorial` | `user`), `ChatMessageHeader`, `ChatMessageActions`, `ChatMessageAction`, `PromptGrid`, `PromptGridItem`, `FollowUpList`, `StreamingStatus`, `CitationMarker`, `SourcesPanel`, `PromptComposer` (`PromptComposerAttachments`, `PromptComposerTextarea`, `PromptComposerToolbar`)

## 6. Responsive, Overflow & Accessibility Standards

- **Zero horizontal scrollbars**: Apply `min-w-0` on flex/grid containers and card children; use `flex-wrap` or responsive breakpoints (e.g., `xl:grid-cols-6` rather than cramming wide grids at `lg:`).
- **Touch targets**: Minimum `44px × 44px` on mobile/coarse pointers (`min-h-[var(--ds-control-h)]`), adapting cleanly to compact desktop heights under fine pointers.
- **Labels & ARIA**: Associate every input with `<label htmlFor="...">`, provide `aria-label` on icon-only buttons, `aria-pressed` on toggles, and `role="tablist"` / `aria-selected` on category tabs.
- **No native popups**: Never call `window.alert`, `confirm`, or `window.open`; use `BottomSheet`, `LinkButton` (`isValidHttpsUrl`), and `showToast`.
- **Motion**: Wrap with `<MotionConfig>` and reuse tokens from `src/components/ui/motionTokens.ts`.
- **Automated Design System, Contrast & Browser Visual Guards**: `tests/themeContrast.test.ts` statically enforces WCAG AA contrast across all 8 themes (`>= 4.5:1` for core ink, accent, danger-ink/danger, and status tokens; `>= 3.0:1` for gold accents), hero token contrast, strict `--ds-z-*` layer ordering, adaptive density / `.elder-comfort` / `.type-*` tokens, `SurfaceCard` cascade safety, zero `!important` utility hacks or hardcoded sidebar pixel offsets, zero raw `<a>`/`<table>`/`<dialog>` outside `src/components/ui/`, bounded sub-12px typography exceptions, UI primitive domain purity (`src/components/ui/` free of `services/` and `context/AppContext`), barrel parity, and zero raw Tailwind palette leaks or arbitrary `z-[N]` literals. Static legal pages (`public/privacy.html`, `public/terms.html`, `public/delete-account.html`) share Mushaf Cream light tokens + Night Sanctuary `prefers-color-scheme: dark` tokens. Additionally, `npm run test:visual` (`tests/browser/visualRegression.ts`) drives headless Chromium across all 8 themes, desktop (`1280×800`) and mobile (`390×844`) 5-pillar viewports, RTL Arabic rendering, live computed contrast, unclipped `SegmentedTabs`, and `>= 44px` touch targets.

## 7. Five-Pillar Navigation Shell

- Desktop Sidebar (`DesktopSidebar.tsx`), Tablet Rail (`TabletNavRail.tsx`), and Mobile Bottom Bar (`MobileBottomNav.tsx`) share the exact same clean 5 pillars in order: **`Home`, `Quran`, `Hadith`, `Worship`, `Hub`** (shortcuts `1`–`5`), keeping the sidebar chrome uncluttered with zero extra sidebar buttons or footer settings button.
- The hidden mobile `More` drawer is retired: every pillar is directly reachable in a single tap (`grid-cols-5`, ≥ 44px touch targets, unread due-Hifz indicator on `Hub`).
- **`Quran`** and **`Hadith`** open full-bleed with zero sub-bar overhead for maximum vertical scripture reading room.
- **`AppTopBar.tsx`** includes a compact **AI Scholar (Islamic Q&A)** quick shortcut (`Scholar` with icon on `md+`, `44px × 44px` icon button on mobile, hotkey `7`) and the profile **Avatar** linking directly to the routed **`AccountSettingsPage`** (`?tab=settings`), both with edge-aware `Tooltip`s.
- **In-Shell Full-Height AI Scholar & Routed Account Settings**: Opening `AI Scholar` renders `AIScholarView` *inside* `NavigationShell` using `fullHeight` (`h-dvh overflow-hidden`) and `hideMobileNav` (keeping Header + Sidebar visible on desktop/tablet while giving mobile an unobstructed bottom composer), paired with clean header toolbars without intrusive in-header back buttons (`Esc` and browser back navigate seamlessly). Opening **Account & Settings** routes to a clean single-column `AccountSettingsPage` (`max-w-3xl`) using `PageHeader` (matching `HubView`) with no nested sidebar:
  - The Account overview shows identity/sync card, **Personalization & Appearance** drill-down rows (**Profile & Worship**, **Appearance & Comfort**, **Reminders & Alerts**, and **Health & Wellness**), **Connected Devices** (**Linked Devices & Sync** and **Get Nimat on All Devices**), combined **Membership, System & Privacy** (Plans, Super Admin when verified, and App Diagnostics), and a bottom **Sign Out** button with a `BottomSheet` confirmation dialog.
  - Selecting **Profile & Worship**, **Appearance & Comfort**, **Reminders & Alerts**, or **Health & Wellness** opens a dedicated sub-page (`?tab=settings&section=profile|appearance|reminders|health`) with a `← Account` Back button (`Esc` and browser Back step back to the overview before exiting Account). ([ADR-0017](../decisions/0017-in-shell-account-settings-and-ai-scholar.md)).
- **Tailored Editorial Desktop Widths**: `NavigationShell` accepts `maxWidthClass` per screen — `Home`/`Admin` (`1280px`), `Quran`/`Hadith` (`1380px`), `Worship` (`1160px`), `Hub` (`1200px`), `Study`/`Hifz`/`Tutor`/`Settings` (`1120px`), and `AI Scholar` (`1180px` full-height flex workspace with centered `max-w-3xl` chat column).
- **Tooltips & Wording**: The shared `Tooltip` component measures its rendered box in `useLayoutEffect`, clamps to `12px` viewport edges, flips automatically, and wraps cleanly. All navigation and toolbar tooltips use clear everyday English with Arabic terms in parentheses (e.g., `Memorization (Hifz)`, `Recitation Tutor (Tajweed)`, `Focus mode (hide navigation)`).
- **`Hub`** defaults to a focused **Overview Grid** presenting a balanced 3-group launchpad (`Study`, `Practice`, `Library`) with live counts inline on each row (`RowList framed` with `variant="flush"` items, `rounded-[var(--ds-radius-control)]`, surface background, and hairline dividers) and no redundant overview KPI card. Alerts and linked devices are consolidated in Account & Settings with the same framed group architecture, while **`HubStudyBar`** (`← Hub | Guides | Lessons | Topics | AI Scholar`) and **`HubPracticeBar`** (`← Hub | Hifz | Tutor`) provide compact return and cross-tool switching.
- **Shared Live Hooks & Companion Components**: `useLivePrayerContext` (live clock, prayer schedule, Hijri date, Ramadan/disliked windows, and `subscribeMasjidVaultChanges` pub/sub) and `useSanctuaryProgress` (shared goal/streak/Khatam/Hifz/saved counts) feed `HomePersonalCompanion` (powered by pure `src/utils/companionStream.ts` with sticky Current & Next Prayer + compact Daily Study on left and collapsible Earlier/Now/Coming Up bands on right), `HomeProgressStrip` (full-width adaptive 1/2/4-column `SurfaceCard` strip for Reading Streak, Khatam Planner, Hifz Studio, and Today's Tasbeeh), `WorshipView`, and `HubView` without duplicating timers, derivations, or Salah checkboxes. Both Home components strictly compose shared UI primitives (`SurfaceCard`, `CardHeader`, `AlertBanner`, `MetaLine`, `RowList`, `InteractiveRow`, `Collapsible`, `FilterChip`, `ProgressTrack`, `Cluster`, `Button`). `MasjidQuietQuickButton` lives under `src/components/worship/` to keep `src/components/ui/` domain-pure.
- Verified `Super Admin` stays cleanly tucked inside `AccountSettingsPage`.
