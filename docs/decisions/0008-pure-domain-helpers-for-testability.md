# ADR-0008: Pure Zero-Dependency Domain Helpers for Testability

- **Status**: Accepted
- **Date**: 2026-12-18
- **Decision Area**: Architecture / Testing

## Context

The repository uses Node's built-in test runner (`node --import tsx --test tests/*.test.ts`) without a heavy jsdom/React Testing Library harness. Large stateful files like `src/context/AppContext.tsx` (2,400 lines), `src/services/syncRepository.ts` (2,075 lines), and `src/services/subscriptionCatalogService.ts` (1,321 lines) are hard to unit-test directly when business rules are tangled with React, browser globals, or Firebase SDK imports.

## Decision

1. **Extract pure domain logic**: New non-trivial validation, sanitization, formatting, entitlement evaluation, and calculation logic should live in pure, zero-side-effect TypeScript helper modules (e.g., `src/utils/islamicEventSanitizers.ts`).
2. **Fast native tests**: Test pure helpers and server guard logic directly in `tests/*.test.ts` using `node:test` + `tsx`.
3. **Incremental decomposition**: When touching oversized modules (tracked in `docs/history/TECH_DEBT_AND_ROADMAP.md`), opportunistically peel out cohesive pure modules rather than attempting risky big-bang rewrites.

## Alternatives Considered

1. **Big-bang rewrite of `AppContext.tsx` and services**: Rejected due to high regression risk with no full E2E suite yet.
2. **Skip unit tests for business rules**: Rejected because subtle regressions (like `NaN` dates or entitlement drift) only get caught reliably by automated tests.

## Consequences

- **Positive**: Sub-second test runs, zero extra test-runner bloat, clearer module boundaries, and safer future refactoring.
- **Negative / Trade-offs**: Pure unit tests do not cover React DOM rendering, CSS responsiveness, or full E2E flows (tracked as an open gap in `TECH_DEBT_AND_ROADMAP.md`).
- **Verification**: `npm test` runs all `tests/*.test.ts` suites cleanly.

## Related Docs

- [Testing & Quality](../standards/TESTING_AND_QUALITY.md)
- [Tech Debt & Roadmap](../history/TECH_DEBT_AND_ROADMAP.md)
