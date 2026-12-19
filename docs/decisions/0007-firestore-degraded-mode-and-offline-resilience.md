# ADR-0007: Firestore Degraded Mode and Offline Resilience

- **Status**: Accepted
- **Date**: 2026-12-18
- **Decision Area**: Reliability / Sync

## Context

In restricted networks, embedded browser iframes, and intermittent mobile connections, Firestore WebChannel connections can hang or emit `INTERNAL ASSERTION FAILED` (`ca9`/`b815`). Boot-time `onSnapshot` listeners on global config documents amplified these errors and slowed startup. Additionally, cloud-state merges previously dropped `autoNightMode` and `elderComfort` preferences.

## Decision

1. **Auto-detect long polling**: Configure Firestore with `experimentalAutoDetectLongPolling: true` to survive strict proxies and embedded preview frames.
2. **Degraded-mode circuit breaker**: Guard Firestore operations behind `isFirestoreDegraded()` so once the client enters a degraded state, the app stays responsive on local state instead of spiraling on failing RPCs.
3. **One-time config fetches on boot**: Prefer one-time reads over persistent boot-time `onSnapshot` listeners for remote configuration.
4. **Explicit field merges**: `loadAndMergeCloudState` in `src/services/syncRepository.ts` must explicitly merge every persisted user preference (including `autoNightMode` and `elderComfort`) so no setting silently resets during sync.

## Alternatives Considered

1. **Retry Firestore infinitely on failure**: Rejected because it worsens assertion errors and drains battery on poor connections.
2. **Block app startup until Firestore confirms online**: Rejected because it violates [ADR-0001](0001-offline-first-sacred-core.md).

## Consequences

- **Positive**: Clean startup in iframes and flaky networks, zero hard crashes from Firestore internal assertion errors, and preserved accessibility preferences across devices.
- **Negative / Trade-offs**: Config updates require reload/explicit refresh rather than instant live push on boot.
- **Verification**: Code review verifies new sync fields are added to `loadAndMergeCloudState` and Firestore calls respect degraded-mode guards.

## Related Docs

- [Data Sync & Offline](../architecture/DATA_SYNC_AND_OFFLINE.md)
- [ADR-0001](0001-offline-first-sacred-core.md)
- [Bugs & Lessons Learned](../history/BUGS_AND_LESSONS_LEARNED.md)
