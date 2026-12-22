# Tech Debt & Roadmap

This living document tracks known structural debt, testing gaps, security/dependency advisories, and prioritized future improvements for **Noor al-Huda**. Update this file whenever debt is introduced or paid down.

## 1. Oversized Modules (Decomposition Candidates)

Line counts recorded during the 2026-12-18 audit. Do **not** perform risky big-bang rewrites; decompose incrementally when editing these areas using [ADR-0008](../decisions/0008-pure-domain-helpers-for-testability.md).

| File | Lines | Recommended Extraction Strategy |
| --- | ---: | --- |
| `src/context/AppContext.tsx` | 1,039 (down from 2,394) | `ToastContext`, `NavigationContext`, `ModalContext`, `useAppPreferencesSlice` (242), `useAppStudyLibrarySlice` (447), `useAppWorshipAndProgressSlice`, `AppActionsContext` (`useAppActions`), & `AppPreferencesContext` (`useAppPreferences`) extracted behind unchanged `useApp()` facade |
| `src/services/syncRepository.ts` | 1,159 (down from 2,392) | Pure sanitizers (`src/utils/syncStateSanitizers.ts`, 393), merge helpers (`src/utils/syncMergeHelpers.ts`, 394), local storage/defaults/pagination (`src/services/localStateStorage.ts`, 406), & linked device cloud registry (`src/services/linkedDevicesSync.ts`, 309) extracted with full re-exports |
| `src/components/recitation/RecitationCoachPanel.tsx` | 1,056 (down from 1,414) | `RecitationFeedbackReport` (191), `RecitationVoiceSettingsPanel` (119), & `RecitationScripturePlate` (181) extracted; Mushaf Peek & Pace unified with `FilterChip` |
| `src/components/QuranReader.tsx` | 1,255 (down from 1,349) | `QuranAyahActionSheet` (134) extracted; future option: extract audio-range controller hook |
| `src/components/HifzStudio.tsx` | 1,181 (down from 1,332) | `HifzRecallRatingBar` (83) & `HifzAddCardSheet` (157) extracted; `src/services/sm2.ts` already extracted & unit-tested |
| `src/services/subscriptionCatalogService.ts` | 751 (down from 1,321) | Pure entitlement evaluation delegated to `src/shared/entitlementPolicy.ts`; catalog defaults, benchmarks, & currency presets extracted to `src/data/subscriptionCatalogDefaults.ts` (384) with full re-exports |
| `src/components/HubView.tsx` | 978 (down from 1,434) | `HubGoalsSection` (147), `HubStatsSection` (184), and `HubRemindersSection` (153) extracted; Overview rows unified with `InteractiveRow` (`flush`) |
| `src/components/DailyLearningView.tsx` | 327 (down from 1,315) | Slimmed to `Guides`, `Lessons`, and `Topics`; 99 Names extracted to `AsmaUlHusnaPanel.tsx` (108) |
| `server.ts` | 132 (down from ~1,405) | Fully slimmed to Express bootstrap & router registration: `server/middleware/security.ts`, `server/ai/geminiHelpers.ts`, `server/ai/clientsAndAuth.ts` (174), `server/routes/healthAndAdmin.ts`, `server/routes/aiScholar.ts` (335), `server/routes/aiRecitation.ts` (488), & `server/tvPairing.ts` |
| `src/components/WorshipView.tsx` | 901 (down from 1,463) | `QiblaCompassPanel` and `TasbeehAndAdhkarPanel` extracted; raw labels, cards, & chips migrated to `FormField` / `SurfaceCard` / `FilterChip` |
| `src/components/recitation/SubscriptionPlansView.tsx` | 910 (down from 1,260) | `SubscriptionAddonBuilder` (251) and `SubscriptionComparisonTables` (188) extracted; language & builder chips unified with `FilterChip` |
| `src/components/quran/MushafBookView.tsx` | 838 (down from 1,250) | `SingleMushafPageCard` extracted to `MushafPageCard.tsx` (386); pure pagination/window/swipe math extracted to `src/utils/mushafPagination.ts` (102, tested in `tests/mushafPagination.test.ts`) |
| `server/entitlementGuard.ts` | 831 (down from 1,062) | Policy evaluation delegated to `src/shared/entitlementPolicy.ts`; RS256 verifier extracted to `server/auth/firebaseTokenVerifier.ts` (159) & Firestore REST decoder/reader extracted to `server/entitlements/firestoreRestAdapter.ts` (93, tested in `tests/serverAuthHelpers.test.ts`) |
| `src/components/HomeDashboard.tsx` | 770 (down from 1,050) | `HomeHeroSection`, `HomeDailyReflectionSection` (197), & `HomeStudyTrioSection` (110) extracted; presets/quick-tools/dismiss unified with `FilterChip`/`Button`/`IconButton` |

## 2. Testing Gaps
- **No isolated React DOM component unit tests**: Current `npm test` (`npx tsx --test tests/*.test.ts`, **77 tests** across pure helpers, shared policy, CSS token/contrast/density invariants, UI hygiene/purity guards, Mushaf pagination, Command Palette search, sync merges, and server auth helpers) verifies deterministic logic without rendering React in JSDOM.
- **PWA offline reload / authenticated flows**: `npm run test:visual` (`tests/browser/visualRegression.ts`) now verifies live headless Chromium rendering across all 8 themes (`mushaf`–`oled`), computed WCAG AA contrast, adaptive density (`--ds-control-h`, `--ds-row-h`, `.elder-comfort`), desktop (`1280×800`) & mobile (`390×844`) 5-pillar zero overflow, unclipped `SegmentedTabs`, `>= 44px` mobile targets, Command Palette, and RTL Arabic `dir="rtl"` (**20/20 checks**, `0 pageerror`s). Offline Service Worker cache reload and signed-in CRUD flows remain optional E2E follow-ups.
- **Resolved flaky test (`server/tvPairing.ts:24`)**: Removed `'L'` from `UNAMBIGUOUS_CODE_CHARS` so codes never contain `[01OIL]` (`1,000/1,000` clean; `tests/core.test.ts:1009` passes deterministically **77/77**).
- **Completed**: Pure Node unit tests added for `src/shared/entitlementPolicy.ts`, `src/utils/syncStateSanitizers.ts`, `src/utils/syncMergeHelpers.ts`, `src/utils/mushafPagination.ts`, `src/utils/commandPaletteSearch.ts`, and `server/auth` + `server/entitlements` adapters, plus Playwright multi-theme/RTL browser suite (`npm run test:visual`).

## 3. Configuration & Security Maintenance Notes
- **`SUPER_ADMIN_EMAIL` 2-location sync**: Unified in TS via `src/shared/entitlementPolicy.ts` (re-exported by both client and server), with `firestore.rules:30` kept in sync separately because Firestore rules cannot import TypeScript.
- **Transitive dev/CLI audit advisories**: `bun audit` reports **4 moderate** advisories in transitive build/CLI dependencies (`glob`, `minimatch` via `@capacitor/cli`, `vite-plugin-pwa`, and `eslint`). These do not execute in production runtime, but should be upgraded carefully when compatible major/minor releases arrive.

## 4. Prioritized Roadmap

### Near-Term (Optional Further Incremental Polish)
1. Optional further raw `<button>` unification across remaining domain-specific interactive controls (currently 186 total outside `ui/`, largely Quran word buttons, calendars, rosettes, and custom triggers).
2. Optional Service Worker offline-reload & signed-in CRUD browser E2E checks extending `tests/browser/visualRegression.ts`.

### Completed (2026-12-22 — Full Design System & Architecture Roadmap, Waves 1–7 + Slices 1–6 + Multi-Theme Visual Suite)
1. **TV Pairing Determinism & Declarative TTL Config (Slice 6)**: Removed `'L'` from `UNAMBIGUOUS_CODE_CHARS` in `server/tvPairing.ts:24` (**68/68** deterministic tests); added declarative TTL `fieldOverrides` (`expireAt`, `"ttl": true, "indexes": []`) for `tv_pairings` and `tv_pairing_codes` in `firestore.indexes.json` (ready for `firebase deploy --only firestore:indexes`).
2. **Sync & Catalog Service Decomposition (Slice 6)**: Extracted `src/services/localStateStorage.ts` (406) and `src/services/linkedDevicesSync.ts` (309) from `src/services/syncRepository.ts` (1,780 → **1,159**); extracted `src/data/subscriptionCatalogDefaults.ts` (384) from `src/services/subscriptionCatalogService.ts` (1,106 → **751**), preserving all re-exports.
3. **Design System Tokens & Hygiene**: Added `--ds-success`, `--ds-info`, hero/compass tokens, `--color-accent-soft`, and semantic `--ds-z-*` layer scale in `src/index.css`; removed all hardcoded hex, raw palette leaks, and **all raw Tailwind `z-10`–`z-50` classes** (0 remaining).
4. **Shared Primitives & Dialog Unification**: Added `Badge`, `FilterChip`, `ConfirmSheet`, `CardHeader`, `InteractiveRow` (`card`/`flush`), `DisplayPrimitives`, and `Button` `danger`/`danger-subtle` variants; migrated **100% of raw `<label>`, `<select>`, `<kbd>`, and custom `role="dialog"` elements** outside `src/components/ui/` (0 remaining); unified `ThemePickerPopover` and `WordMeaningPopover` onto `PopoverSurface`; reduced raw `rounded-[var(--ds-radius-card)]` outside `ui/` to **16 intentional non-card containers**.
5. **Domain-Free `ui/forms/` & `SurfaceCard` Cascade Fixes**: Decoupled `DatePicker.tsx` from `services/hijriCalendar`; added `SurfaceCard` `tone="custom"` and fixed 30+ Tailwind v4 cascade collisions (guarded by `tests/themeContrast.test.ts`).
6. **State & Sync Decomposition**: Extracted `ToastContext`, `NavigationContext`, `ModalContext`, `useAppPreferencesSlice` (242), and `useAppStudyLibrarySlice` (447) from `AppContext.tsx` (2,394 → **1,867**); extracted `src/utils/syncStateSanitizers.ts` (393) and `src/utils/syncMergeHelpers.ts` (394) from `syncRepository.ts` (2,392 → **1,779**).
7. **Reader, Mushaf, Coach & Hifz Decomposition**: Extracted `MushafPageCard.tsx` (386) + `src/utils/mushafPagination.ts` (102) from `MushafBookView.tsx` (1,250 → **838**); `RecitationVoiceSettingsPanel.tsx` (119), `RecitationScripturePlate.tsx` (181), & `RecitationFeedbackReport` from `RecitationCoachPanel.tsx` (1,414 → **1,056**); `HifzAddCardSheet.tsx` (157) & `HifzRecallRatingBar` from `HifzStudio.tsx` (1,332 → **1,181**); `QuranAyahActionSheet.tsx` (134) from `QuranReader.tsx` (1,349 → **1,255**).
8. **Server Modularization**: Slimmed `server.ts` (~1,405 → **132**) into `server/middleware/security.ts`, `server/ai/geminiHelpers.ts`, `server/ai/clientsAndAuth.ts` (174), `server/routes/healthAndAdmin.ts`, `server/routes/aiScholar.ts` (335), and `server/routes/aiRecitation.ts` (488); split `server/entitlementGuard.ts` (1,062 → **831**) into `server/auth/firebaseTokenVerifier.ts` (159) and `server/entitlements/firestoreRestAdapter.ts` (93).
9. **Automated Tests & Static Guards**: **77 pure Node tests** across `tests/*.test.ts` covering theme contrast/hygiene/dialog/cascade/density/sub-12px/UI-purity/barrel guards, shared entitlement policy, SM-2/Hijri/Gemini helpers, Command Palette search, sync sanitizers, sync merge helpers, Mushaf pagination/RTL swipe math, and server auth/Firestore REST decoding.
10. **Design System v2, Adaptive Compactness & Context/Module Decomposition**:
    - Replaced ~241 sub-12px text literals with semantic `.type-title` / `.type-body` / `.type-meta` / `.type-micro` scale across `src/index.css` and ~80 components (only 6 documented geometric exceptions across 5 allowlisted files, statically guarded).
    - Added fine-pointer desktop compaction tokens (`--ds-control-h*`, `--ds-row-h`, `--ds-table-cell-py`) while preserving `>= 44px` mobile touch targets and `.elder-comfort` floor scaling.
    - Split `Primitives.tsx` into `LayoutPrimitives.tsx`, `ControlPrimitives.tsx`, `FeedbackPrimitives.tsx`, plus `DataTable.tsx`, adding compact `SettingRow`, `KeyValueRow`, `RowList`, `SectionHeading`, `MetaLine`, `Disclosure`, `LinkButton`, `Stack`, and `Cluster`; migrated all raw `<a>` and `<table>` tags outside `ui/`.
    - Split `src/types/app.ts` into 5 domain modules (`entitlements`, `navigation`, `platforms`, `quran`, `worship`) and `CommandPalette.tsx` into pure `src/utils/commandPaletteSearch.ts` + `CommandPaletteRow.tsx`.
    - Isolated stable `AppActionsContext` (`useAppActions()`), `AppPreferencesContext` (`useAppPreferences()`), and `useAppWorshipAndProgressSlice` inside `AppContext.tsx` (1,868 → **1,039** lines) and migrated narrow callers (`PWAUpdatePrompt`, `ChromeContext`, `ShortcutsModal`, `PracticeGuidesHub`, `ZakatCalculatorPanel`, `ReminderCategoriesCard`, `IslamicCalendarEventsSection`).
11. **Automated Multi-Theme & RTL Browser Visual Regression Suite (`npm run test:visual`, `tests/browser/visualRegression.ts`)**:
    - Built headless Chromium verification (`playwright-core`) across all 8 themes (`mushaf` through `oled`), desktop (`1280×800`) + mobile (`390×844`) 5-pillar viewports, live computed WCAG AA contrast, adaptive token heights, Command Palette, RTL Arabic directionality, zero horizontal overflow, and unclipped `SegmentedTabs` (**20/20 checks**, `0 pageerror`s).
    - Fixed visual clipping caught during inspection in `QuranReaderToolbar.tsx` (`Mushaf` tab clipped at `1280px` with Index open), `ControlPrimitives.tsx` (`SegmentedTabs` mobile padding clipping `Calendar` at `390px`), `HomeDashboard.tsx` (mobile prayer header wrapping), `FeedbackPrimitives.tsx` (`PageHeader` actions `max-w-full`), and `WorshipView.tsx` (city search placeholder fit).

### Medium-Term (Completed for Web/Server Scope)
- Split `src/services/syncRepository.ts` merge logic into domain-scoped pure merge functions (**Done**: `src/utils/syncMergeHelpers.ts`).
- Separate token verification and Firestore REST adapter inside `server/entitlementGuard.ts` (**Done**: `server/auth/firebaseTokenVerifier.ts` & `server/entitlements/firestoreRestAdapter.ts`).

### Long-Term (Future Releases)
1. Expanded Capacitor native verification checklists and store-release automation for `noor.al.huda.app`.

### Deferred Multi-Device Hardware & OS Extras (Phases 3–4 Follow-Ups)
1. **Wear OS Jetpack Glance Tiles & watchOS WidgetKit Complications**: Glanceable `Next Salah` + `Tasbeeh Quick Launch` watch-face tiles and `AccessoryCircular` / `AccessoryRectangular` complications (requires Wear Tile & WidgetKit Xcode extension targets + physical/emulator verification).
2. **CarPlay & Android Auto Eyes-Free Pure-Vocal Audio Queue**: OS MediaSession / CarPlay / Android Auto integration for Quran recitation, Hadith narration, and Masnoon travel Duas.
3. **One-Time Live Firestore TTL Activation**: Declarative TTL `fieldOverrides` are now checked into `firestore.indexes.json`, but live activation cannot run inside this sandbox (no `gcloud` CLI and unauthenticated `firebase` CLI). Run `./scripts/setup-firestore-ttl.sh` in Google Cloud Shell, run `firebase deploy --only firestore:indexes` after `firebase login`, or enable TTL on `tv_pairings.expireAt` & `tv_pairing_codes.expireAt` in Firebase Console → Firestore → Indexes → TTL.
4. **Native TV Pairing Modal Polish (`TvPairingManager.kt` / `TVPairingManager.swift`)**: Wire a D-pad/Siri Remote QR & 6-character code modal inside `TvDashboardScreen.kt` and `TVDashboardView.swift` (both managers and 30-day offline caches are already implemented).
