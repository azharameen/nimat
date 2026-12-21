# Playbook 03: Firestore Schema and Security Rules

Use this checklist whenever adding, renaming, bounding, or removing any Firestore collection, document field, sync merge property, or security rule.

## 1. Read Authoritative Specs
- [ ] Read `firebase-blueprint.json`, `firestore.rules`, `security_spec.md`, and `docs/architecture/DATA_SYNC_AND_OFFLINE.md`.
- [ ] Verify the change preserves [ADR-0002](../decisions/0002-strict-single-owner-firestore-isolation.md) (strict `/users/{userId}` ownership + `email_verified == true` for writes) and [ADR-0007](../decisions/0007-firestore-degraded-mode-and-offline-resilience.md).

## 2. Design Bounded Schema Changes
- [ ] Define exact allowed keys, types, string lengths, numeric ranges, and **array/map max sizes** (prevent unbounded document bloat toward the 1 MiB limit).
- [ ] Ensure backwards compatibility with existing user documents that do not yet have the new field (safe defaults on read/merge).
- [ ] Keep personal data strictly under `/users/{userId}` unless an explicit super-admin/public-config ADR justifies otherwise.

## 3. Update All Synchronized Layers
- [ ] `src/types/app.ts` — Add or update strict TypeScript interfaces.
- [ ] Client sanitizer (e.g., `src/utils/islamicEventSanitizers.ts` or dedicated helper) — Enforce the same bounds and reject `NaN`/invalid values.
- [ ] `src/services/syncRepository.ts` — Explicitly merge the field in `loadAndMergeCloudState` (never drop preferences silently!) and respect `isFirestoreDegraded()`.
- [ ] `firebase-blueprint.json` — Update the canonical entity schema.
- [ ] `firestore.rules` — Enforce auth, ownership, `email_verified == true`, field allowlists, types, and size limits.
- [ ] `security_spec.md` & `firestore.rules.test.ts` — Update invariants and adversarial test cases.

## 4. Validate & Deploy Rules
- [ ] Run `npx eslint firestore.rules` and fix all warnings/errors (target: 0 warnings, 0 errors).
- [ ] Run `npm test`, `npm run lint`, and `npm run build`.
- [ ] Deploy updated `firestore.rules` to the configured Firestore database (`ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438` on `nimat-ai`) before shipping clients that depend on them.

## 5. Living Docs Update (Required)
- [ ] Update `docs/architecture/DATA_SYNC_AND_OFFLINE.md` (and `SECURITY_AUTH_AND_ENTITLEMENTS.md` if permissions changed).
- [ ] Add a new ADR if changing isolation, indexing, or sync-conflict rules.
- [ ] Record the change in `docs/history/CHANGELOG.md`.
