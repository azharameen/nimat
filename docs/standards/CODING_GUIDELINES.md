# Coding Guidelines & Engineering Standards

## 1. TypeScript Standards

- **Zero `any`**: Never use `: any` or `as any`. Model external payloads as `unknown` and narrow/sanitize them explicitly.
- **Minimize unsafe assertions**: Avoid `as unknown as ...` casts; extend canonical interfaces (e.g., `src/types/app.ts`) when adding new fields.
- **Top-level imports**: Place all imports at the top of files; use `import type` for type-only imports.
- **Explicit bounds & finite checks**: Always guard numeric user inputs and parsed JSON with `Number.isFinite(...)` before clamping or storing. Never let `NaN` or `Infinity` enter state or Firestore.
- **Standard enums / literal unions**: Prefer string literal unions matching existing types (`AppTab`, `ThemeMode`, `IslamicEventCategory`).

## 2. Architecture & Modularity Rules

- **Pure domain logic first**: Place validation, math, parsing, and merge helpers in zero-dependency modules (like `src/utils/islamicEventSanitizers.ts`, `src/services/sm2.ts`, `src/services/zakatCalculator.ts`) so they are reusable and directly unit-testable in Node without initializing Firebase.
- **Thin UI components**: Keep complex state normalization and I/O out of JSX render bodies.
- **Stable references**: Memoize React context provider values (`useMemo`), derived maps/indexes, and `useMemo` inputs (never pass fresh `?? []` literals directly into dependency arrays).
- **Avoid O(n²) render loops**: Pre-index repeated lookups into a `Map` or `Set` (e.g., Hijri calendar cells use `eventsByMonthDay` Map rather than filtering per day).
- **Keep large modules incremental**: Do not rewrite working 1,000+ line views wholesale for small fixes. Make targeted, surgical edits unless a dedicated refactor is planned.

## 3. React & Resource Safety

- **Always clean up side effects**: Every `addEventListener`, `setInterval`, `setTimeout`, `AbortController`, audio stream, and magnetometer listener must clean up in its `useEffect` return handler.
- **Catch async event handler rejections**: Attach `.catch(...)` to fire-and-forget promises inside DOM/window event listeners (`online`, `noor:remote-config-updated`).
- **Error recovery**: Keep `ErrorBoundary` wrapped around the router with both **Try Again** (state reset) and **Reload App** options.
- **Controlled numeric inputs**: Store editable numeric form fields as text strings (`'1'`) while typing and validate/clamp on blur and submit so clearing a field does not produce `NaN`.

## 4. Styling & Layout Conventions

- **Tailwind v4 + semantic tokens only**: Never hardcode raw hex colors for standard UI chrome; use `bg-canvas`, `bg-surface`, `text-ink`, `text-accent`, `border-hairline`, etc.
- **Prevent horizontal overflow**: Add `min-w-0` to flex/grid parents and text wrappers, allow action rows to wrap, and use `overflow-hidden` carefully on grid cards.
- **Reuse UI primitives**: Import `Input`, `Select`, `Textarea`, `Button`, `BottomSheet`, `EmptyState`, and `SurfaceCard` from `src/components/ui`.
- **Single global CSS**: Keep global styles in `src/index.css`; do not add extra `.css` files.

## 5. Express Server Standards

- **Reuse shared middleware**: Route AI endpoints through `authorizeAiRoute(...)` and `mapGeminiError(...)` in `server.ts`.
- **Validate input shape before entitlement checks**: Return `400` for bad inputs (e.g., unsupported `voiceName` or empty text) before checking paid add-on gates.
- **Timeout every outbound fetch**: Always pass `AbortSignal.timeout(...)` on upstream HTTP calls.
- **Never leak internals**: Return friendly JSON error messages to clients; keep raw stack traces and upstream errors in server logs only.

## 6. Naming & Hygiene

- Files: `PascalCase.tsx` for React components; `camelCase.ts` for services/utils/hooks/data.
- Zero unused imports, zero dead code, zero duplicate comments, zero empty `catch {}` blocks without a brief explanation comment.
