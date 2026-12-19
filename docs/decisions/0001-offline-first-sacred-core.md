# ADR-0001: Offline-First Sacred Core

- **Status**: Accepted
- **Date**: 2026-12-18
- **Decision Area**: Product / Architecture

## Context

Noor al-Huda serves Muslims worldwide across varying network reliability, including travelers, mosques with weak connectivity, and older adults who expect immediate access without accounts or ads. Simultaneously, optional AI capabilities (AI Scholar, Recitation Tutor, Spoken Teacher Voice) incur ongoing server-side Gemini API costs.

## Decision

1. **Sacred Core Pledge**: Quran, Hadith, Hifz Studio, Prayer Times, Qibla, Tasbeeh, Fasting/Qada, Zakat, Hijri Calendar, custom Islamic events, and the Daily Learning Library remain **free, ad-free, and offline-capable forever**.
2. **Local-first execution**: Core screens must render and mutate state immediately via `localStorage` and bundled/cached data without blocking on network connectivity, Firebase Auth, or remote config fetches.
3. **Optional cloud & paid AI layer**: Firebase Auth/Firestore provide optional cross-device sync. Monetization (Plus Core + modular Add-Ons) funds only server-side AI compute and never gates sacred worship tools.

## Alternatives Considered

1. **Mandatory login / cloud-only app**: Rejected because it breaks offline worship reliability and raises friction for users who only want private local worship tools.
2. **Ad-supported free tier**: Rejected because ads violate the reverence and focus expected during Quran reading and prayer.
3. **Metering core features behind a subscription**: Rejected because sacred texts and worship utilities should remain permanently accessible.

## Consequences

- **Positive**: Instant startup, zero lock-in to connectivity, high user trust, clear ethical boundary between free worship and paid AI compute.
- **Negative / Trade-offs**: Requires deterministic merge logic between local state and Firestore cloud state (see `src/services/syncRepository.ts` and [ADR-0007](0007-firestore-degraded-mode-and-offline-resilience.md)).
- **Verification**: Manual and review checks verify core tabs render without network or sign-in; CI checks run `npm test`, `npm run lint`, and `npm run build`.

## Related Docs

- [Product & Features](../product/PRODUCT_AND_FEATURES.md)
- [Data Sync & Offline](../architecture/DATA_SYNC_AND_OFFLINE.md)
- [ADR-0007](0007-firestore-degraded-mode-and-offline-resilience.md)
