# ADR-0004: Strict `voice_coach` Add-On Entitlement Parity

- **Status**: Accepted
- **Date**: 2026-12-18
- **Decision Area**: Monetization / Security

## Context

Spoken teacher voice (`ai_recitation_voice`) and recitation personas (`ai_recitation_personas`) incur higher per-request synthesis costs than standard text tutoring. During the comprehensive code and architecture review, a client/server drift was discovered: the client UI permitted `trial`/`preview` states to appear unlocked for `ai_recitation_voice` and `ai_recitation_personas`, whereas `server/entitlementGuard.ts` and `tests/core.test.ts` strictly required the `voice_coach` Add-On. This drift caused confusing failed requests in production.

## Decision

1. **Strict server rule**: `ai_recitation_voice` and `ai_recitation_personas` **strictly require** the `voice_coach` Add-On — including during free trials or previews.
2. **Mandatory client parity**: Client entitlement checks (`src/services/subscriptionCatalogService.ts` and `src/services/entitlementService.ts`) must mirror `server/entitlementGuard.ts` exactly so the UI never advertises access that the server will reject with `403`.
3. **Single policy verification**: Entitlement changes are invalid unless both client and server rules agree and `tests/core.test.ts` passes.

## Alternatives Considered

1. **Loosen the server to allow voice during free trials**: Rejected because TTS/voice synthesis costs scale sharply under trial abuse, and `tests/core.test.ts` codified the strict paid Add-On contract.
2. **Leave client optimistic and show an error on click**: Rejected because advertising an unlocked feature that immediately returns `403` erodes trust.

## Consequences

- **Positive**: Eliminates client/server entitlement mismatches, protects TTS compute margins, and gives users honest upgrade prompts.
- **Negative / Trade-offs**: Trial/preview users cannot sample spoken teacher voice without the `voice_coach` Add-On.
- **Verification**: `npm test` (`tests/core.test.ts`) asserts strict parity; documented in [Bugs & Lessons Learned](../history/BUGS_AND_LESSONS_LEARNED.md).

## Related Docs

- [Security, Auth & Entitlements](../architecture/SECURITY_AUTH_AND_ENTITLEMENTS.md)
- [AI & Server Endpoints](../architecture/AI_AND_SERVER_ENDPOINTS.md)
- [Bugs & Lessons Learned](../history/BUGS_AND_LESSONS_LEARNED.md)
