# Nimat - Live with Islam Knowledge Base

Welcome to the provider-agnostic engineering and product knowledge base for **Nimat - Live with Islam** (*Learn · Worship · Inspire*).

Start with [`../AGENTS.md`](../AGENTS.md) for the compact entrypoint contract, non-negotiable guardrails, verification commands, and the mandatory Change-to-Doc Update Matrix.

## Structure

| Folder | Purpose | When to Read |
| --- | --- | --- |
| [`domain/`](domain/ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md) | Islamic fiqh standards, legal classifications (Fard, Sunnah, Nafl, Makruh, Haram), sacred guardrails | Before adding or modifying any Islamic content, worship logic, or AI prompt |
| [`product/`](product/PRODUCT_AND_FEATURES.md) | Product mission, personas, complete feature catalog, user journeys, monetization commitment | Planning or modifying features, UX flows, or pricing rules |
| [`architecture/`](architecture/SYSTEM_ARCHITECTURE.md) | System boundaries, data/sync, security/auth/entitlements, AI server routes, design system | Modifying architecture, state, APIs, rules, or visual primitives |
| [`architecture/MULTI_DEVICE_ARCHITECTURE_AND_ROADMAP.md`](architecture/MULTI_DEVICE_ARCHITECTURE_AND_ROADMAP.md) | 8-tier multi-device capability matrix, companion sync contracts, Linked Devices UI, daily Deen roadmap | Planning or implementing multi-device sync, Watch/TV bridges, or Linked Devices UI |
| [`standards/`](standards/CODING_GUIDELINES.md) | Coding guidelines, [`AGENTIC_WORKFLOW.md`](standards/AGENTIC_WORKFLOW.md), testing standards, production/release checklists, advanced engineering thinking | Planning task flow, writing code, reviewing by risk, preparing releases, or debugging complex issues |
| [`decisions/`](decisions/README.md) | Architecture Decision Records (ADRs) explaining *why* decisions were made | Before changing an established pattern or proposing a major trade-off |
| [`playbooks/`](playbooks/01-add-or-modify-feature.md) | Reusable, vendor-neutral step-by-step checklists | Executing recurring tasks consistently across any AI assistant |
| [`history/`](history/CHANGELOG.md) | Living changelog, bug root-cause lessons, tech debt, and roadmap | Investigating regressions, planning refactors, or recording completed work |

## Existing Root-Level Authoritative Specs (Referenced, Never Duplicated)

- `firebase-blueprint.json` — Canonical Firestore entity schemas and collection paths
- `firestore.rules` — Enforced Firestore security rules
- `security_spec.md` — Security invariants and adversarial test matrix
- `firestore.rules.test.ts` — Security rules test suite
- `.env.example` — Environment variable template (names only, no secrets)

## Single-Source-of-Truth Rule

- Tool-specific files (`.github/copilot-instructions.md`, `GEMINI.md`, `CLAUDE.md`) contain **only** short pointers to `AGENTS.md`.
- Never copy rules or schemas into multiple files; link to the single authoritative document instead.
