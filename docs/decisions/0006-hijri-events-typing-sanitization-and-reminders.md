# ADR-0006: Hijri Events Typing, Sanitization, and Reminders

- **Status**: Accepted
- **Date**: 2026-12-18
- **Decision Area**: Data / Worship

## Context

Users can create custom Islamic calendar events and tasks inside the Worship Hijri calendar. During review, several defects surfaced: missing TypeScript types bridged with `as unknown as`, unbounded arrays synced to Firestore, treating all custom items as checkable tasks, `NaN` numeric day input, O(n) per-cell event filtering across the monthly grid, and reminders not wired into `messagingService.ts`.

## Decision

1. **Strict TypeScript models**: Custom Islamic events and tasks have explicit interfaces in `src/types/app.ts` with zero `as unknown as` casts.
2. **Pure sanitizer module**: Extract validation, normalization, bounds enforcement, and safe numeric parsing into `src/utils/islamicEventSanitizers.ts` so both UI state and `syncRepository.ts` share the exact same rules and unit tests can cover them directly.
3. **Distinguish events vs. tasks**: Only task-type custom items render completion checkboxes; pure calendar events remain observational entries.
4. **Indexed cell lookups**: Pre-group/index events by Hijri day key before rendering the calendar grid rather than filtering the full list per cell.
5. **Wired reminders**: Custom event reminders integrate cleanly with `src/services/messagingService.ts`.
6. **Co-located creation flow**: Place the Add Event & Task button directly in the calendar view card alongside pagination controls for clear discoverability.

## Alternatives Considered

1. **Inline sanitization inside React components**: Rejected because sync paths could bypass it and `node:test` cannot easily unit-test React components directly.
2. **Unbounded custom event arrays**: Rejected because it threatens Firestore document size limits and slows calendar rendering.

## Consequences

- **Positive**: Type-safe event handling, protection against malformed/NaN dates and unbounded Firestore writes, faster calendar grid renders, and working reminders.
- **Negative / Trade-offs**: Any new event field must be added to `src/types/app.ts`, `src/utils/islamicEventSanitizers.ts`, `firestore.rules`, and `tests/core.test.ts`.
- **Verification**: `npm test` covers `islamicEventSanitizers.ts`; `npx eslint firestore.rules` verifies rules syntax.

## Related Docs

- [Data Sync & Offline](../architecture/DATA_SYNC_AND_OFFLINE.md)
- [ADR-0008](0008-pure-domain-helpers-for-testability.md)
- [Bugs & Lessons Learned](../history/BUGS_AND_LESSONS_LEARNED.md)
