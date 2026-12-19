# Playbook 06: Production Release and Hotfix

Use this checklist before cutting a web, PWA, or Capacitor native release—or when shipping an urgent hotfix.

## 1. Pre-Release Checks
- [ ] Confirm all environment variable names are documented in `.env.example` (no secrets committed).
- [ ] Confirm `GEMINI_API_KEY` and any Firebase Admin credentials exist only in the server runtime environment.
- [ ] Confirm `SUPER_ADMIN_EMAIL` matches across all 3 authoritative locations (see `docs/history/TECH_DEBT_AND_ROADMAP.md`).
- [ ] Run full verification suite:
  - [ ] `npm test` (all unit tests pass)
  - [ ] `npm run lint` (`tsc --noEmit` clean)
  - [ ] `npx eslint firestore.rules` (0 warnings, 0 errors)
  - [ ] `npm run build` (clean Vite production build)
- [ ] If building mobile shells, run `npm run build:native` / `npm run build:capacitor` and verify `noor.al.huda.app` config.

## 2. Database & Security Rules Ordering
- [ ] Deploy backward-compatible `firestore.rules` changes **before** releasing client code that writes new fields or paths.
- [ ] Confirm `GET /api/health` responds cleanly on the deployed server.
- [ ] Confirm no `X-Frame-Options` or `COOP: same-origin` headers were introduced by hosting/proxy configs.

## 3. Smoke-Test Critical Paths
- [ ] Cold load offline (or throttled): Quran, Hadith, Prayer Times, Qibla, Tasbeeh, and Hijri Calendar render immediately without sign-in.
- [ ] Sign-in flow (Google popup) and preference sync (`autoNightMode`, `elderComfort`, custom Islamic events).
- [ ] Responsive check at mobile (`~375px`), tablet, and desktop widths: zero horizontal scrollbars, both Home banners visible when active, Add Event & Task button reachable in the calendar card.
- [ ] Theme spot-check: `mushaf` (default), `dark`, `oled`, `elder`, `kids`.
- [ ] AI check (when signed in with valid server key): `/api/ai/scholar` streams SSE cleanly; `/api/ai/recitation-tts` enforces `voice_coach` Add-On and returns `400` on invalid voice names.

## 4. Hotfix & Rollback Protocol
- [ ] For urgent production regressions, isolate the smallest single fix, follow [Playbook 02](02-bug-fix-and-root-cause.md), verify `npm test` + `npm run lint` + `npm run build`, and roll forward quickly.
- [ ] If a Firestore rule breaks legitimate clients, immediately re-deploy the prior verified `firestore.rules` version before debugging further.
- [ ] Note: 4 moderate transitive dev/CLI advisories (`glob`/`minimatch` via `@capacitor/cli`, `vite-plugin-pwa`, `eslint`) are tracked in `TECH_DEBT_AND_ROADMAP.md`—re-evaluate during dependency upgrades.

## 5. Post-Release Living Docs Update (Required)
- [ ] Update `docs/history/CHANGELOG.md` with release/hotfix date, summary, and verification status.
- [ ] Update `docs/standards/PRODUCTION_AND_RELEASE.md` if env vars, build scripts, or deployment steps changed.
- [ ] Record any incident root cause and prevention rule in `docs/history/BUGS_AND_LESSONS_LEARNED.md`.
