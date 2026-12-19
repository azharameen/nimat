# Advanced Thinking & Engineering Reasoning Guide

Use this framework before making non-trivial changes, debugging tricky issues, or designing future capabilities.

## 1. Decision Priority Rubric (When Trade-Offs Collide)

Evaluate choices strictly in this order:
1. **Sacred Offline Safety**: Does this break offline access to Quran, Hadith, Hifz, Prayer Times, Qibla, or Tasbeeh?
2. **Security & Privacy**: Does this keep secrets server-side, preserve single-owner Firestore isolation, and enforce authoritative server entitlements?
3. **Correctness & Data Integrity**: Are inputs validated, bounded, sanitized, and preserved across local/cloud merges?
4. **Simplicity & Clarity**: Is this the smallest, clearest design that solves the real problem without speculative abstraction?
5. **Performance & Responsiveness**: Are lookups O(1), heavy tabs lazy-loaded, renders memoized, and mobile layouts overflow-free?
6. **Maintainability & Testability**: Can future agents and humans understand, change, and unit-test this easily?

## 2. Pre-Flight Blast-Radius Checklist (Before Editing)

Ask before touching code:
- Which **source of truth** owns this rule? (e.g., `server/entitlementGuard.ts` for quotas, `firebase-blueprint.json` + `firestore.rules` for schemas, `src/index.css` for theme tokens.)
- Does a **client/server contract** exist? Check both sides so UI never promises what the server rejects (e.g., `voice_coach` Add-On gating, email normalization, max list sizes).
- Could this silently drop or reset persisted fields during `loadLocalState`, `buildCleanProfileData`, or `loadAndMergeCloudState`?
- What happens when the user is **signed out**, **offline**, **on mobile (375px)**, **in Dark/OLED or Elder theme**, or **missing device sensors**?

## 3. Root-Cause-First Debugging Method

Never patch symptoms blindly:
1. **Reproduce & isolate** the exact failing boundary (UI render, local sanitizer, Firestore rules, network/offline state, JWT check, or upstream AI timeout).
2. **Read the authoritative code path end-to-end** (don't assume comments or older docs match live code).
3. **Check invariants**: Is an input `NaN`, unbounded, un-memoized, or mismatched between client and server?
4. **Fix the smallest true cause** (e.g., fixing Firestore `ca9`/`b815` assertion loops at client initialization & config fetch strategy rather than silencing error logs).
5. **Lock it down with prevention**: Add a unit test when feasible and record the lesson in `docs/history/BUGS_AND_LESSONS_LEARNED.md`.

## 4. Surgical Edit vs. Refactor Judgment

- **Keep it surgical** when fixing a targeted bug or small UX tweak inside a large existing file (e.g., `AppContext.tsx`, `QuranReader.tsx`, `WorshipView.tsx`).
- **Extract a pure module** when adding new validation, math, parsing, or merge logic so it gains immediate Node unit-test coverage.
- **Refactor incrementally** only when a file's complexity directly blocks safe work, and preserve public hook/component contracts (like `useApp()`).

## 5. Handling Ambiguity & Future Growth

- Check `docs/decisions/` (ADRs) first—many "surprising" behaviors (like omitting `X-Frame-Options`, requiring `voice_coach` during trials, or showing both Home banners) are intentional.
- When two requirements genuinely conflict, state the trade-off plainly using the priority rubric in Section 1 rather than silently guessing.
- Never invent APIs, environment variables, or third-party claims; ground every decision in verified repo code or explicit user direction.
