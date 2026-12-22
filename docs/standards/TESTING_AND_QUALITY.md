# Testing & Quality Standards

## 1. Test Stack & Commands

- **Runner**: Node built-in test runner (`node --import tsx --test tests/*.test.ts`) invoked via `npm test`.
- **Browser Visual Regression Suite**: `npm run test:visual` (`tsx tests/browser/visualRegression.ts` with `playwright-core` + Chromium) against live `http://127.0.0.1:3000`.
- **Type Check**: `npm run lint` (`tsc --noEmit`).
- **Build Check**: `npm run build` (`vite build`).
- **Firestore Rules Lint**: `npx eslint firestore.rules` (using `@firebase/eslint-plugin-security-rules`).

## 2. Current Automated Coverage (`tests/core.test.ts` + `tests/browser/visualRegression.ts`)

| Test Area | What Is Verified |
| --- | --- |
| `calculateZakat` | Silver/gold nisab thresholds, debt deduction, `NaN`/`Infinity`/negative sanitization |
| `SM-2 Hifz Engine` | Repetition intervals, ease clamping (`1.3..5.0`), lapse reset, due label |
| `quranTextParser` | Tajweed tokenization, safe footnote parsing, HTML/script stripping, search highlights |
| `prayerService` | Chronological schedule, Qibla bearing, timezone aliases, Maghrib–Fajr detection |
| `hijriCalendar` | Offset clamping (`-2..+2`), JDN round-trip, Friday special events, Ramadan month length |
| `themes` | Default `mushaf`, 8 complete themes, dark/light classification, full cycle |
| `server/entitlementGuard` | Free quota exhaustion (`429`), strict Voice Coach Add-On gate during trial (`403`), quota stacking, Super Admin bypass |
| `islamicEventSanitizers` | ID allow-list, category fallback, Hijri bounds clamping, string caps, deduplication, 50-item cap, cloud-wins offline merge |
| `verifyFirebaseIdToken` | Safe `null` return on missing, non-Bearer, malformed, and `alg: "none"` tokens without throwing |
| `tests/browser/visualRegression.ts` | Live headless Chromium screenshots (`tmp/visual-regression/`) across all 8 themes (`mushaf`–`oled`), rendered WCAG AA contrast (`>= 4.5:1`), adaptive compact density (`--ds-control-h`/`--ds-row-h`/`.elder-comfort`), 5-pillar desktop (`1280×800`) & mobile (`390×844`) zero horizontal overflow, unclipped `SegmentedTabs`, Command Palette, RTL Arabic directionality, and `>= 44px` mobile nav touch targets |

## 3. Quality Rules for Every Change

- **Pure helper testability**: Any new non-trivial business rule, parser, sanitizer, or calculator must live in a zero-dependency module (never importing `./firebase` at top level) so it can be imported directly in `tests/*.test.ts`.
- **Bug-fix regression rule**: Whenever fixing a bug in pure logic, data validation, entitlement enforcement, or token parsing, add a failing-then-passing regression test before marking done.
- **Rules change rule**: After any edit to `firestore.rules`, run `npx eslint firestore.rules` and keep `firebase-blueprint.json`, `security_spec.md`, and `firestore.rules.test.ts` aligned.
- **Full verification gate**: Before closing any turn that touches code, run `npm test`, `npm run lint`, and `npm run build` together (plus `npm run test:visual` whenever touching layout, themes, or UI primitives).

## 4. Known Testing Gaps (Opportunities)

- No automated isolated React component DOM unit tests yet (e.g., testing `HomeDashboard` banner props or `IslamicCalendarEventsSection` form validation in isolation).
- Live Chromium E2E suite (`npm run test:visual`) covers all 8 themes, responsive overflow, contrast, and RTL views, while offline Service Worker cache reload and signed-in CRUD E2E flows remain manual/future coverage.
- `src/services/subscriptionCatalogService.ts` and `src/services/entitlementService.ts` import `./firebase` at top level; extracting their pure entitlement evaluation logic would allow direct client-vs-server parity unit tests in Node.
- `bun audit` notes 4 moderate transitive advisories strictly inside dev/CLI tooling (`glob`, `minimatch` via `@capacitor/cli`, `vite-plugin-pwa`, `eslint`). Track updates during major tooling upgrades rather than forcing breaking overrides.
