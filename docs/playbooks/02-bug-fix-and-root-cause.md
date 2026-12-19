# Playbook 02: Bug Fix and Root Cause

Use this checklist to fix bugs durably without masking symptoms or introducing regressions.

## 1. Reproduce & Isolate
- [ ] Capture the exact symptom, viewport/theme/platform (desktop web, iframe preview, mobile, offline, signed-in vs. signed-out), and reproduction steps.
- [ ] Check `docs/history/BUGS_AND_LESSONS_LEARNED.md` first—confirm whether this is a recurrence of a known pattern (e.g., Firestore degraded mode, `min-w-0` overflow, client/server entitlement drift, dropped sync field).
- [ ] Trace the data flow end-to-end (UI → context/service → sanitizer → storage/Firestore or Express API).

## 2. Root-Cause Analysis
- [ ] Identify **why** the bug happened, not just where the error surfaced.
- [ ] Ask: could invalid input, `NaN`, missing field during merge, stale listener, missing timeout, or client/server drift happen on a sibling code path?
- [ ] Check whether existing code violates a guardrail in `AGENTS.md`.

## 3. Implement the Minimal Durable Fix
- [ ] Fix the root cause cleanly at the boundary (e.g., sanitizer, sync merge, server guard, or layout container).
- [ ] Do not silence errors with empty `catch {}` blocks or fake fallbacks.
- [ ] If fixing a pure calculation/validation/entitlement bug, extract or reuse a pure helper so it can be unit-tested directly.
- [ ] Avoid unrelated refactors in the same change.

## 4. Verify & Prevent Regression
- [ ] Add a focused regression test in `tests/*.test.ts` whenever the logic is pure/testable.
- [ ] Verify the original failure mode no longer occurs and nearby flows still work.
- [ ] Run `npm test`, `npm run lint`, and `npm run build` (plus `npx eslint firestore.rules` if rules were edited).

## 5. Living Docs Update (Required)
- [ ] Append a structured entry (Symptom, Root Cause, Fix, Prevention Rule) to `docs/history/BUGS_AND_LESSONS_LEARNED.md`.
- [ ] Add a concise fix entry to `docs/history/CHANGELOG.md`.
- [ ] If the fix changed an established invariant, add an ADR and update the affected `docs/architecture/*.md` doc.
