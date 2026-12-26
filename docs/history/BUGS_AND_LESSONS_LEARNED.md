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

## 15. Android Native Google Sign-In Post-Selection Failure, `[16]` Masking & Desktop Loopback PKCE
- **Symptom**: On the Android debug build (`com.ibdalabs.nimat.debug`), tapping Sign in with Google opened Credential Manager, then failed right after selecting an account (either launching an external browser or showing `auth/native-signin-failed` with no detail). On Desktop (Tauri), embedded WebView popups were unsupported and old releases skipped desktop builds.
- **Root Cause**: (1) `android/variables.gradle` lacked `rgcfaIncludeGoogle = true`; (2) a hardcoded `default_web_client_id` in `android/app/src/main/res/values/strings.xml` risked overriding the value generated by `google-services.json`; (3) error code `16:` was mistakenly classified as user cancellation (hiding Credential Manager `[16] Account reauth failed` SHA-1/client mismatches) and `formatFirebaseAuthError` hid raw native error messages; (4) ephemeral CI debug keystores generate a new random SHA-1 on every cloud runner run unless `ANDROID_DEBUG_KEYSTORE_BASE64` is supplied; and (5) `src-tauri/` had no native system-browser OAuth PKCE handler, while `release-multiplatform.yml` skipped desktop builds on tag pushes and omitted Firebase/OAuth env vars on the `tauri-action` step.
- **Fix**: Restored `applicationIdSuffix ".debug"` in `android/app/build.gradle`, removed hardcoded `default_web_client_id` from `strings.xml`, kept `rgcfaIncludeGoogle = true` and `skipNativeAuth: true` (removing the dead `getIdToken()` fallback), classified `[16] Account reauth failed` before cancellations, implemented RFC 8252 loopback PKCE OAuth (`desktop_oauth.rs` + `tauri-plugin-opener`) for Tauri desktop, added non-secret `google-services.json` assertions and optional `ANDROID_DEBUG_KEYSTORE_BASE64` support in CI, and passed Firebase + Desktop OAuth env vars to both build and `tauri-action` steps.
- **Prevention Rule**: Never change existing `.debug`/release `applicationId`s or override `google-services.json`-generated `default_web_client_id` in `strings.xml`; never classify Credential Manager error code `16` as silent cancellation; never fall back to WebView popups on Capacitor or Tauri; and always supply build-time env vars to both explicit builds and `tauri-action` (which re-runs `beforeBuildCommand`).

## 16. Unpersisted `ringerSnapshot` Reset, Stale Hub Clock, Duplicate Devices Header & Small-Text Contrast
- **Symptom**: During the full post-consolidation codebase and UX audit: (1) tapping "Restore Device Sound Now" in `HubRemindersSection` cleared `ringerSnapshot` only in React memory so it reappeared on reload and never notified Home/Worship; (2) turning Smart Masjid Auto-Silent OFF left an active manual 45m timer running; (3) `HubView` froze `now` at mount so `dueHifzCount` never refreshed, displayed `"Library & Progress"` on the `devices` route, and rendered a duplicate `← Hub` button; (4) `HomeCompanionTimeline` recomputed every second and used sub-44px mobile touch targets and `text-gold` (4.61:1 before tint) on `Next` status metadata; and (5) `HomeHeroSection` dimmed muted hero text over the sunlit archway photo.
- **Root Cause**: Direct React state mutation without calling `saveMasjidVault`, mount-only `useMemo(() => new Date(), [])`, unguarded `headerMeta` fallback branch, raw `live.now` dependency, and missing `aria-pressed` / mobile `min-h-[44px]` overrides.
- **Fix**: Persisted `ringerSnapshot = null` via `saveMasjidVault(v)` and cleared `setManualMasjidQuietTimer(null)` on disable (`HubRemindersSection.tsx`); added a 60s cleaned-up tick, `Linked Devices & Sync` header metadata, `44px` mobile back button, and removed the duplicate `devices` back button (`HubView.tsx`); bucketed `timelineSlots` by minute and derived `daySeed` from `live.dayKey` (`HomeDashboard.tsx`); memoized `HomeCompanionTimeline`, switched `Next` label to `text-accent` (7.5:1), raised mobile targets to `44px`, added `aria-pressed` to `MasjidQuietQuickButton`, removed hero opacity thinning, and added regression tests in `tests/companionAndOwnership.test.ts`.
## 17. Triplicated Disliked / Post-Asr Window Guidance on Home
- **Symptom**: When in a disliked prayer window (such as post-Asr until Maghrib or during sunrise clearance), the exact same warning notice was displayed in three separate locations simultaneously on the Home screen: (1) as a floating top banner in Band 2, (2) inside the Current Prayer card, and (3) as a redundant "Caution" item in the Live Companion's Right Now stream.
- **Root Cause**: Disliked window state was evaluated and rendered independently across `HomeDashboard.tsx` Band 2 notices, `HomePersonalCompanion.tsx` Current Prayer card, and `src/utils/companionStream.ts`'s `rightNow` action list without establishing a single owning component.
- **Fix**: Designated the **Current Prayer card** as the single authoritative owner for active prayer window restrictions (`AlertBanner tone="warning"` right under the elapsed progress bar), removed `live.dislikedWindow.active` from Band 2 notices and the `rightNow` action list, while keeping `dislikedWindow.active` active in `buildCompanionStream` to continue suppressing voluntary Nafl prayers in those windows.
- **Prevention Rule**: Every status or caution indicator must have exactly one single-owner home in the UI. Active prayer restrictions belong strictly inside the Current Prayer card, not duplicated as top banners or stream rows.

## 18. Android Health Connect Kotlin Compile Failure (`requestPermissions` Override & `ACTIVE_CALORIES_TOTAL`)
- **Symptom**: Android `:app:compileDebugKotlin` failed in `NimatHealthBridgePlugin.kt` with `'requestPermissions' hides member of supertype 'Plugin' and needs an 'override' modifier` and `Unresolved reference 'ENERGY_TOTAL'` on `ActiveCaloriesBurnedRecord`.
- **Root Cause**: Capacitor's `com.getcapacitor.Plugin` base class already defines `@PluginMethod public void requestPermissions(PluginCall call)`, requiring `override fun` in Kotlin subclasses; additionally, in `androidx.health.connect:connect-client:1.1.0`, the aggregate metric on `ActiveCaloriesBurnedRecord` is `ACTIVE_CALORIES_TOTAL` (`ENERGY_TOTAL` belongs to `TotalCaloriesBurnedRecord`).
- **Fix**: Added `override` to `requestPermissions(call: PluginCall)`, switched `ActiveCaloriesBurnedRecord.ENERGY_TOTAL` to `ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL` with explicit `buildSet<AggregateMetric<*>>` typing, and added regression assertions in `tests/healthWellness.test.ts`.
- **Prevention Rule**: Always declare `override` when implementing Capacitor `Plugin` methods like `requestPermissions(PluginCall)` in Kotlin, and verify `androidx.health.connect.client.records` aggregate metric constants against the pinned `connect-client` version.
