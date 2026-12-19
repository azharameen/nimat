# ADR-0002: Strict Single-Owner Firestore Isolation

- **Status**: Accepted
- **Date**: 2026-12-18
- **Decision Area**: Security / Data

## Context

Personal worship data (reading progress, Hifz memorization, fasting/Qada logs, journals, custom Islamic calendar events, and reminders) is sensitive and private. Multi-user data leakage or unverified email impersonation would severely violate user trust.

## Decision

1. **Owner-scoped paths**: Every piece of personal user state is stored strictly under `/users/{userId}` (and its scoped subcollections) as defined in `firebase-blueprint.json`.
2. **Verified-email writes**: Firestore rules require authenticated ownership (`request.auth.uid == userId`) and `email_verified == true` for writes.
3. **Bounded schemas**: Arrays and maps persisted inside `/users/{userId}` documents (such as custom Islamic events and progress maps) must enforce explicit size/field bounds both in client sanitizers and in `firestore.rules`.
4. **Super-admin separation**: Elevated administrative policy/config writes are restricted to the designated super-admin identity and validated server-side via `firebase-admin` where applicable.

## Alternatives Considered

1. **Flat top-level collections filtered by `ownerId`**: Rejected because owner-scoped subcollections make path-level rules simpler, harder to misconfigure, and naturally isolate queries.
2. **Client-only validation without rule bounds**: Rejected because malicious or buggy clients could write unbounded arrays, bloat documents past the 1 MiB limit, or inject unexpected fields.

## Consequences

- **Positive**: Strong blast-radius containment per user, simpler security auditing, and defense-in-depth against malformed writes.
- **Negative / Trade-offs**: Schema changes require coordinated updates across `firebase-blueprint.json`, `firestore.rules`, client sanitizers, and `security_spec.md`.
- **Verification**: `npx eslint firestore.rules`, `firestore.rules.test.ts`, and deployment of validated rules before shipping schema changes.

## Related Docs

- [Security, Auth & Entitlements](../architecture/SECURITY_AUTH_AND_ENTITLEMENTS.md)
- [Data Sync & Offline](../architecture/DATA_SYNC_AND_OFFLINE.md)
- [Playbook: Firestore Schema & Rules](../playbooks/03-firestore-schema-and-rules.md)
