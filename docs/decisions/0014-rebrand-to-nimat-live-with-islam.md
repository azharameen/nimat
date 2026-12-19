# ADR-0014: Rebrand Display Name to Nimat - Live with Islam

- **Status**: Accepted
- **Date**: 2026-12-19
- **Area**: Product / Branding / Release

## Context

The previous display name (**Noor al-Huda**) conflicted with existing Play Store apps and had limited domain availability. The product owner already maintains an older Android app named **Nimat** and chose to evolve this codebase as its successor under the full brand **Nimat - Live with Islam** with the tagline **Learn · Worship · Inspire**.

## Decision

Adopt the following canonical brand strings across all user-facing UI, HTML/SEO metadata, PWA manifest, Capacitor `appName`, service worker push fallbacks, share cards, error logs, and AI Scholar prompts:

- **Full display name**: `Nimat - Live with Islam`
- **Short name** (compact headers, home screen icon label): `Nimat`
- **Tagline**: `Learn · Worship · Inspire`
- **Paid tier label**: `Nimat Plus` / `Nimat Plus Core`
- **Health endpoint service slug**: `nimat`

### Deliberately Preserved Identifiers (Zero-Breakage Continuity)

1. **`capacitor.config.json` `appId`**: Remains `noor.al.huda.app` until the owner provides the existing Play Store package ID for the older **Nimat** app so future native upgrades preserve Play Store identity cleanly.
2. **Client persistence keys & IndexedDB**: `noor_al_huda_*` `localStorage` keys and `noor_al_huda_offline_db` remain unchanged so existing offline bookmarks, settings, streaks, and caches are never wiped.
3. **Firestore schema & paths**: Zero changes to collection paths or `firestore.rules`.
4. **Teacher persona name**: `Ustadha/Ustadh Noor` in the recitation coach prompt remains unchanged (personal name meaning *light*).
5. **`metadata.json`**: Left unchanged per platform hosting rules.

## Consequences

- **Positive**: Distinct brand identity ready to replace the legacy **Nimat** listing with zero data loss for existing offline or signed-in users.
- **Follow-up**: Update `capacitor.config.json` `appId` (and native Android/iOS bundle identifiers) once the owner confirms the legacy Play Store package ID before the first native store upload.
