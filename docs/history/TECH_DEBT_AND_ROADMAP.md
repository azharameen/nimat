# Tech Debt & Roadmap

This living document tracks known structural debt, testing gaps, security/dependency advisories, and prioritized future improvements for **Noor al-Huda**. Update this file whenever debt is introduced or paid down.

## 1. Oversized Modules (Decomposition Candidates)

Line counts recorded during the 2026-12-18 audit. Do **not** perform risky big-bang rewrites; decompose incrementally when editing these areas using [ADR-0008](../decisions/0008-pure-domain-helpers-for-testability.md).

| File | Lines | Recommended Extraction Strategy |
| --- | ---: | --- |
| `src/context/AppContext.tsx` | 2,400 | Split cohesive domain state/hooks while keeping `useApp()` facade stable |
| `src/services/syncRepository.ts` | 2,075 | Extract pure merge/sanitizer helpers per domain slice |
| `src/components/recitation/RecitationCoachPanel.tsx` | 1,429 | Split audio capture, transcript feedback, and voice selector subcomponents |
| `src/components/QuranReader.tsx` | 1,349 | Extract toolbar, ayah action sheet, and bookmark/tafseer controllers |
| `src/components/HifzStudio.tsx` | 1,345 | Separate spaced-repetition scheduler logic into pure helper module |
| `src/services/subscriptionCatalogService.ts` | 1,321 | Extract pure entitlement evaluator so `tests/core.test.ts` can import it directly |
| `src/components/DailyLearningView.tsx` | 327 (down from 1,315) | Slimmed to `Guides`, `Lessons`, and `Topics`; 99 Names extracted to `AsmaUlHusnaPanel.tsx` (108), personal tracking moved to `HubView.tsx` (1,332; Overview grid candidate for sub-panel split) |
| `server.ts` | 1,294 | Extract route modules (`/api/ai/scholar`, `/api/ai/recitation`, `/api/admin/*`) |
| `src/components/WorshipView.tsx` | 1,454 | Consolidated to 4 tabs; next step: extract `PrayerTimesPanel`, `QiblaCompassPanel`, and `TasbeehPanel` |
| `src/components/recitation/SubscriptionPlansView.tsx` | 1,260 | Split plan comparison table and Add-On cards |
| `src/components/quran/MushafBookView.tsx` | 1,242 | Extract page layout/pagination math into pure testable helpers |
| `server/entitlementGuard.ts` | 1,160 | Separate token verification, quota storage adapter, and pure policy evaluation |
| `src/components/HomeDashboard.tsx` | 1,026 | Extract banner stack and quick-action strips into smaller widgets |

## 2. Testing Gaps
- **No React DOM / component test suite**: Current `npm test` (`node --import tsx --test tests/*.test.ts`) excels at pure helpers and server guard logic, but does not render React components.
- **No automated E2E / visual regression tests**: Responsive overflow (`min-w-0`), simultaneous banners, and 8-theme contrast currently rely on manual spot checks.
- **Pure entitlement evaluator extraction pending**: Extracting the shared pure entitlement evaluator from `src/services/subscriptionCatalogService.ts` (and sharing types/rules cleanly with `server/entitlementGuard.ts`) will eliminate future client/server drift structurally.

## 3. Configuration & Security Maintenance Notes
- **`SUPER_ADMIN_EMAIL` 3-location sync**: Currently configured in 3 places across client, server, and `firestore.rules`. Any change to the super-admin account (`azharameen52@gmail.com`) must update all 3 simultaneously until centralized.
- **Transitive dev/CLI audit advisories**: `bun audit` reports **4 moderate** advisories in transitive build/CLI dependencies (`glob`, `minimatch` via `@capacitor/cli`, `vite-plugin-pwa`, and `eslint`). These do not execute in production runtime, but should be upgraded carefully when compatible major/minor releases arrive.

## 4. Prioritized Roadmap

### Near-Term (High Value, Low Risk)
1. Extract shared pure entitlement evaluator used by both client catalog/UI and `server/entitlementGuard.ts`, backed by expanded matrix tests in `tests/core.test.ts`.
2. Add pure unit tests for Hifz scheduling math, Hijri date edge cases, and `loadAndMergeCloudState` preference preservation.
3. Add a lightweight Playwright smoke suite covering offline cold start, calendar event creation, simultaneous Home banners, and desktop/mobile horizontal overflow.

### Medium-Term (Maintainability & Scale)
1. Split `server.ts` routes into cohesive Express routers under `server/routes/`.
2. Incrementally slice `src/context/AppContext.tsx` behind the existing `useApp()` API so feature components re-render less often and become easier to maintain.
3. Split `src/services/syncRepository.ts` merge logic into domain-scoped pure merge functions.

### Long-Term (Future Releases)
1. Automated visual regression checks across all 8 themes (`mushaf`, `light`, `sepia`, `sage`, `elder`, `kids`, `dark`, `oled`) and RTL views.
2. Expanded Capacitor native verification checklists and store-release automation for `noor.al.huda.app`.

### Deferred Multi-Device Hardware & OS Extras (Phases 3–4 Follow-Ups)
1. **Wear OS Jetpack Glance Tiles & watchOS WidgetKit Complications**: Glanceable `Next Salah` + `Tasbeeh Quick Launch` watch-face tiles and `AccessoryCircular` / `AccessoryRectangular` complications (requires Wear Tile & WidgetKit Xcode extension targets + physical/emulator verification).
2. **CarPlay & Android Auto Eyes-Free Pure-Vocal Audio Queue**: OS MediaSession / CarPlay / Android Auto integration for Quran recitation, Hadith narration, and Masnoon travel Duas.
3. **One-Time Firestore TTL Policy Activation**: Run `./scripts/setup-firestore-ttl.sh` in Google Cloud Shell (or enable TTL on `tv_pairings.expireAt` & `tv_pairing_codes.expireAt` in Firebase Console → Firestore → Indexes → TTL).
4. **Native TV Pairing Modal Polish (`TvPairingManager.kt` / `TVPairingManager.swift`)**: Wire a D-pad/Siri Remote QR & 6-character code modal inside `TvDashboardScreen.kt` and `TVDashboardView.swift` (both managers and 30-day offline caches are already implemented).
