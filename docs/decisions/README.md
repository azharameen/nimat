# Architecture Decision Records (ADRs)

This directory records **why** significant product, architecture, security, and engineering decisions were made in **Nimat - Live with Islam**.

## Lifecycle & Rules

- **Immutable history**: Never silently rewrite an accepted ADR to hide a past decision.
- **Superseding**: When a decision changes, create a **new** numbered ADR, set its status to `Accepted`, and update the previous ADR's status to `Superseded by ADR-XXXX`.
- **Statuses**:
  - `Proposed` — Under discussion or awaiting sign-off.
  - `Accepted` — Active standard enforced across the codebase.
  - `Superseded` — Replaced by a newer ADR (linked in the status line).
  - `Deprecated` — No longer applicable (kept for historical context).
- **Template**: Start every new record by copying [`0000-adr-template.md`](0000-adr-template.md).

## Index

| ADR | Title | Status | Area |
| --- | --- | --- | --- |
| [0000](0000-adr-template.md) | ADR Template | Reference | Process |
| [0001](0001-offline-first-sacred-core.md) | Offline-First Sacred Core | Accepted | Product / Architecture |
| [0002](0002-strict-single-owner-firestore-isolation.md) | Strict Single-Owner Firestore Isolation | Accepted | Security / Data |
| [0003](0003-server-side-gemini-proxy-and-monotonic-quotas.md) | Server-Side Gemini Proxy and Monotonic Quotas | Accepted | AI / Security |
| [0004](0004-strict-voice-coach-addon-parity.md) | Strict `voice_coach` Add-On Entitlement Parity | Accepted | Monetization / Security |
| [0005](0005-multi-generational-eight-theme-design-system.md) | Multi-Generational Eight-Theme Design System | Accepted | UX / Design System |
| [0006](0006-hijri-events-typing-sanitization-and-reminders.md) | Hijri Events Typing, Sanitization, and Reminders | Accepted | Data / Worship |
| [0007](0007-firestore-degraded-mode-and-offline-resilience.md) | Firestore Degraded Mode and Offline Resilience | Accepted | Reliability / Sync |
| [0008](0008-pure-domain-helpers-for-testability.md) | Pure Zero-Dependency Domain Helpers for Testability | Accepted | Architecture / Testing |
| [0009](0009-bundled-json-and-remote-config-content-layer.md) | Bundled Offline JSON and Optional Remote Config Content Layer | Accepted | Architecture / Data |
| [0010](0010-multi-madhhab-guides-and-verified-events.md) | Multi-Madhhab Practice Guides and Verified-Only Islamic Events | Accepted | Product / Domain |
| [0011](0011-five-pillar-information-architecture.md) | Five-Pillar Information Architecture & Legacy Route Adapter | Superseded by ADR-0012 | Product / Architecture / UX |
| [0012](0012-standalone-quran-hadith-and-hub-overview.md) | Standalone Quran & Hadith Pillars and Overview-First Grouped Hub | Accepted | Product / Architecture / UX |
| [0013](0013-standalone-ai-scholar-and-layout-polish.md) | Standalone Full-Screen AI Scholar, Scroll Restoration & Edge-Aware Plain-English Tooltips | Superseded by ADR-0017 | Product / Architecture / UX |
| [0014](0014-rebrand-to-nimat-live-with-islam.md) | Rebrand Display Name to Nimat - Live with Islam | Accepted | Product / Branding / Release |
| [0015](0015-dual-environment-firebase-dev-and-prod.md) | Dual-Environment Firebase Setup (Dev Default + Prod Override) | Superseded by ADR-0016 | Architecture / Operations / Release |
| [0016](0016-single-project-nimat-ai-dual-app-release.md) | Single-Project `nimat-ai` Dual-App & Dual-Database Release Architecture | Accepted | Architecture / Operations / Release |
| [0017](0017-in-shell-account-settings-and-ai-scholar.md) | Routed Account Settings Page & In-Shell AI Scholar Workspace | Accepted | Product / Architecture / UX |
