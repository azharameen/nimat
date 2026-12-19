# ADR-0005: Multi-Generational Eight-Theme Design System

- **Status**: Accepted
- **Date**: 2026-12-18
- **Decision Area**: UX / Design System

## Context

Noor al-Huda serves children learning early Surahs, everyday adults reading in daylight or night, and older adults who need higher contrast and larger, calmer typography. Hardcoded Tailwind color utilities (e.g., `bg-white`, `text-slate-900`) break theme switching and reduce legibility in dark, sepia, or high-contrast modes.

## Decision

1. **Eight first-class themes** defined in `src/data/themes.ts` and backed by CSS custom properties in `src/index.css`: `mushaf` (default), `light`, `sepia`, `sage`, `elder`, `kids`, `dark`, and `oled`.
2. **Semantic tokens only**: Components consume semantic design tokens rather than hardcoded light/dark palette classes.
3. **Adaptive accessibility**: Preserve `elderComfort` and `autoNightMode` preferences across cloud sync merges, enforce `>=44px` touch targets on mobile, apply `dir="rtl"` with Arabic font tokens for Quranic/Arabic text, and use `min-w-0` on flex/grid children so narrow viewports never trigger horizontal scrolling.
4. **In-app overlays over native dialogs**: Use `BottomSheet` and `showToast` instead of `window.alert`, `window.confirm`, or `window.open`.

## Alternatives Considered

1. **Simple light/dark toggle**: Rejected because it fails to serve Mushaf parchment comfort, OLED night reading, kids, and elder accessibility modes.
2. **Per-theme React component forks**: Rejected due to maintenance cost and behavioral drift; CSS variables keep a single component tree.

## Consequences

- **Positive**: Cohesive multi-generational UX from a single set of components, safe theming without regressions, and reliable mobile/desktop responsiveness.
- **Negative / Trade-offs**: Every new component must be checked against semantic tokens, RTL direction, and overflow constraints (e.g., `min-w-0`).
- **Verification**: Visual/manual checks across key themes (`mushaf`, `dark`, `oled`, `elder`, `kids`) and responsive breakpoints; code review checks for hardcoded colors and missing `min-w-0`.

## Related Docs

- [Design System & UX](../architecture/DESIGN_SYSTEM_AND_UX.md)
- [Coding Guidelines](../standards/CODING_GUIDELINES.md)
