# AGENTS.md — Nimat - Live with Islam Engineering Contract

> **Single Source of Truth**: This file is the canonical entrypoint for **all** AI coding assistants (Google AI Studio, Antigravity, Gemini CLI, GitHub Copilot, Claude Code, and others) and human contributors. Do not duplicate these rules into tool-specific files—keep tool files as thin redirects here.

## 1. Project Identity & Mission

- **Name**: Nimat - Live with Islam — *Learn · Worship · Inspire* (Capacitor `appId`: `noor.al.huda.app` pending legacy Play Store package ID)
- **Type**: Full-stack offline-first Progressive Web App (React 19 + TypeScript + Vite 8 + Tailwind v4 + Express + Firebase + Capacitor 9)
- **Sacred Pledge**: Core Quran, Hadith, Hifz, Prayer Times, Qibla, Tasbeeh, Fasting/Qada, Zakat, Hijri Calendar, and Learning Library remain **free, ad-free, and offline-capable forever**. Paid Plus Core and modular Add-Ons fund only server-side AI compute (AI Scholar, Recitation Tutor, Spoken Teacher Voice).
- **Database**: Firebase Firestore (project/database configured in `firebase-applet-config.json`).

## 2. Quick Verification Commands

| Task | Command |
| --- | --- |
| Dev server (Express + Vite middleware on port 3000) | `npm run dev` |
| TypeScript type check | `npm run lint` (`tsc --noEmit`) |
| Unit tests (`node:test` + `tsx`) | `npm test` |
| Production web build | `npm run build` |
| Firestore security rules lint | `npx eslint firestore.rules` |
| Native / Capacitor builds | `npm run build:native` / `npm run build:capacitor` |
| Production server start | `npm start` (`node server.ts`) |

## 3. Non-Negotiable Guardrails

### Islamic Domain & Fiqh Standards
- **Zero tolerance for impermissible content**: Never display, calculate, suggest, or validate anything contrary to authentic Islamic teachings (see [docs/domain/ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md](docs/domain/ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md)).
- **Legal classifications**: Strictly distinguish between **Fard / Wajib** (obligatory), **Sunnah Mu'akkadah** (emphasized Sunnah), **Sunnah Ghair Mu'akkadah / Mustahabb / Nafl** (voluntary), **Mubah** (permissible), **Makruh** (disliked), and **Haram** (forbidden).
- **No fatwa generation**: AI Scholar is an educational citation assistant, not a Mufti. Always defer complex, personal, or disputed questions to qualified local scholars.
- **Sacred text & media integrity**: Preserve Uthmanic Arabic text with zero alterations, cite authentic Hadith gradings, forbid depictions of Prophets or Angels, and use pure vocal audio with zero musical instruments.

### Security & Auth
- **Keep `GEMINI_API_KEY` strictly server-side** inside `server.ts`. Never reference `process.env.GEMINI_API_KEY` in `src/`, and never expose it via Vite `define` or `VITE_*` variables.
- **No unsafe HTML/eval APIs**: Never use `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval`, or `new Function`. Validate external links with `isValidHttpsUrl`.
- **Iframe & Popup Auth safety**: Do **not** add `X-Frame-Options` or `Cross-Origin-Opener-Policy: same-origin` headers (they break embedded previews and Google `signInWithPopup`).
- **Single-owner Firestore isolation**: All personal data lives under `/users/{userId}` and requires `email_verified == true` for writes. Never bypass `firestore.rules`.
- **Server-authoritative entitlements**: Client UI checks are for UX only. `server/entitlementGuard.ts` is the authoritative gate for quotas, Plus Core, and strict Add-On rules (e.g., `ai_recitation_voice` and `ai_recitation_personas` strictly require the `voice_coach` Add-On—even during trials/previews).

### Product & UX
- **Offline-first sacred core**: Never block Quran, Hadith, Hifz, Prayer Times, Qibla, Tasbeeh, or local calendar tools on network connectivity or sign-in.
- **Design tokens only**: Use semantic Tailwind classes backed by CSS variables in `src/index.css` so all 8 themes (`mushaf` default through `oled`) stay legible and WCAG-compliant.
- **Mobile & RTL discipline**: Respect 44px minimum touch targets on mobile, `min-w-0` on flex/grid children to prevent horizontal scrollbars, and `dir="rtl"` with Arabic font tokens for Arabic text.
- **No `window.alert` / `window.open` / `confirm`**: Use app `BottomSheet`, `showToast`, and accessible `<a rel="noopener noreferrer">` links instead.

### Engineering Hygiene
- **Zero `any` and strict sanitization**: Never introduce `: any` or `as any`. Validate and bound all external/persisted inputs (especially arrays and maps written to Firestore).
- **Clean resource disposal**: Always clean up event listeners, timers, `AbortController`s, and audio/sensor subscriptions on unmount.
- **Surgical changes**: Respect existing contracts (especially `useApp()` and route URLs). Extract pure zero-dependency helpers when adding non-trivial logic so `npm test` can cover them directly.
- **No mock stubs or fake fallbacks** in production paths.

## 4. Progressive-Disclosure Routing Table

Start with **1–3 relevant docs** to avoid irrelevant token burn, **and escalate automatically** whenever a change crosses layers, touches shared contracts, security, billing/quotas, or Islamic rulings. See [docs/standards/AGENTIC_WORKFLOW.md](docs/standards/AGENTIC_WORKFLOW.md) for the full lifecycle, impact matrix, risk-based review tiers, owner risk-notification protocol, and prompt templates.

| If your task involves… | Read first |
| --- | --- |
| Agent workflow, impact matrix, review tiers, prompt bank | [docs/standards/AGENTIC_WORKFLOW.md](docs/standards/AGENTIC_WORKFLOW.md) |
| Islamic fiqh standards, legal classifications, sacred guardrails | [docs/domain/ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md](docs/domain/ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md) |
| Features, tabs, user flows, pricing, sacred rules | [docs/product/PRODUCT_AND_FEATURES.md](docs/product/PRODUCT_AND_FEATURES.md) |
| App shell, contexts, routing, bundling, Capacitor | [docs/architecture/SYSTEM_ARCHITECTURE.md](docs/architecture/SYSTEM_ARCHITECTURE.md) |
| `localStorage`, Firestore sync, sanitizers, Hijri reminders | [docs/architecture/DATA_SYNC_AND_OFFLINE.md](docs/architecture/DATA_SYNC_AND_OFFLINE.md) & `firebase-blueprint.json` |
| Auth, JWTs, quotas, Add-Ons, Firestore rules | [docs/architecture/SECURITY_AUTH_AND_ENTITLEMENTS.md](docs/architecture/SECURITY_AUTH_AND_ENTITLEMENTS.md), `security_spec.md` & `firestore.rules` |
| `/api/ai/*`, Gemini models, SSE streaming, TTS | [docs/architecture/AI_AND_SERVER_ENDPOINTS.md](docs/architecture/AI_AND_SERVER_ENDPOINTS.md) |
| Themes, CSS tokens, UI primitives, RTL, layout | [docs/architecture/DESIGN_SYSTEM_AND_UX.md](docs/architecture/DESIGN_SYSTEM_AND_UX.md) |
| Writing or refactoring code | [docs/standards/CODING_GUIDELINES.md](docs/standards/CODING_GUIDELINES.md) |
| Writing tests or verifying quality | [docs/standards/TESTING_AND_QUALITY.md](docs/standards/TESTING_AND_QUALITY.md) |
| Env vars, deploys, PWA, mobile, rollback | [docs/standards/PRODUCTION_AND_RELEASE.md](docs/standards/PRODUCTION_AND_RELEASE.md) |
| Complex trade-offs, ambiguity, or debugging strategy | [docs/standards/ADVANCED_THINKING.md](docs/standards/ADVANCED_THINKING.md) |
| Understanding *why* a past decision was made | [docs/decisions/README.md](docs/decisions/README.md) |
| Known pitfalls, past bugs, tech debt, roadmap | [docs/history/BUGS_AND_LESSONS_LEARNED.md](docs/history/BUGS_AND_LESSONS_LEARNED.md) & [docs/history/TECH_DEBT_AND_ROADMAP.md](docs/history/TECH_DEBT_AND_ROADMAP.md) |

### Task Playbooks (Step-by-Step Checklists)

- Add or change a feature → [docs/playbooks/01-add-or-modify-feature.md](docs/playbooks/01-add-or-modify-feature.md)
- Investigate and fix a bug → [docs/playbooks/02-bug-fix-and-root-cause.md](docs/playbooks/02-bug-fix-and-root-cause.md)
- Change Firestore schema or rules → [docs/playbooks/03-firestore-schema-and-rules.md](docs/playbooks/03-firestore-schema-and-rules.md)
- Add or modify an AI endpoint / quota → [docs/playbooks/04-ai-endpoint-and-entitlements.md](docs/playbooks/04-ai-endpoint-and-entitlements.md)
- Run a code / architecture / security review → [docs/playbooks/05-code-architecture-security-review.md](docs/playbooks/05-code-architecture-security-review.md)
- Prepare a production release or hotfix → [docs/playbooks/06-production-release-and-hotfix.md](docs/playbooks/06-production-release-and-hotfix.md)

## 5. Mandatory Change-to-Doc Update Matrix

Before finishing **any** meaningful task, update the matching living docs so the knowledge base never drifts from reality:

| Change Made | Required Updates Before Finishing |
| --- | --- |
| New or modified feature, tab, or user flow | `docs/product/PRODUCT_AND_FEATURES.md`, `docs/history/CHANGELOG.md`, relevant tests |
| Bug fix | `docs/history/BUGS_AND_LESSONS_LEARNED.md` (root cause + prevention), regression test if pure/feasible, `docs/history/CHANGELOG.md` |
| Architectural, product, or policy decision | New ADR in `docs/decisions/` (use `0000-adr-template.md`; mark old ADR `Superseded` rather than rewriting it) + `docs/decisions/README.md` |
| Firestore schema, sync, or rules change | `firebase-blueprint.json`, `firestore.rules`, `security_spec.md`, `docs/architecture/DATA_SYNC_AND_OFFLINE.md`, run `npx eslint firestore.rules` |
| AI endpoint, model, or quota change | `docs/architecture/AI_AND_SERVER_ENDPOINTS.md`, verify client/server parity in `SECURITY_AUTH_AND_ENTITLEMENTS.md` |
| Design token, theme, or UI primitive change | `docs/architecture/DESIGN_SYSTEM_AND_UX.md` |
| Build, env var, deploy, or release change | `.env.example` (if new var), `docs/standards/PRODUCTION_AND_RELEASE.md`, `docs/history/CHANGELOG.md` |
| Tech debt introduced or paid down | `docs/history/TECH_DEBT_AND_ROADMAP.md` |

## 6. Definition of Done

1. Relevant playbook checklist completed, ripple effects checked, and scope kept tight.
2. Required living docs updated per Section 5.
3. Verification passes: `npm test`, `npm run lint`, `npm run build` (plus `npx eslint firestore.rules` if rules changed).
4. Final summary states what changed, what was verified, and any residual risks, unverified areas, or owner/scholar decisions needed.
