# Playbook 05: Code, Architecture, and Security Review

Use this checklist when auditing the repository, reviewing a major change, or performing a periodic engineering health check.

## 1. Scope & Baseline
- [ ] Run baseline checks first: `npm test`, `npm run lint`, `npx eslint firestore.rules`, `npm run build`.
- [ ] Identify changed or high-risk modules (prioritize oversized files listed in `docs/history/TECH_DEBT_AND_ROADMAP.md`, `server.ts`, `server/entitlementGuard.ts`, `src/services/syncRepository.ts`, and `firestore.rules`).

## 2. Security & Auth Audit
- [ ] Search `src/` for forbidden patterns: `GEMINI_API_KEY`, `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval(`, `new Function`, `: any`, `as any`, `window.alert`, `window.open`, `window.confirm`.
- [ ] Verify no `X-Frame-Options` or `COOP: same-origin` headers were added (breaks embedded preview & `signInWithPopup`).
- [ ] Verify `firestore.rules` enforces owner isolation, `email_verified == true` for writes, field allowlists, and bounded arrays/maps.
- [ ] Confirm `SUPER_ADMIN_EMAIL` stays synchronized across its 3 locations (tracked in `TECH_DEBT_AND_ROADMAP.md`).
- [ ] Confirm client entitlement checks match `server/entitlementGuard.ts` with zero drift.

## 3. Architecture, Performance & Reliability Audit
- [ ] Check for silent dropped fields in `loadAndMergeCloudState` (`syncRepository.ts`).
- [ ] Check Firestore calls respect `isFirestoreDegraded()` and avoid unnecessary boot `onSnapshot` listeners.
- [ ] Check Express routes have input validation, `AbortSignal.timeout`, caught auth errors, and structured JSON/SSE errors.
- [ ] Check React effects clean up listeners, timers, `AbortController`s, and audio/sensor subscriptions.
- [ ] Watch for O(n²) or per-cell full-array scans in calendar/list renders and missing `min-w-0` causing horizontal overflow.

## 4. Product, UX & Accessibility Audit
- [ ] Verify core sacred features remain free, ad-free, and offline-capable.
- [ ] Check semantic color token usage (no hardcoded colors breaking themes).
- [ ] Check RTL handling (`dir="rtl"` + Arabic font tokens) and `>=44px` mobile touch targets.

## 5. Fix, Re-Verify & Record
- [ ] Group findings by severity (Critical / High / Medium / Low) and fix high-signal root causes without speculative churn.
- [ ] Re-run `npm test`, `npm run lint`, `npx eslint firestore.rules`, and `npm run build`.
- [ ] Update `docs/history/BUGS_AND_LESSONS_LEARNED.md`, `docs/history/TECH_DEBT_AND_ROADMAP.md`, and `docs/history/CHANGELOG.md` (plus any ADRs if invariants changed).
