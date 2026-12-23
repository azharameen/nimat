# Bugs & Lessons Learned

This log captures real defects discovered in **Noor al-Huda**, their root causes, fixes, and concrete prevention rules so future contributors (human or AI) never repeat them.

---

## 1. Firestore `INTERNAL ASSERTION FAILED` (`ca9`/`b815`) & Boot Hangs
- **Symptom**: In embedded preview iframes, strict proxies, or flaky networks, Firestore emitted `INTERNAL ASSERTION FAILED` (`ca9`/`b815`) and hung startup reads.
- **Root Cause**: Persistent WebChannel streams and boot-time `onSnapshot` listeners on config docs failed aggressively in restricted environments and kept retrying.
- **Fix**: Enabled `experimentalAutoDetectLongPolling: true`, added `isFirestoreDegraded()` circuit-breaker guards, and switched boot config loading to one-time fetches.
- **Prevention Rule**: Guard all Firestore operations with `isFirestoreDegraded()`, avoid persistent boot-time `onSnapshot` listeners for static/rarely changing config, and always keep local state responsive ([ADR-0007](../decisions/0007-firestore-degraded-mode-and-offline-resilience.md)).

## 2. Client/Server Entitlement Drift on `voice_coach` Add-On
- **Symptom**: UI let `trial`/`preview` users appear eligible for `ai_recitation_voice` and `ai_recitation_personas`, but server requests failed with `403`.
- **Root Cause**: Client checks (`subscriptionCatalogService.ts` / `entitlementService.ts`) diverged from `server/entitlementGuard.ts` and `tests/core.test.ts`, which strictly require the `voice_coach` Add-On.
- **Fix**: Aligned client checks strictly to the server rule so trial/preview users do not see voice/persona features as unlocked without `voice_coach`.
- **Prevention Rule**: Never change an entitlement rule on only one side. Mirror `server/entitlementGuard.ts` exactly and verify with `tests/core.test.ts` ([ADR-0004](../decisions/0004-strict-voice-coach-addon-parity.md)).

## 3. Silent Reset of `autoNightMode` & `elderComfort` on Cloud Merge
- **Symptom**: Users' `autoNightMode` and `elderComfort` accessibility settings silently reset after cloud sync merged remote state.
- **Root Cause**: `loadAndMergeCloudState` in `src/services/syncRepository.ts` omitted explicit merge handling for those two fields.
- **Fix**: Explicitly merged both `autoNightMode` and `elderComfort` in `loadAndMergeCloudState`.
- **Prevention Rule**: Whenever adding a persisted user preference, update `src/types/app.ts`, sanitizer defaults, and `loadAndMergeCloudState` together (see [Playbook 03](../playbooks/03-firestore-schema-and-rules.md)).

## 4. Horizontal Scrollbar Overflow in Sunnah Quick Surahs Strip
- **Symptom**: The Sunnah Quick Surahs section overflowed horizontally on tablet/desktop viewports, creating an app-wide horizontal scrollbar.
- **Root Cause**: Flex/grid children lacked `min-w-0`, and the strip did not wrap or collapse cleanly across breakpoints.
- **Fix**: Added `min-w-0` on flex/grid containers and cards, `flex-wrap`, and responsive `xl:grid-cols-6` layout.
- **Prevention Rule**: Always put `min-w-0` on flex/grid children containing text, badges, or horizontal strips, and spot-check narrow and desktop breakpoints before finishing UI changes.

## 5. Custom Islamic Event Calendar Defects (Typing, Bounds, `NaN`, Checkbox UX, Reminders, O(n) Scans)
- **Symptom**: Multiple issues clustered around custom Hijri events: `as unknown as` casts hiding missing types, unbounded arrays synced to Firestore, pure events showing task checkboxes, un-wired reminders, `NaN` day numbers from text input, and repeated full-array scans per calendar cell.
- **Root Cause**: Event logic lived inline inside components without shared types, pure sanitizers, or indexed lookups.
- **Fix**: Added strict models in `src/types/app.ts`, extracted pure `src/utils/islamicEventSanitizers.ts`, bounded arrays in sync & `firestore.rules`, restricted checkboxes to task-type items, wired reminders in `src/services/messagingService.ts`, and indexed events by day key for grid rendering.
- **Prevention Rule**: Put non-trivial validation/parsing in pure zero-dependency helpers covered by `npm test`, enforce bounds in both client and `firestore.rules`, and pre-index collections before rendering grids ([ADR-0006](../decisions/0006-hijri-events-typing-sanitization-and-reminders.md), [ADR-0008](../decisions/0008-pure-domain-helpers-for-testability.md)).

## 6. Server Resilience Gaps (JSON Errors, Timeouts, Auth Catch, `403` vs `400`)
- **Symptom**: Malformed JSON bodies produced messy errors, outbound fetches lacked explicit timeouts, uncaught `verifier.verify()` errors risked unhandled failures, usage-create fallback was overly broad, and invalid `voiceName` inputs returned `403` before `400` validation.
- **Root Cause**: Missing centralized Express error middleware and validation ordering in `server.ts` / `server/entitlementGuard.ts`.
- **Fix**: Added JSON parse and centralized API error middleware, `ALL /api/*` JSON 404 handler, `AbortSignal.timeout(8_000)` on outbound fetches, caught `verifier.verify()` errors, tightened usage-create fallback, and validated `voiceName` (`400`) before authorization (`403`).
- **Prevention Rule**: Follow [Playbook 04](../playbooks/04-ai-endpoint-and-entitlements.md) for every server route change.

## 7. Embedded Preview & Popup Auth Header Trap
- **Symptom**: Adding strict `X-Frame-Options` or `Cross-Origin-Opener-Policy: same-origin` headers breaks embedded browser previews and Google `signInWithPopup` flows.
- **Root Cause**: Browser framing and cross-origin popup window opener isolation block AI Studio iframe preview and Firebase popup callbacks.
- **Fix**: Do not set `X-Frame-Options` or `COOP: same-origin`.
- **Prevention Rule**: Treated as a non-negotiable guardrail in `AGENTS.md` and checked in [Playbook 05](../playbooks/05-code-architecture-security-review.md).

## 8. Canonical Event `reminderEnabled: false` Ignored by Scheduler
- **Symptom**: Canonical Islamic events explicitly flagged `reminderEnabled: false` (such as non-actionable or forbidden-fast notices) could still trigger notifications unless manually added to `disabledEventReminders`.
- **Root Cause**: `src/services/messagingService.ts` only checked `!disabledCanonicalIds.has(ev.id)` and did not evaluate `ev.reminderEnabled` or opt-in category preferences.
- **Fix**: Routed canonical and custom event filtering through the pure helper `isEventReminderAllowed()` in `src/utils/islamicContentHelpers.ts`, which enforces `Boolean(event.reminderEnabled)` and gates `historical`/`birthday` and `sunnah_nafl` fasting events by `ReminderCategoryPrefs`.
- **Prevention Rule**: Test notification eligibility rules through pure helpers in `tests/core.test.ts` ([ADR-0008](../decisions/0008-pure-domain-helpers-for-testability.md), [ADR-0010](../decisions/0010-multi-madhhab-guides-and-verified-events.md)).

## 9. Subtle Downward Auto-Scroll on Screen Mounts & Navigation
- **Symptom**: Navigating to pages (especially AI Scholar, Mushaf page jump, or after switching sub-tabs) sometimes scrolled the viewport slightly below the top.
- **Root Cause**: Five compounding factors: (1) `AIScholarView` called `bottomRef.current?.scrollIntoView()` unconditionally, scrolling the outer `window`; (2) `NavigationShell` `fullHeight` used `min-h-dvh` instead of `h-dvh overflow-hidden`; (3) `MushafBookView` used `autoFocus` on the jump input; (4) browser `history.scrollRestoration` defaulted to `'auto'`; and (5) sub-tab switches in `HubView`, `WorshipView`, and `DailyLearningView` did not reset scroll.
- **Fix**: Switched to container-only `threadScrollRef` scrolling in `AIScholarView`, locked full-height shell to `h-dvh overflow-hidden`, used `focus({ preventScroll: true })` in `MushafBookView`, set `history.scrollRestoration = 'manual'` with `useLayoutEffect` top resets in `App.tsx`, and added guarded `didMountSectionRef` scroll-to-top resets for sub-tabs ([ADR-0013](../decisions/0013-standalone-ai-scholar-and-layout-polish.md)).
- **Prevention Rule**: Never call `element.scrollIntoView()` on page-level chat anchors or use raw `autoFocus` on inputs inside scrollable layouts; always scroll the dedicated overflow container directly or use `focus({ preventScroll: true })`.

## 10. Right-Edge Tooltip Clipping on Top-Bar Icon Buttons
- **Symptom**: Hover tooltips on right-aligned header controls (AI Scholar shortcut, Account button) clipped past the right edge of the viewport.
- **Root Cause**: `Tooltip.tsx` rendered `whitespace-nowrap` with `translate(-50%, 0)` and unclamped anchor coordinates, ignoring the actual rendered tooltip width.
- **Fix**: Rewrote `Tooltip.tsx` to measure the real tooltip box inside `useLayoutEffect`, clamp left/top within `12px` viewport margins, flip placement when near edges, wrap cleanly up to `min(280px, calc(100vw - 24px))`, and dismiss on Escape/scroll/resize ([ADR-0013](../decisions/0013-standalone-ai-scholar-and-layout-polish.md)).
- **Prevention Rule**: Prefer the shared `Tooltip` primitive over native `title=` attributes for interactive controls, especially near viewport edges.

## 11. Startup Crash When `VITE_FIREBASE_DATABASE_ID=(default)` Is Set Without `VITE_FIREBASE_APP_ID`
- **Symptom**: App failed to boot in AI Studio dev preview with `Error: Incomplete Firebase production override for project "nimat-ai". Set VITE_FIREBASE_APP_ID...`.
- **Root Cause**: `resolveFirebaseClientConfig` treated a standalone `VITE_FIREBASE_DATABASE_ID=(default)` (injected from workspace env vars without `VITE_FIREBASE_APP_ENV=production`) as an explicit production web override and threw on boot.
- **Fix**: Scoped the fail-fast `VITE_FIREBASE_APP_ID` error strictly to explicit `VITE_FIREBASE_APP_ENV=production` builds (App Hosting and `build:mobile:release`), allowing standalone same-project `VITE_FIREBASE_DATABASE_ID` overrides to boot cleanly while still reporting the active database and App ID suffix in Super Admin.
- **Prevention Rule**: Gate strict missing-variable boot assertions on an explicit environment flag (`VITE_FIREBASE_APP_ENV=production`), not an inferred database name alone.

## 12. Dev Server Startup Crash Under Express 5 (`PathError` on `/api/*` and `*`)
- **Symptom**: Dev server refused to start with `PathError [TypeError]: Missing parameter name at index 6: /api/*`.
- **Root Cause**: After upgrading `express` to `5.3.0`, `path-to-regexp` v8 rejected legacy bare wildcard routes (`app.all('/api/*', ...)` and `app.get('*', ...)`) synchronously during server registration.
- **Fix**: Replaced `app.all('/api/*', ...)` with `app.use('/api', ...)` and replaced the production SPA fallback `app.get('*', ...)` with an `app.use` GET/HEAD middleware in `server.ts`, preserving full Express 4 and 5 compatibility.
- **Prevention Rule**: Avoid bare `*` route strings in Express; prefer prefix/fallback `app.use(...)` middleware when handling 404 API boundaries and SPA fallbacks.

## 13. FCM Push Lifecycle, iOS APNs Token Drop, Qada/SW Deep-Link Gaps & Offline Chime Precache
- **Symptom**: Several subtle cross-platform notification gaps existed: iOS `AppDelegate` never forwarded APNs tokens to Capacitor; `PushNotifications.removeAllListeners()` could strip action tap handlers; `signOut` wiped scheduled offline local prayer notifications; Web Push `notificationclick` dropped `section` and `?markPrayed=` query handling on cold launches; `qada` notification targets fell back to `prayer` in `resolveLegacyRoute`; tapping a `Mark Prayed` notification on an already-logged prayer toggled it off; and Workbox omitted `.wav` chime precaching.
- **Root Cause**: Deep-link routing and push registration evolved incrementally without a shared pure action parser (`notificationActionHelpers.ts`), tracked listener handles, or separate local vs. cloud sign-out revocation paths.
- **Fix**: Added APNs registration callbacks in `ios/App/App/AppDelegate.swift`, replaced `removeAllListeners()` with tracked listener handles (`pushNotificationActionPerformed` + `registrationError`), added `syncActivePushSession()` and `revokePushTokenOnSignOut()` in `src/services/messagingService.ts`, extracted pure `parseSalahPrayerKey` / `resolveNotificationNavigationTarget` (`src/utils/notificationActionHelpers.ts`), fixed `'qada'` in `src/utils/navigationRoutes.ts`, added idempotent `markSalahIfUnlogged` + `?markPrayed=` cold-start handling in `AppContext.tsx` / `App.tsx`, resumed suspended `AudioContext`s in `prayerAudioEngine.ts`, updated `public/firebase-messaging-sw.js` `postMessage`, and added `wav` / `sounds/nimat_chime.wav` to `vite.config.ts`.
- **Prevention Rule**: Keep notification action parsing pure and unit-tested, never strip plugin listeners globally via `removeAllListeners()`, never toggle Salah state from a notification action without checking whether it is already logged, and always distinguish cloud push token revocation on sign-out from offline local alarm preferences.

## 14. Hub Sub-Tab Overwrite on Mount & Stripped Sub-Route URLs
- **Symptom**: Clicking "Reminders & Alerts" or "Linked Devices & Sync" from Account Settings (or Worship/Command Palette) incorrectly redirected to Hub Overview (`?tab=hub`) instead of opening the specific Reminders or Devices router view.
- **Root Cause**: Two compounding issues: (1) `HubView.tsx` called `consumePendingHubTab()` inside `useState` initialization (which removed the item from `sessionStorage`), and then called it again in `useEffect` on mount where it returned `null` and fell back to `initialSection = 'overview'`, overwriting the sub-section; and (2) `buildUrlForAppTab` unconditionally stripped `section`, collapsing `?tab=hub&section=reminders` into `?tab=hub`.
- **Fix**: Added `openHubSection` to `AppContext` and `targetHubSection` state in `App.tsx`, passed `initialSection={hubSubSection}` and `onSectionChange` to `HubView`, guarded `HubView`'s `useEffect` from running on first mount, supported optional `section` in `buildUrlForAppTab`, and added direct route aliases (`reminders`, `alerts`, `devices`, `linked-devices`) in `resolveLegacyRoute`.
- **Prevention Rule**: When using single-use session storage or pending intent keys, never call consumption helpers in both `useState` initializers and mount `useEffect`s without checking whether the initial render already consumed the value; and ensure URL builders preserve active sub-routes when updating browser history.

## 15. Android Native Google Sign-In Browser Fallback, Redundant Native Auth & Stale Desktop Pipeline
- **Symptom**: On Android mobile, tapping Sign In with Google either launched an external browser or failed with `auth/native-signin-failed` in toast alerts. On Desktop, the installed app opened the avatar as an old dialog/modal rather than the new dedicated Account & Settings page.
- **Root Cause**: Five compounding factors: (1) `android/variables.gradle` lacked `rgcfaIncludeGoogle = true`, causing `@capacitor-firebase/authentication` to treat Google Identity libraries as `compileOnly` rather than `implementation`; (2) `android/app/src/main/res/values/strings.xml` lacked `default_web_client_id`, causing Credential Manager to request tokens with `"WILL_BE_OVERRIDDEN"`; (3) `capacitor.config.json` configured `"skipNativeAuth": false`, forcing the native plugin to attempt redundant native `FirebaseAuth.getInstance().signInWithCredential()` calls on uninitialized native layers instead of returning the ID token directly to the Firebase Web/JS SDK; (4) `android/app/build.gradle` had `applicationIdSuffix ".debug"`, causing debug builds to use package name `com.ibdalabs.nimat.debug` which mismatched the OAuth client `com.ibdalabs.nimat` registered in Google Cloud / Firebase Console; and (5) `.github/workflows/release-multiplatform.yml` hardcoded `release_desktop=false` on tag pushes and defaulted `release_desktop: false`, leaving users with stale desktop binaries.
- **Fix**: Added `rgcfaIncludeGoogle = true` to `android/variables.gradle`, added `default_web_client_id` to `strings.xml`, enabled `skipNativeAuth: true` in `capacitor.config.json` and `signInWithGoogle()`, removed `applicationIdSuffix ".debug"` in `android/app/build.gradle`, improved error diagnostics in `formatFirebaseAuthError` to cleanly surface underlying native errors, enabled `release_desktop=true` on release tag pushes, and added explicit `npm run build` steps before Tauri packaging.
- **Prevention Rule**: When using the Firebase Web SDK in Capacitor, always configure `skipNativeAuth: true` so Credential Manager passes ID tokens directly to JS; maintain matching package names (`applicationId`) across build types; never fall through to browser-based popup auth in native WebViews; and ensure string resources (`default_web_client_id`) match the web client ID.

