# Playbook 01: Add or Modify a Feature

Use this provider-agnostic checklist whenever adding a new user-facing feature, tab, modal, or modifying an existing workflow in **Noor al-Huda**.

## 1. Frame & Sacred Pledge Check
- [ ] Confirm the feature respects the **Sacred Core Pledge** (core worship tools stay free, ad-free, and offline-capable forever).
- [ ] Load only the relevant reference docs from `AGENTS.md` (usually `PRODUCT_AND_FEATURES.md`, `DESIGN_SYSTEM_AND_UX.md`, and `SYSTEM_ARCHITECTURE.md`).
- [ ] Check `docs/decisions/README.md` to avoid contradicting an accepted ADR.
- [ ] Identify the smallest clean change that preserves existing `useApp()` contracts and route URLs.

## 2. Design & Contracts
- [ ] Define strict TypeScript interfaces first (zero `: any`, zero `as any`, avoid `as unknown as`).
- [ ] Put non-trivial validation, normalization, or math in a pure zero-dependency helper module so `npm test` can cover it directly (see [ADR-0008](../decisions/0008-pure-domain-helpers-for-testability.md)).
- [ ] If the feature persists data to Firestore, also follow [Playbook 03](03-firestore-schema-and-rules.md).
- [ ] If the feature calls Gemini or consumes a paid Add-On/quota, also follow [Playbook 04](04-ai-endpoint-and-entitlements.md).

## 3. Implementation Rules
- [ ] Use semantic Tailwind classes backed by CSS custom properties in `src/index.css` so all 8 themes (`mushaf` through `oled`) remain legible.
- [ ] Check mobile layout: `>=44px` touch targets, `min-w-0` on flex/grid children to prevent horizontal scrollbars, and `dir="rtl"` with Arabic font tokens for Arabic text.
- [ ] Use `BottomSheet` / `showToast` and `<a rel="noopener noreferrer">` instead of `window.alert`, `window.confirm`, or `window.open`.
- [ ] Validate external URLs with `isValidHttpsUrl`. Never use `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function`.
- [ ] Clean up listeners, timers, `AbortController`s, and media/sensor subscriptions in effect cleanups.

## 4. Verify
- [ ] Add or update unit tests in `tests/*.test.ts` for any pure helper logic.
- [ ] Run `npm test`, `npm run lint`, and `npm run build` (plus `npx eslint firestore.rules` if rules changed).
- [ ] Spot-check desktop & mobile widths, key themes (`mushaf`, `dark`, `elder`), and offline behavior if touching a sacred core flow.

## 5. Living Docs Update (Required)
- [ ] Update `docs/product/PRODUCT_AND_FEATURES.md` with the new/changed capability.
- [ ] Record the entry in `docs/history/CHANGELOG.md`.
- [ ] If a notable architectural decision was made, add a new ADR using `docs/decisions/0000-adr-template.md` and index it in `docs/decisions/README.md`.
- [ ] If tech debt was introduced or paid down, update `docs/history/TECH_DEBT_AND_ROADMAP.md`.
