# ADR-0010: Multi-Madhhab Practice Guides and Verified-Only Islamic Events

- **Status**: Accepted
- **Date**: 2026-12-18
- **Decision Area**: Product | Domain

## Context

Users asked to expand Islamic calendar milestones (Prophets, Sahaba, Shuhada, Seerah, Sunnah fasts, forbidden fasting days) and practical worship guidance (Wudu, Ghusl, Tayammum, daily/Jumu'ah/Eid/voluntary prayers, Ghusl al-Mayyit & Kafan for male/female/child, Salat al-Janazah for male/female/child, Fasting/Qada/Fidyah/Kaffarah, Umrah). Islamic tradition preserves valid scholarly differences across madhhabs and does not establish authentic annual birth dates for Prophets other than Prophet Muhammad ﷺ.

## Decision

1. **Verified dates only**: Include canonical Seerah, Sahaba, and Shuhada milestones with explicit `rulingType`, `dateConfidence` (`established`, `scholarly_variance`, `estimated_window`), `scholarlyNote`, and `sources`. Never invent birth dates for Prophets other than Prophet Muhammad ﷺ; explain this respectfully in the UI.
2. **Forbidden fasting clarity**: Explicitly flag prohibited fasting days (1 Shawwal, 10–13 Dhul Hijjah) in both the calendar (`forbidden_fast` filter) and `FastingAndQadaPanel.tsx` via `getForbiddenFastingNotice()`.
3. **Multi-madhhab Practice Guides Hub**: Consolidate all 9 guides in `PracticeGuidesHub.tsx` with `All / Hanafi / Majority (Shafi'i · Maliki · Hanbali)` filter toggles, clear legal classification badges (`fard`, `wajib`, `sunnah_muakkadah`, `sunnah_nafl`, `mubah`), and person-specific sub-tabs for `janazah_ghusl` (`adult_male`, `adult_female`, `child_stillborn`) and `janazah_salah` (`adult_male`, `adult_female`, `child`).
4. **Opt-in notification hygiene**: Default `dailyAdhkar` and `historicalMilestones` reminders to `false`, fix `messagingService.ts` to respect `ev.reminderEnabled === false`, and preserve all existing deep-link routes (`/?tab=worship&section=tasbeeh`).

## Alternatives Considered

1. **Single-madhhab guides**: Rejected because Noor al-Huda serves a diverse global Muslim audience where Hanafi and Majority differences (e.g., Witr ruling, Janazah takbir/niyyah details, Kafan layers) matter in practice.
2. **Populate popular folklore dates for Prophets' birthdays**: Rejected as inconsistent with [Islamic Guidelines & Fiqh Standards](../domain/ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md).

## Consequences

- **Positive**: Respectful, citation-backed coverage across everyday worship and end-of-life obligations without cluttering notifications or duplicating routes.
- **Negative / Trade-offs**: Newly authored Arabic duas, Kafan details, and *Ikhtilaf* notes warrant spot-checking by a qualified local scholar prior to wide public release.
- **Verification**: Pure helpers tested in `tests/core.test.ts` (`getForbiddenFastingNotice`, `isWhiteDay`, `isEventReminderAllowed`, `filterEventsByCategory`), plus `tsc --noEmit` and `npm run build`.

## Related Docs

- [Islamic Guidelines & Fiqh Standards](../domain/ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md)
- [Product & Features Guide](../product/PRODUCT_AND_FEATURES.md)
- [ADR-0006: Hijri Events Typing, Sanitization, and Reminders](0006-hijri-events-typing-sanitization-and-reminders.md)
