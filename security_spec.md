# Noor al-Huda — Firestore Security Specification

## 1. Data Invariants & Access Model
- **Strict Single-Owner Isolation**: Every user's profile, bookmarks, Hifz memorization cards, personal Tadabbur reflection notes, daily Dhikr/Tasbeeh statistics, sanitized client error telemetry (`errorLogs`), and FCM web push tokens (`pushTokens`) live under `/users/{userId}` and its subcollections. No cross-user read, list, create, update, or delete is permitted.
- **Email-Verified Writes**: All write operations (`create`, `update`, `delete`) require `request.auth != null && request.auth.uid == userId && request.auth.token.email_verified == true`.
- **No Unauthenticated Access**: Default-deny catch-all (`match /{document=**} { allow read, write: if false; }`) rejects all unauthenticated requests and all undefined paths.
- **Strict Schema Whitelists (`hasAll` & `hasOnly`)**: Every entity enforces exact required and optional keys matching `firebase-blueprint.json`, rejecting arbitrary field injection.
- **Server Timestamp Integrity**: `createdAt` (on create) and `updatedAt` (on create and update) must equal `request.time`. On updates, `createdAt`, `uid`, `id`, and `ownerId` are strictly immutable. `errorLogs` are append-only (`allow update: if false`).
- **Document ID Sanitization**: All single-document `get`, `create`, `update`, `delete` rules validate path IDs with `^[a-zA-Z0-9_\-]+$` (length `1..128`), and `dhikrStats/{dateKey}` enforces `^[0-9]{4}-[0-9]{2}-[0-9]{2}$`.
- **Master Gate on Subcollections**: Creating any subcollection document requires the parent `/users/{userId}` profile document to exist (or be created atomically in the same batch via `existsAfter`), and updates lock `existing().ownerId == request.auth.uid`.
- **Query-Safe List Rules**: Collection `list` rules on `/users/{userId}` are denied (prevents user enumeration). Subcollection `list` rules verify `isOwner(userId)` (path-scoped ownership so list queries succeed without extra filter requirements).
- **Strict `/users/{userId}/aiUsage` Isolation**: Even administrators cannot read another user's `/users/{userId}/aiUsage/{dateKey}` counters.

## 2. Adversarial Test Matrix ("Dirty Dozen" + Telemetry/Push Payloads)
1. **Unauthenticated Profile Read**: Guest attempts `get /users/alice`. -> **DENY**
2. **Cross-User Bookmark Sniffing**: Authenticated `bob` attempts `get` or `list` on `/users/alice/bookmarks`. -> **DENY**
3. **User Collection Enumeration**: Authenticated `alice` attempts `list /users`. -> **DENY**
4. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts `create /users/uid`. -> **DENY**
5. **Email Spoofing**: `alice` (`token.email = "alice@example.com"`) attempts `create /users/alice` with `email: "admin@example.com"`. -> **DENY**
6. **Privilege Escalation / Field Injection**: `alice` attempts `update /users/alice` injecting `role: "admin"` or `isPro: true`. -> **DENY**
7. **Ownership Hijacking**: `alice` attempts `create /users/alice/hifzCards/card1` with `ownerId: "bob"`. -> **DENY**
8. **Immutable Timestamp Tampering**: `alice` attempts `update /users/alice/notes/n1` modifying `createdAt`. -> **DENY**
9. **Clock Skew / Backdated Timestamp**: `alice` attempts `create /users/alice/notes/n2` with client-supplied `createdAt != request.time`. -> **DENY**
10. **Oversized Payload DoS**: `alice` attempts `create /users/alice/notes/n3` with `content` length > 4000 chars or `title` > 180 chars. -> **DENY**
11. **Malformed Document ID / Path Traversal**: `alice` attempts `create /users/alice/bookmarks/bad.id$1` or `dhikrStats/not-a-date`. -> **DENY**
12. **Orphan Subcollection Write / Invalid Enum**: `alice` attempts `create /users/alice/bookmarks/b1` with `type: "malicious"` or before `/users/alice` exists. -> **DENY**
13. **Immutable ErrorLog Tampering**: `alice` attempts `update /users/alice/errorLogs/err1` to alter `message`. -> **DENY**
14. **Oversized Error Telemetry Payload**: `alice` attempts `create /users/alice/errorLogs/err2` with `message` > 300 chars or `stackSummary` > 600 chars. -> **DENY**
15. **Invalid ErrorLog Source Enum**: `alice` attempts `create /users/alice/errorLogs/err3` with `source: "arbitrary"`. -> **DENY**
16. **Invalid PushToken Platform / Oversized Token**: `alice` attempts `create /users/alice/pushTokens/tok1` with `platform: "ios_jailbreak"` or `token` > 512 chars. -> **DENY**
17. **Invalid Prayer Reminder Lead Time**: `alice` attempts `create /users/alice/pushTokens/tok2` with `prayerReminderMinutes: 99`. -> **DENY**
18. **Cross-User PushToken Read**: `bob` attempts `get /users/alice/pushTokens/tok1`. -> **DENY**
19. **Cross-User AI Usage Read (Even Super Admin)**: Super Admin attempts `get /users/alice/aiUsage/2026-12-18`. -> **DENY**
20. **Unbounded Profile Array Bloat**: `alice` attempts `update /users/alice` with `preferences.pinnedVerses` length > 12. -> **DENY**
21. **Oversized Notification Map Injection**: `alice` attempts `update /users/alice` with `preferences.perPrayerAlerts` having > 5 keys, `fardDutiesAlerts` > 6 keys, or `reminderCategories` > 12 keys. -> **DENY**
22. **Personal Profile Field Injection / Invalid Routine Time or Biometrics**: `alice` attempts `update /users/alice` with extra keys in `preferences.personalProfile`, `preferredName` > 60 chars, `wakeTime`/`sleepTime` not matching `^([01][0-9]|2[0-3]):[0-5][0-9]$`, out-of-range `heightCm` (not `50..250`), `weightKg` (not `20..300`), `age` (not `5..120`), or invalid `gender`/`activityLevel` enums. -> **DENY**
23. **Unverified / Non-String Super Admin Claim**: User with `email_verified: false` or missing/non-string `token.email` attempts admin write on `/system_config/*` or `/user_entitlements/*`. -> **DENY**
24. **Future-Dated or `NaN` Trial Window**: `alice` attempts `update /users/alice` setting `preferences.membershipTrialStartedAt` beyond `request.time.toMillis() + 300000` or `NaN`. -> **DENY**
25. **Unverified `shared_schedules` Lookup**: User with `email_verified: false` attempts `get /shared_schedules/nonexistent_id`. -> **DENY**
