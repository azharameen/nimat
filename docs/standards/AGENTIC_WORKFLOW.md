# Agentic Development Workflow

This is the single, provider-agnostic operating manual for **Noor al-Huda** across Google AI Studio, Antigravity, Gemini CLI, GitHub Copilot, Claude Code, and human contributors. It complements [`../../AGENTS.md`](../../AGENTS.md) without duplicating rules in other docs.

> **Core Principle — Quality Never Loses to Token Savings**: Start with a lean **1–3 docs** to skip *irrelevant* context, **never** as a hard cap that blinds you to impacted layers, security invariants, or Islamic rulings. Save tokens through *precision*, never through guesswork or skipped checks.

---

## 1. Standard 6-Step Lifecycle

```text
┌───────────────────┐     ┌──────────────────────┐     ┌─────────────────────┐
│  1. Classify Task │ ──▶ │ 2. Smart Read Budget │ ──▶ │  3. Impact & Risk   │
│  UI / Bug / Data  │     │ Start w/ 1–3 docs;   │     │  Check impacted     │
│  AI / Fiqh / Rel. │     │ escalate if coupled  │     │  layers & warn/plan │
└───────────────────┘     └──────────────────────┘     └──────────┬──────────┘
                                                                  │
                                                                  ▼
┌───────────────────┐     ┌──────────────────────┐     ┌─────────────────────┐
│ 6. Handoff + Risks│ ◀── │ 5. Update Living Docs│ ◀── │ 4. Edit & Verify    │
│ Summary, checks,  │     │ Changelog, lessons,  │     │ Minimal safe fix +  │
│ & open risks/notes│     │ ADRs (only what moved)│    │ tests/lint/review   │
└───────────────────┘     └──────────────────────┘     └─────────────────────┘
```

1. **Classify Task**: Identify the task type, risk tier, and whether any Islamic/sacred domain surface is touched.
2. **Smart Read Budget**: Open **1–3 starting docs** plus the matching playbook. Escalate immediately if a mandatory trigger below applies.
3. **Impact & Risk Check**: Trace callers, shared contracts, persistence, security rules, and domain invariants before editing. Stop and ask the owner if the change is irreversible, breaking, or involves uncertain fiqh (*Ikhtilaf*).
4. **Edit & Verify**: Apply the smallest durable fix following existing patterns, add unit tests for pure logic, and run the required verification commands.
5. **Update Living Docs**: Update only the docs affected by your change (see Section 5).
6. **Handoff + Risk Disclosure**: Give a concise summary of what changed, what was verified, and any residual risks or items needing owner/scholar review.

---

## 2. Dynamic Read-Budget Escalation Triggers

Expand past the 1–3 starting docs **automatically** whenever any condition holds:

- The change touches a shared contract (`useApp()`, `src/types/app.ts`, `loadAndMergeCloudState`, `server/entitlementGuard.ts`).
- The change crosses **2+ layers** (e.g., Worship UI + Firestore rules + reminders).
- Security, authentication, Firestore rules, billing, quotas, or Add-Ons are affected.
- Any Quranic text, Hadith citation, prayer/fasting/Zakat rule, AI Scholar prompt, or spiritual audio/media is modified.
- Initial inspection reveals unexpected coupling, a past regression pattern, or a conflict with an accepted ADR.

---

## 3. Requirement-to-Docs Routing Matrix

| Task Type | Start With (1–3 Docs) | Playbook | Escalate Automatically If… | Usually Skip |
| --- | --- | --- | --- | --- |
| **UI / Styling / Responsive tweak** | `DESIGN_SYSTEM_AND_UX.md`, `CODING_GUIDELINES.md` | [01](../playbooks/01-add-or-modify-feature.md) | New worship labels → `ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md`; shared state → `SYSTEM_ARCHITECTURE.md` | `AI_AND_SERVER_ENDPOINTS.md`, `PRODUCTION_AND_RELEASE.md`, `firestore.rules` |
| **New Sacred / Worship feature** | `ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md`, `PRODUCT_AND_FEATURES.md`, `DESIGN_SYSTEM_AND_UX.md` | [01](../playbooks/01-add-or-modify-feature.md) | Persists data → `DATA_SYNC_AND_OFFLINE.md` + `firebase-blueprint.json` + [03](../playbooks/03-firestore-schema-and-rules.md) | `AI_AND_SERVER_ENDPOINTS.md`, `PRODUCTION_AND_RELEASE.md` |
| **Bug fix** | `BUGS_AND_LESSONS_LEARNED.md`, `CODING_GUIDELINES.md` (+ 1 area doc) | [02](../playbooks/02-bug-fix-and-root-cause.md) | Root cause involves sync/rules/AI/fiqh → add the matching doc and playbook | Unrelated feature/release docs |
| **Firestore schema / sync / rules** | `DATA_SYNC_AND_OFFLINE.md`, `firebase-blueprint.json`, `firestore.rules` | [03](../playbooks/03-firestore-schema-and-rules.md) | Auth/permission changes → `SECURITY_AUTH_AND_ENTITLEMENTS.md` + `security_spec.md` | `DESIGN_SYSTEM_AND_UX.md`, `AI_AND_SERVER_ENDPOINTS.md` |
| **AI endpoint / quota / Add-On** | `AI_AND_SERVER_ENDPOINTS.md`, `SECURITY_AUTH_AND_ENTITLEMENTS.md` (+ `ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md` for Scholar/Recitation) | [04](../playbooks/04-ai-endpoint-and-entitlements.md) | Env vars/deploys → `PRODUCTION_AND_RELEASE.md` + `.env.example` | `DATA_SYNC_AND_OFFLINE.md` (unless usage schema changes) |
| **Code / architecture / security review** | `TECH_DEBT_AND_ROADMAP.md`, `SECURITY_AUTH_AND_ENTITLEMENTS.md`, `CODING_GUIDELINES.md` | [05](../playbooks/05-code-architecture-security-review.md) | Audits worship/AI features → `ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md` + `ADVANCED_THINKING.md` | — (review scales to scope) |
| **Production release / hotfix** | `PRODUCTION_AND_RELEASE.md`, `TESTING_AND_QUALITY.md`, `TECH_DEBT_AND_ROADMAP.md` | [06](../playbooks/06-production-release-and-hotfix.md) | Schema/rule changes → `firestore.rules` + [03](../playbooks/03-firestore-schema-and-rules.md) | Unrelated feature catalogs |

*(All doc names above resolve inside `docs/domain/`, `docs/product/`, `docs/architecture/`, `docs/standards/`, or `docs/history/` — see [`../README.md`](../README.md).)*

---

## 4. Code-to-Architecture, Standards & Doc Impact Matrix

Use this table during **Step 3 (Impact & Risk Check)** so ripple effects are never missed:

| Application Area | Connected Layers to Check | Key Invariants & Standards | Tests / Checks | Docs to Update |
| --- | --- | --- | --- | --- |
| **Worship & Hijri Calendar** | `src/types/app.ts`, `islamicEventSanitizers.ts`, `syncRepository.ts`, `messagingService.ts`, `firestore.rules` | Legal labels (*Fard*, *Sunnah*, *Nafl*, forbidden fasting days); bounded arrays; safe numeric parsing (no `NaN`); indexed grid lookup; reminders wired | `npm test`, `npm run lint`, `npx eslint firestore.rules` (if rules touched) | `PRODUCT_AND_FEATURES.md`, `DATA_SYNC_AND_OFFLINE.md` (if persisted), `CHANGELOG.md` |
| **Quran, Hifz & Hadith** | `quranTextParser`, `HifzStudio`, `Hadith` data, audio/recitation playback | Uthmanic text untouched; separation of text vs. commentary; authentic Hadith citations; Tajweed respect; pure vocal audio only; offline-first | `npm test`, `npm run lint`, `npm run build` | `PRODUCT_AND_FEATURES.md`, `CHANGELOG.md` (ADR if text/model changes) |
| **Home, Themes & Shared UI** | All 8 themes (`src/data/themes.ts`), `src/index.css`, RTL layouts, mobile `>=44px` touch targets | Semantic CSS tokens only; `min-w-0` on flex/grid children; no `window.alert`/`open`/`confirm`; both banners stay visible when active | `npm run lint`, `npm run build`, spot-check `mushaf`/`dark`/`elder` + mobile/desktop | `DESIGN_SYSTEM_AND_UX.md`, `CHANGELOG.md` |
| **State, Offline Cache & Cloud Sync** | `AppContext.tsx` (`useApp()` contract), `syncRepository.ts`, `RemoteConfigContext.tsx`, `firebase-blueprint.json`, `firestore.rules` | Explicit merge of **every** preference (never drop `autoNightMode`/`elderComfort`); `isFirestoreDegraded()` guards; one-time boot config fetch; local-first core | `npm test`, `npm run lint`, `npx eslint firestore.rules` | `DATA_SYNC_AND_OFFLINE.md`, `firebase-blueprint.json`, `CHANGELOG.md` |
| **Server AI, Quotas & Add-Ons** | `server.ts`, `server/entitlementGuard.ts`, `subscriptionCatalogService.ts`, `entitlementService.ts`, `recitationService.ts` | `GEMINI_API_KEY` server-only; strict `voice_coach` Add-On parity (no trial bypass); `400` before `403` on invalid input; `AbortSignal.timeout`; caught `verifier.verify()`; no fatwa generation | `npm test` (entitlement & token tests), `npm run lint`, `npm run build` | `AI_AND_SERVER_ENDPOINTS.md`, `SECURITY_AUTH_AND_ENTITLEMENTS.md`, `CHANGELOG.md` |
| **Security Rules & Auth** | `firestore.rules`, `firestore.rules.test.ts`, `security_spec.md`, `firebase-blueprint.json`, `SUPER_ADMIN_EMAIL` (3 locations) | `/users/{userId}` isolation; `email_verified == true` for writes; bounded arrays/maps; no `X-Frame-Options` or `COOP: same-origin` | `npx eslint firestore.rules`, `npm test`, `npm run lint` | `SECURITY_AUTH_AND_ENTITLEMENTS.md`, `security_spec.md`, `CHANGELOG.md` |
| **Build, PWA & Mobile Shell** | `package.json`, `vite.config.ts`, `capacitor.config.json`, `.env.example` | Keep offline precache intact; never expose secrets via `VITE_*` or Vite `define`; verify `noor.al.huda.app` config | `npm run build`, `npm run lint`, `npm run build:native` / `build:capacitor` (when relevant) | `PRODUCTION_AND_RELEASE.md`, `.env.example`, `CHANGELOG.md` |

---

## 5. Risk-Level Review Trigger Matrix

Match review rigor to blast radius—and **always** layer the Sacred / Islamic trigger on top when religious content is involved:

| Tier | Trigger Examples | Required Review & Verification |
| --- | --- | --- |
| **Low Risk** | Copy polish, minor spacing, isolated non-shared styling | Self-check semantic tokens + `min-w-0` + `npm run lint` / `npm run build` |
| **Medium Risk** | New feature, shared helper, new synced field, calendar/layout logic | Matching playbook checklist + ripple-effect check across callers + unit tests for pure logic + theme/RTL/responsive spot-check + `npm test`, `npm run lint`, `npm run build` |
| **High Risk** | Auth, `firestore.rules`, AI endpoints, quotas/Add-Ons, `useApp()` contract changes, production releases/hotfixes | Full Playbook [03](../playbooks/03-firestore-schema-and-rules.md) / [04](../playbooks/04-ai-endpoint-and-entitlements.md) / [05](../playbooks/05-code-architecture-security-review.md) / [06](../playbooks/06-production-release-and-hotfix.md) review + `npx eslint firestore.rules` + client/server parity check + regression tests + ADR if an invariant changes |
| **Sacred / Islamic Domain** *(Independent Overlay)* | Any Quran, Hadith, Prayer, Qibla, Fasting, Zakat, Hijri ruling, AI Scholar prompt, or spiritual audio/media change | Mandatory checklist from [`ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md`](../domain/ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md): accurate legal class (*Fard/Wajib*, *Sunnah Mu'akkadah*, *Nafl*, *Mubah*, *Makruh*, *Haram*), no-fatwa disclaimer, authentic citations, pure vocal audio, no Prophet/Angel imagery |

---

## 6. Risk Mitigation & Owner Notification Protocol

1. **Mitigate First (Safe & In-Scope)**: Automatically guard risks you can fix cleanly within scope—bounds checks, safe numeric parsing, offline degraded-mode fallbacks, explicit cloud-merge handling, client/server entitlement parity tests, and cleanup of timers/listeners/`AbortController`s.
2. **Stop & Ask the Owner Before Proceeding** when a change involves:
   - Irreversible data, schema, or `firestore.rules` changes that could break older clients or drop user records.
   - Breaking changes to `useApp()`, route URLs, or monetization/Add-On boundaries.
   - Potential server-side AI cost/quota exposure or new paid dependencies.
   - Ambiguous or disputed Islamic rulings (*Ikhtilaf*), new worship practices, or sensitive religious wording.
3. **Always Report Residual Risks in Handoff**: Even when all checks pass, plainly disclose anything that could not be fully verified or carries a trade-off—such as manual device checks needed (microphone, compass sensors, native Capacitor), visual verification across all 8 themes, un-migrated tech debt touched nearby, or recommended review by a qualified local scholar.

---

## 7. When, What & How to Update Living Docs

- **Trivial change** (typo, 1-line spacing tweak): Skip doc churn unless it fixes a visible user bug (then add a brief line to `CHANGELOG.md`).
- **Feature or UX change**: Update `PRODUCT_AND_FEATURES.md` + `CHANGELOG.md` (+ `DESIGN_SYSTEM_AND_UX.md` if tokens/primitives changed).
- **Bug fix**: Add a root-cause entry (`Symptom`, `Root Cause`, `Fix`, `Prevention Rule`) to `BUGS_AND_LESSONS_LEARNED.md` + brief entry in `CHANGELOG.md`.
- **Schema / Rules / AI / Entitlement change**: Follow the exact synchronized update list in [`AGENTS.md`](../../AGENTS.md) Section 5 (never leave client, server, blueprint, and docs out of sync).
- **Architectural / Policy decision**: Copy `docs/decisions/0000-adr-template.md` into the next numbered ADR, index it in `docs/decisions/README.md`, and mark any replaced ADR as `Superseded by ADR-XXXX` (**never** silently rewrite accepted history).
- **Tech debt introduced or paid down**: Update `TECH_DEBT_AND_ROADMAP.md` (with exact module status, not vague wishes).

---

## 8. Smart Token-Saving Rules ("Precision, Not Blindness")

- Load only the 1–3 starting docs for your task—**escalate** only when a trigger in Section 2 fires.
- Search with targeted `grep` before opening large files (especially the 1,000+ line modules listed in `TECH_DEBT_AND_ROADMAP.md`).
- Read whole small files once; read targeted 150–250 line windows around matches in oversized files.
- Never re-read docs already loaded earlier in the same task.
- Batch independent file reads, searches, and verification commands in parallel.
- Keep diffs surgical; do not refactor unrelated working modules during a bug fix or small feature.

---

## 9. Copy-Paste Prompt Templates

Use these short prompts with any AI assistant to trigger the right workflow immediately:

- **Feature / UI Change**:
  > Follow `AGENTS.md` and `AGENTIC_WORKFLOW.md` (Playbook 01). Implement: *[describe feature]*. Check impacted layers across themes/RTL/offline/state, verify tests/lint/build, update affected docs, and note any residual risks.
- **Root-Cause Bug Fix**:
  > Follow `AGENTS.md` and Playbook 02. Fix: *[symptom & steps]*. Check `BUGS_AND_LESSONS_LEARNED.md` first, fix the root cause (add regression test if pure), verify, log the lesson in `docs/history/`, and list any related risk areas checked.
- **Islamic / Worship Feature**:
  > Follow `AGENTS.md`, `ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md`, and Playbook 01. Implement: *[describe feature]*. Verify legal classification (*Fard/Wajib*, *Sunnah Mu'akkadah*, *Nafl*, *Makruh*, *Haram*), authentic sourcing, and flag any fiqh nuance (*Ikhtilaf*) for my review before finalizing.
- **Firestore Schema / Security Rules**:
  > Follow `AGENTS.md` and Playbook 03. Change: *[describe field/rule]*. Keep types, sanitizers, `loadAndMergeCloudState`, `firebase-blueprint.json`, `firestore.rules`, and `security_spec.md` aligned. Stop and ask before any breaking change.
- **AI Endpoint / Entitlements**:
  > Follow `AGENTS.md` and Playbook 04. Update: *[describe AI/quota change]*. Keep `GEMINI_API_KEY` server-only, preserve strict client/server Add-On parity (including `voice_coach`), validate inputs before auth/cost, update tests and docs, and flag any billing/quota risk.
- **Risk-Based Review**:
  > Follow `AGENTS.md` and Playbook 05. Review *[area/change]* for security, offline resilience, client/server parity, Islamic domain compliance, and regressions. Group findings by severity, fix safe high-signal issues, and list remaining risks needing my decision.
