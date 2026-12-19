# ADR-0009: Bundled Offline JSON and Optional Remote Config Content Layer

- **Status**: Accepted
- **Date**: 2026-12-18
- **Decision Area**: Architecture | Data

## Context

Core Islamic content (Masnoon Duas, Daily Adhkar, 99 Names, Jumu'ah checklist, Sunnah Quick Surahs, canonical Hijri events, and multi-madhhab practice guides) was previously embedded directly inside TypeScript modules. Moving sacred content exclusively to Firestore or Remote Config would violate the Offline-First Sacred Core pledge ([ADR-0001](0001-offline-first-sacred-core.md)) and create unnecessary read costs or failure modes offline.

## Decision

1. **Bundled offline JSON** under `src/data/content/` (`worshipBasics.json`, `masnoonDuas.json`, `islamicKnowledge.json`, `islamicEvents.json`, `practiceGuides.json`) is the single source of truth for all sacred core content so it ships in the bundle, works 100% offline, and stays diffable for scholarly review.
2. **Firebase Remote Config** (`curated_events_overlay_json`, mapped to `curatedEventsOverlayJson`) is restricted to optional, non-destructive additive overlays for seasonal/community events.
3. `mergeEventOverlays()` in `src/utils/islamicContentHelpers.ts` enforces strict validation: JSON parse errors fall back safely to canonical data, overlays are capped at 20 items, IDs are regex-validated and prefixed with `rc_`, duplicate canonical or overlay IDs are dropped, and Hijri month/day values are strictly checked.
4. Granular reminder category preferences (`sunnahFasts`, `jumuah`, `dailyAdhkar`, `historicalMilestones`) live in `localStorage` so no `firestore.rules` changes are required.

## Alternatives Considered

1. **Firestore-backed sacred content**: Rejected because it risks offline unavailability, increases Firestore read cost, and delays initial boot.
2. **Keep everything inline in `.ts` files**: Rejected because separating content into pure JSON simplifies review, localization, and auditing of Arabic text/diacritics and citations.

## Consequences

- **Positive**: 100% offline sacred core, clean separation of content and logic, safe dynamic event additions without app rebuilds, zero `firestore.rules` blast radius.
- **Negative / Trade-offs**: Updating core guides or Dua text requires an app build/release; Remote Config overlays can only add (never remove or alter) canonical entries.
- **Verification**: Covered by `npm test` (`islamicContentHelpers` overlay safety assertions), `tsc --noEmit`, and `npm run build`.

## Related Docs

- [ADR-0001: Offline-First Sacred Core](0001-offline-first-sacred-core.md)
- [Data Model, Sync & Offline Architecture](../architecture/DATA_SYNC_AND_OFFLINE.md)
