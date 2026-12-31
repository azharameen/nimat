# Changelog

All meaningful product, architecture, security, and documentation changes for **Nimat - Live with Islam** are recorded here in reverse chronological order.

## 2026-12-31 — Security, Payments/Entitlements & Admin Console Hardening
- **Firestore Rules (`firestore.rules`)**: Hardened `isSuperAdmin()` (`token.email is string`, lowercase match, `email_verified == true`), guarded `isValidUserTrialWindow()` against `NaN` and future-dated starts (`+300_000ms`), and required `email_verified == true` on `shared_schedules` `get` lookups (linted and deployed).
- **Server Auth, Quotas & TV Pairing (`server/routes/healthAndAdmin.ts`, `server/entitlementGuard.ts`, `server/routes/aiScholar.ts`, `server/routes/aiRecitation.ts`, `server/tvPairing.ts`)**:
  - Enforced explicit `401`/`403` on `/api/admin/refresh-policy`.
  - Added `isTrialWindowActiveServer()` and `reserveInFlightUsage()` to block forged trial windows and concurrent quota bursts; committed Scholar usage on first generated chunk; validated base64/MIME inputs (`400`) and added `sanitizeRecitationFeedback()`.
  - Added `resolveSafePairingOrigin()`, switched client IP derivation to `req.ip`, enforced `429` claim rate limits, validated path segments (`400`), and aligned paired TV device writes with `firestore.rules`.
- **Payments, Entitlements & Admin Console (`subscriptionCatalogService.ts`, `SubscriptionPlansView.tsx`, `MembershipPlanSheet.tsx`, `entitlementService.ts`, `adminConfigService.ts`, `SubscriptionCatalogConsole.tsx`, `UserGrantsConsole.tsx`, `SuperAdminView.tsx`)**:
  - Removed trial/preview unlocks from `hasVoiceUnlocked` (parity with strict `voice_coach` Add-On policy) and updated trial toast copy.
  - Added `markAddonsRevoked()` + `VALID_UID_RE` so revoking a subscriber revokes all active Add-Ons; added strict loaders (`fetchSubscriptionCatalogStrict`, `fetchSystemConfigStrict`) and Gemini model validation so transient read errors never overwrite live config.
  - Hardened grant expiry handling (blocking blank custom dates, zeroing stale add-on expiry on `never`, routing expired restores to Edit with `30d` preset), added `ConfirmSheet` for Revoke/Delete, validated quota ordering/trial days/active announcements, and clarified paginated KPI scope.
- **Tests (`tests/securityAuditFixes.test.ts`)**: Added 7 unit and static invariant tests covering all fixes (149/149 passing).

## 2026-12-30 — `/users/{uid}` Permission-Denied Recovery, Token Refresh & Non-PII Diagnostics
- **ID Token Refresh & Server Self-Heal Retry (`src/services/syncRepository.ts`, `src/utils/syncStateSanitizers.ts`)**:
  - Added pure helpers `evaluateTokenEmailClaimMatch()` and privacy-safe `buildUserProfileWriteDiagnostics()` (zero raw PII; only booleans, counts, lengths, and rule-shape flags) with regression tests in `tests/syncStateSanitizers.test.ts`.
  - Updated `syncProfileToCloud` and `loadAndMergeCloudState` to force-refresh Firebase ID token claims (`getIdTokenResult(true)`) once on `permission-denied`, align `email` writes with the verified JWT claim, re-read the authoritative server doc, and retry with `preserveExistingTrialWindow` + `buildUserSelfHealUpdatePayload`.
- **Optional Error Diagnostics & `NaN` Trial-Window Rule Guard (`src/services/firebase.ts`, `firestore.rules`)**:
  - Extended `handleFirestoreError()` with an optional non-PII `diagnostics` payload and guarded `isTrialWindowImmutable()` in `firestore.rules` against legacy `NaN` numeric timestamps before re-linting and redeploying rules.

## 2026-12-30 — Firestore Watch Stream (`ca9`/`b815`) Elimination & `/users/{uid}` Sync Recovery
- **Persistent Listener Removal (`src/services/entitlementService.ts`, `src/context/AppContext.tsx`)**:
  - Replaced persistent `onSnapshot` subscriptions for `user_entitlements/{uid}` and `users/{uid}/aiUsage/{dateKey}` with one-time `getDoc` fetches (`fetchUserEntitlement`, `fetchTodayAiUsage`) triggered on `[authReady, activeUserUid]`, window `focus`/`online`, tab `visibilitychange`, and `'noor:remote-config-updated'` / `'noor:entitlements-updated'` events (dispatched on Super Admin entitlement mutations).
- **Degraded-Mode Telemetry, Trial Timestamp Precision & Server Self-Heal (`src/services/firebase.ts`, `src/services/firebaseTelemetry.ts`, `src/services/localStateStorage.ts`, `src/services/syncRepository.ts`, `firestore.rules`)**:
  - Enhanced `isInternalAssertionFirestoreError()` for plain error payloads and invoked `markFirestoreDegraded()` at the entry of `installGlobalErrorListeners()` and `reportWebError()` before opt-out/rate-limit checks.
  - Switched `membershipTrialStartedAt` / `membershipTrialEndsAt` in `localStateStorage.ts` to `sanitizeExactPositiveNumber()`, added `getDocFromServerWithOfflineFallback()` for `users/{uid}` initial merge and `permission-denied` self-heal recovery in `syncRepository.ts`, re-linted and redeployed `firestore.rules`, and added regression tests in `tests/core.test.ts` and `tests/syncStateSanitizers.test.ts`.

## 2026-12-30 — Design System Audit, Contrast & Primitive Consistency
- **WCAG AA Danger Ink & BrandMark Tokenization (`src/index.css`, `src/components/ui/BrandMark.tsx`, `src/components/HifzStudio.tsx`, `tests/themeContrast.test.ts`)**:
  - Added `--ds-danger-ink` / `--color-danger-ink` across all 8 themes (resolving low contrast on `#F87171` dark/OLED danger surfaces) and enforced `danger-ink on danger >= 4.5:1` in `tests/themeContrast.test.ts`.
  - Replaced hardcoded light hex tints in `BrandMark` with `--ds-brand-vellum`, `--ds-brand-page-light`, and `--ds-brand-page-mid`, and added `@source not "../docs"` in `src/index.css` to eliminate Tailwind CSS build warnings from documentation examples.
- **Primitive APIs & Zero `!important` Hacks (`ControlPrimitives.tsx`, `Select.tsx`, `PopoverSurface.tsx`, `DataAndActions.tsx`, `DisplayPrimitives.tsx`, and 8 feature components)**:
  - Added `warning-subtle` and `size="tile"` on `Button`, `size="sm"` on `IconButton`, `surface="inverse"` + `--ds-control-h` tokens on `Select`, `surface`/`scrollable` on `PopoverSurface`, safe `href` link support on `InteractiveRow`, and `.ds-shimmer` on `SkeletonLines`.
  - Removed all 13 Tailwind `!important` override clusters across `HifzRecallRatingBar`, `RecitationCoachPanel`, `SubscriptionAddonBuilder`, `ThemePickerPopover`, `AudioDockAndRepeatSheet`, `HadithNarrationDock`, `InteractiveArabicText`, and `SettingsAccountPanel`.
- **Responsive Layout Tokens, Touch Targets & Static HTML Theme Parity (`OfflineIndicator.tsx`, `App.tsx`, `PillarSubNav.tsx`, `ColorSwatchPicker.tsx`, `public/*.html`)**:
  - Replaced hardcoded sidebar/nav pixel offsets in `OfflineIndicator` and `App.tsx` with layout CSS variables (`--ds-sidebar-w`, `--ds-sidebar-collapsed-w`, `--mobile-nav-h`) and converted the maintenance fallback card to `SurfaceCard`.
  - Brought mobile hit targets in `PillarSubNav` and `ColorSwatchPicker` up to `>= 44px`, aligned `public/privacy.html`, `public/terms.html`, and `public/delete-account.html` with Mushaf Cream + Night Sanctuary dark-mode tokens, and added automated `!important` & sidebar-offset guards to `tests/themeContrast.test.ts`.

## 2026-12-30 — Google Play Policy Account Deletion Hardening
- **Re-Authentication Before Cloud Erasure & Full Subcollection Cleanup (`src/services/firebase.ts`, `src/utils/accountDeletionHelpers.ts`, `tests/accountDeletionHelpers.test.ts`)**:
  - Added `reauthenticateCurrentUserWithGoogle()` supporting Web (`reauthenticateWithPopup`), Android/iOS Capacitor (`FirebaseAuthentication.signInWithGoogle` + `reauthenticateWithCredential`), and Desktop Tauri PKCE OAuth (`reauthenticateWithCredential`).
  - Verified `lastSignInTime` freshness (`isRecentSignInFresh`, 4-minute guard) BEFORE deleting any Firestore documents so stale sessions or cancelled Google re-authentication never wipe cloud data while leaving Firebase Auth active.
  - Added offline pre-check, user-owned `shared_schedules` cleanup via `collectDeletableScheduleIds()`, and chunked `writeBatch` deletion (`chunkItems`, <= 400 ops) across `/users/{uid}` and all 7 deletable subcollections.
- **`AppContext` Lifecycle & Optional Device Data Wipe (`src/context/AppContext.tsx`, `src/services/localStateStorage.ts`, `src/components/settings/SettingsAccountPanel.tsx`, `src/App.tsx`, `src/utils/navigationRoutes.ts`)**:
  - Added `deleteAccount()` in `AppContext` to cancel pending sync timers, clean up local FCM push tokens, reset sync caches/pagination, and optionally clear local storage (`clearLocalUserAppState()`, `clearLocalHealthVault()`, and session AI Scholar messages).
  - Wired `/?tab=settings&action=delete-account` (and legacy `?tab=delete-account` / `nimat://delete-account`) deep links for both signed-in and Guest users, added an inline Google Play **Account Deletion Policy & Guide** link in Account & Settings, and replaced raw `<a>` links in `SettingsAccountPanel` with `<LinkButton>`.
- **Web Deletion Portal Alignment (`public/delete-account.html`)**:
  - Matched Option 1 to **Delete Account & Cloud Data**, added a **Sign In & Delete Account Online** button linking to `/?tab=settings&action=delete-account`, and stated an explicit **up to 30 days** retention window for non-identifying `aiUsage` quota logs alongside the 7-business-day email request option.

## 2026-12-29 — CodeQL Security Fixes (PR #21)
- **SSRF & Biased RNG (`server/tvPairing.ts`)**: Added `buildSafeFirestoreDocUrl()` allowlist/segment validation and `origin === 'https://firestore.googleapis.com'` check across `iamGetDoc`/`iamSetDoc`/`iamDeleteDoc` (resolving 3 critical SSRF alerts), and switched pairing code generation to `crypto.randomInt`.
- **Rate Limiting (`server/middleware/security.ts`, `server.ts`, `server/routes/healthAndAdmin.ts`, `server/tvPairing.ts`)**: Adopted `express-rate-limit` (`scholarRateLimiter`, `adminApiRateLimiter`, `tvApiRateLimiter`, `spaFallbackRateLimiter`) across API and SPA fallback routes.
- **Sanitization & Link Hardening (`src/services/quranTextParser.ts`, `src/components/ui/ControlPrimitives.tsx`, `src/services/masjidQuietService.ts`)**: Added iterative `stripHtmlTagsSafe()` helper across all 11 tag-stripping sites, rejected protocol-relative `//` URLs in `sanitizeSafeHref()`, and rounded locally stored masjid geofence coordinates to ~110m precision.

## 2026-12-29 — Google Play, CI/CD, Legal Pages & Firestore Hardening
- **Public Legal & Account Deletion Pages (`public/privacy.html`, `public/terms.html`, `public/delete-account.html`, `vite.config.ts`)**:
  - Added static, accessible, ad-free Privacy Policy (with explicit Health Connect, microphone, location, Firebase, and Gemini disclosures), Terms of Service (with non-fatwa & non-medical disclaimers), and Account Deletion instructions.
  - Added all three HTML routes to Workbox `navigateFallbackDenylist` in `vite.config.ts` so they load directly outside the SPA fallback.
- **In-App Legal Links & Self-Service Account Deletion (`src/services/firebase.ts`, `src/components/settings/SettingsAccountPanel.tsx`)**:
  - Added `deleteCurrentUserAccountData()` (deletes user subcollections, `/users/{uid}`, and Firebase Auth user with `auth/requires-recent-login` handling).
  - Added Privacy Policy / Terms links and a `BottomSheet`-confirmed **Delete Account & Cloud Data** row in `SettingsAccountPanel`.
- **CI/CD & Android Release Hardening (`.github/workflows/release-multiplatform.yml`, `android/app/build.gradle`, `android/app/proguard-rules.pro`, `android/app/AndroidManifest.xml`, `android/app/src/main/res/xml/backup_rules.xml`, `android/app/src/main/res/xml/data_extraction_rules.xml`, `android/app/src/main/assets/capacitor.config.json`)**:
  - Fixed Google Play upload `packageName` from `noor.al.huda.app` to `com.ibdalabs.nimat`.
  - Passed `NIMAT_VERSION_CODE` and `NIMAT_VERSION_NAME` into `./gradlew :app:bundleRelease :app:assembleRelease`.
  - Added `VITE_FIREBASE_APP_ID` to `web-pwa-release` and `scripts/verify-android-signing.ts` verification to `android-release`.
  - Added explicit `targetSdkVersion`, R8/ProGuard keep rules for Capacitor/Health Connect/Wear/Firebase, Android backup exclusion rules, and synced `skipNativeAuth: true` in Android Capacitor config asset.
- **Firestore Rules, Indexes & Spec Parity (`firestore.rules`, `firestore.indexes.standard.json`, `security_spec.md`)**:
  - Constrained `preferences.membershipStatus` to `['free', 'trial', 'preview', 'plus']` and added `affectedKeys().hasOnly(...)` on `/users/{userId}/devices/{deviceId}` updates.
  - Added `tv_pairings.expireAt` and `tv_pairing_codes.expireAt` TTL `fieldOverrides` to `firestore.indexes.standard.json` and aligned `security_spec.md` list-rule wording with `firestore.rules`.

## 2026-12-28 — Firestore `/users/{uid}` Write Permission & Sync Parity Fix
- **Trial Window Immutability & Sync Merge (`src/utils/syncMergeHelpers.ts`, `tests/syncMergeHelpers.test.ts`)**:
  - Updated `mergePreferencesWithCloud` to preserve authoritative cloud `membershipTrialStartedAt` / `membershipTrialEndsAt` timestamps whenever present instead of overwriting them via `Math.max(local, cloud)` (which triggered `Missing or insufficient permissions` against `isTrialWindowImmutable` in `firestore.rules`).
- **Firestore Rules & Payload Hardening (`firestore.rules`, `src/utils/syncStateSanitizers.ts`, `src/services/localStateStorage.ts`, `src/services/syncRepository.ts`)**:
  - Guarded `isTrialWindowImmutable` against `null` or missing `membershipTrialStartedAt` fields on legacy documents, handled legacy user documents missing `uid`/`createdAt` safely without weakening immutability once set, and redeployed rules via `DeployRules` (`npx eslint firestore.rules` clean).
  - Added `sanitizePrayerOffsets` across sanitizers/storage/sync, preserved bounded per-device Dhikr buckets in `pruneDhikrByDate`, and clamped bookmark/Hifz/note/Dhikr batch payloads strictly to `firestore.rules` bounds.
  - Replaced raw object spreads in `buildCleanProfileData` with strict whitelisted `sanitizeUserPreferencesForSync` / `sanitizeReadingProgressForSync`, repaired empty/non-string `uid`, non-timestamp `createdAt`, and stale top-level user document keys via `deleteField()`, added `hifzCards` / `notes` legacy field and timestamp self-healing (`buildHifzSelfHealUpdatePayload`, `buildNoteSelfHealUpdatePayload`), removed `{ merge: true }` on full `dhikrStats` replacements to prevent `countsByDeviceAndPreset` deep-merge overflow beyond 8 keys, tracked exact failing `activePath` across both single-op and sequential multi-op batch fallbacks without double-wrapping, skipped empty uncached older `dhikrStats` writes, hardened `firestore.rules` (`addedKeys`/`changedKeys` cleanup on `users`, `hifzCards`, `notes`, and `dhikrStats`, empty/non-string `uid` self-heal, case-insensitive email matching), redeployed rules via `DeployRules`, and added sanitizer unit tests in `tests/syncMergeHelpers.test.ts`.
  - Preserved exact positive trial timestamps without `Math.round` drift even when `membershipTrialEndsAt` is missing/corrupted (`preserveExistingTrialWindow`, `sanitizeExactPositiveNumber`), wired trial preservation through `loadAndMergeCloudState`, allowed `existing().uid != userId` self-heal and `<= 0` trial reset in `firestore.rules`, and added `FieldPath` stale-key deletion for dotted top-level keys.


## 2026-12-28 — Continuous Mushaf RTL Prose & Cross-Mode Tajweed / Display Option Parity
- **Continuous Mushaf Layout (`src/services/mushafLayout.ts`, `src/components/quran/MushafPageCard.tsx`, `src/components/quran/MushafBookView.tsx`)**:
  - Replaced 15 separate per-line `justify-between` flex rows (`data-mushaf-line`) with unified per-Surah RTL prose blocks (`kind: 'surahBanner' | 'flow'`, `data-mushaf-flow`) using `text-justify [text-align-last:right]` (and centered prose for Al-Fatihah, Opening Al-Baqarah, Surahs 112–114, and brief closing fragments) so verses flow continuously without mid-verse row gaps.
  - Delegated Mushaf word rendering to inline `<InteractiveArabicText>` with `anchorRef`, restoring anchored `WordMeaningPopover` positioning, removing duplicate click handlers in `MushafBookView`, and updating mobile Mushaf font scaling (`Math.min(arabicFontSize, Math.max(21, Math.round(arabicFontSize * 0.72)))`).
- **Cross-Mode Tajweed & Display Options (`src/services/quranTextParser.ts`, `src/components/quran/TajweedText.tsx`, `src/components/quran/InteractiveArabicText.tsx`, `src/components/quran/QuranVerseListView.tsx`, `src/components/quran/TranslationBlock.tsx`, `src/components/quran/AyahStudyDrawer.tsx`, `src/components/QuranReader.tsx`)**:
  - Added pure `alignTajweedTokensToWords()` in `quranTextParser.ts` and exported shared `<TajweedWordTokens />` so Tajweed colorization works across **Verse-by-Verse**, **Word-by-Word**, **Mushaf**, and **AyahStudyDrawer** (`Words` tab) while keeping word-tap popovers and pronunciation audio active.
  - Fixed `<Tooltip className="inline">` around Arabic spans so `inline-flex` wrappers never break cursive Arabic letter joining.
  - Extended `<TranslationBlock showTranslation compact />` so `showTransliteration` renders even when `showTranslation` is OFF, upgraded Mushaf bottom translations from raw paragraphs to `<TranslationBlock>`, gated `wordAudioOnTap` cleanly across all views, and scaled Word-by-Word card Arabic text cleanly with `arabicFontSize` (without `truncate` diacritic clipping).
- **Tests (`tests/mushafPagination.test.ts`)**: Added unit tests covering continuous `buildMushafPageBlocks` flow blocks and `alignTajweedTokensToWords` whitespace/waqf/ornament alignment (all 132 tests passing).

## 2026-12-28 — Full-App Code, UX & Design-System Audit Fixes
- **Health & Wellness (`src/services/localHealthVault.ts`, `src/components/settings/SettingsHealthPanel.tsx`, `src/components/settings/SettingsAccountPanel.tsx`, `tests/healthWellness.test.ts`)**:
  - Defaulted `sitting.isTracking` to `false` (opt-in desk timer) so web, desktop, and fresh sessions never fabricate sitting warnings before the user starts the timer.
  - Added explicit **Start Timer**, **Pause**, and **Stand Break** controls; extended Companion Mode notice to cover both web and desktop (`provider === 'manual'`).
  - Eliminated stale `vault` closure races across every mutation handler by reading `loadLocalHealthVault()` at write time, and surfaced honest feedback when device hydration write-back returns `false`.
  - Synced biometrics drafts (`heightCm`, `weightKg`, `age`, `gender`, `activityLevel`) whenever `profile` updates externally, added integer rounding and clamped draft sync on save, and replaced the raw `<select>` with the shared `<Select surface="canvas">` primitive.
  - Subscribed `SettingsAccountPanel.tsx` to `subscribeLocalHealthVault` so the health provider subtitle updates live.
- **Navigation, Hadith Search & Timer Hygiene (`src/context/AppContext.tsx`, `src/components/HadithLibrary.tsx`, `src/components/DailyLearningView.tsx`, `src/components/QuranReader.tsx`)**:
  - Extended `openHadithBook(bookId, searchQuery?)` so Hadith theme keyword links in Daily Learning filter `HadithLibrary` directly and book switches clear stale queries.
  - Tracked and cleared the `j`/`k` hotkey scroll timeout ref on re-trigger and unmount in `QuranReader.tsx`.
- **Design System & Mobile Touch Targets (`DailyLearningView.tsx`, `MasnoonDuaLibrary.tsx`, `PracticeGuidesHub.tsx`, `HijriAndJumuahSection.tsx`, `FastingAndQadaPanel.tsx`, `AIScholarView.tsx`, `RecitationTutorView.tsx`)**:
  - Unified filter chip controls onto shared `<FilterChip>` and raised interactive mobile controls to `min-h-[44px]` / `min-w-[44px]`.

## 2026-12-28 — Firestore Rules Parity Fix for `personalProfile` Biometrics
- **Security Rules & Schema (`firestore.rules`, `firebase-blueprint.json`, `security_spec.md`, `firestore.rules.test.ts`)**:
  - Updated `isValidPersonalProfileMap()` to allow and strictly validate the biometric fields emitted by `sanitizePersonalProfile()` (`heightCm` `50..250`, `weightKg` `20..300`, `age` `5..120`, `gender` enum, `activityLevel` enum), resolving `Missing or insufficient permissions.` denials on `/users/{userId}` writes.
  - Added `T21`/`T22` rules matrix entries covering valid and out-of-range biometric payloads.
- **Error Reporting (`src/services/syncRepository.ts`)**: Tracked `activeOp` in `loadAndMergeCloudState()` so `commitBatchedMutations()` failures report `OperationType.WRITE` instead of `OperationType.GET`.
- **Docs (`docs/architecture/DATA_SYNC_AND_OFFLINE.md`, `docs/history/BUGS_AND_LESSONS_LEARNED.md`)**: Synced personal profile bounds and documented root cause and prevention rules.

## 2026-12-26 — Android Health Connect Kotlin Build Fix (`NimatHealthBridgePlugin.kt`)
- **Android Native Health Plugin (`android/app/src/main/java/com/ibdalabs/nimat/NimatHealthBridgePlugin.kt`)**:
  - Added the required Kotlin `override` modifier to `@PluginMethod override fun requestPermissions(call: PluginCall)` overriding Capacitor's `Plugin.requestPermissions`.
  - Replaced `ActiveCaloriesBurnedRecord.ENERGY_TOTAL` with `ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL` and explicitly typed `buildSet<AggregateMetric<*>>` for `androidx.health.connect:connect-client:1.1.0`.
- **Tests & Docs (`tests/healthWellness.test.ts`, `docs/history/BUGS_AND_LESSONS_LEARNED.md`)**: Added regression assertions for both Kotlin fixes and documented root cause and prevention rules.

## 2026-12-26 — User Biometrics Profile & Web/PWA Health Companion Mode Clarification
- **User Biometrics & Physical Profile (`src/types/navigation.ts`, `src/utils/syncStateSanitizers.ts`, `src/components/settings/SettingsHealthPanel.tsx`, `src/utils/syncMergeHelpers.ts`)**:
  - Added height (`heightCm`), weight (`weightKg`), age, gender, and activity level (`activityLevel`) to `PersonalProfile` with robust sanitization, multi-device cloud merging, and zero data leakage.
  - Added a dedicated **User Biometrics & Physical Profile** section in the Health & Wellness hub (`SettingsHealthPanel.tsx`) with form inputs for height, weight, age, gender, and activity level.
- **Web & PWA Health Companion Mode (`src/components/settings/SettingsHealthPanel.tsx`)**:
  - Clarified that web browsers cannot passively track background step sensors or sitting duration without native mobile hardware (Android Health Connect or iOS HealthKit).
  - Explicitly documented Web & PWA Companion Mode: step and activity records are logged manually or via companion sync, and stand breaks reset via the Stand Break button rather than making unverified claims on web.
- **Tests**: Updated sanitizers and merge helpers tests (all 130 tests passing).

## 2026-12-26 — Standardized Reusable Tactile Keyboard Shortcuts & Device-Adaptive Display
- **Standardized Keyboard Shortcut Component & Design Tokens (`src/components/ui/KeyboardShortcut.tsx`, `DisplayPrimitives.tsx`, `StandardExtras.tsx`, `src/index.css`)**:
  - Created `<KeyboardShortcut />` as the canonical reusable tactile keycap primitive supporting single string shortcuts (e.g., `"⌘K"`, `"Ctrl+K"`) or key arrays, semantic sizing (`xs`, `sm`, `md`), and tones (`surface`, `subtle`, `sidebar`, `accent`, `inverse`, `plain`).
  - Integrated with design system tokens (`bg-surface`, `border-hairline-strong`, `shadow-2xs`, `type-micro`) with tactile bottom key bevel, zero forbidden sub-12px literals or raw Tailwind palette leaks, and full 8-theme WCAG AA compliance.
  - Upgraded `<Kbd>` and `<KbdGroup>` to delegate to the standardized geometry (`h-[18px] min-w-[18px]` for `xs`, `h-[22px] min-w-[22px]` for `sm`, `h-[26px] min-w-[26px]` for `md`).
- **Cross-Platform & Device Adaptation (`src/utils/keyboardShortcuts.ts`, `src/hooks/useReusableLogic.ts`, `src/index.css`)**:
  - Implemented zero-dependency pure utilities for Apple (`⌘`, `⌥`, `⇧`) vs. Windows/Linux (`Ctrl`, `Alt`, `Shift`) keycap formatting and string parsing.
  - Implemented `canDeviceSupportKeyboardShortcuts()` and reactive `useSupportsKeyboardShortcuts()` hook detecting pointer/hover capabilities and hardware keyboard interaction.
  - Added `.shortcut-device-adaptive` CSS class and media query `@media (pointer: coarse) and (hover: none) and (max-width: 767px)` to cleanly hide shortcut hints on pure touch mobile devices where physical keys do not exist.
  - Guarded hotkey listener in `useReusableLogic.ts` to prevent synthetic touch events from firing desktop shortcuts.
- **Application-Wide Adoption (`src/components/navigation/AppTopBar.tsx`, `DesktopSidebar.tsx`, `Tooltip.tsx`, `SearchBar.tsx`, `Command.tsx`, `DropdownMenu.tsx`, `ThemePickerPopover.tsx`, `HifzRecallRatingBar.tsx`, `ShortcutsModal.tsx`)**:
  - Updated header quick-search badge (`AppTopBar.tsx` Focus Selector 1) and desktop sidebar nav items (`DesktopSidebar.tsx` Focus Selector 2) to use `<KeyboardShortcut />`.
  - Replaced ad-hoc `<kbd>` tags across Tooltip, SearchBar, Command items, DropdownMenu, ThemePicker, and Hifz recall buttons with the standard component.
- **Tests**: Added `tests/keyboardShortcuts.test.ts` covering Apple vs Windows normalization, string parsing, and component rendering (all 130 tests passing).

## 2026-12-25 — Complete Native Health Connect (Android) & Xcode HealthKit (iOS) Wiring
- **Android Health Connect Full SDK (`android/app/build.gradle`, `NimatHealthBridgePlugin.kt`, `PermissionsRationaleActivity.java`, `AndroidManifest.xml`)**:
  - Added `androidx.health.connect:connect-client:1.1.0` and replaced the Java settings stub with a full Kotlin `NimatHealthBridgePlugin.kt` using `HealthConnectClient`, in-app `PermissionController.createRequestPermissionResultContract()`, exact per-metric grant reporting, `aggregate()` (steps, active calories), `readRecords()` (hydration, latest heart rate, sleep session excluding awake stages), and `insertRecords()` (`HydrationRecord` with `Metadata.manualEntry()`).
  - Added `PermissionsRationaleActivity.java` and manifest entries for Android 13 (`androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE`) and Android 14+ (`VIEW_PERMISSION_USAGE` + `HEALTH_PERMISSIONS`).
- **iOS Xcode Registration (`ios/App/App.xcodeproj/project.pbxproj`)**:
  - Registered `NimatHealthBridgePlugin.swift` in the `App` target's build files, file references, group, and Sources build phase so Xcode compiles and loads Apple HealthKit properly.
- **Tests**: Extended `tests/healthWellness.test.ts` to assert Android Health Connect SDK/plugin/manifest wiring and iOS Xcode source registration.

## 2026-12-25 — Private Local-Only Health & Wellness Hub (Cross-Platform Bridges + Fasting-Aware Alerts)
- **Local-Only Health Vault & Pure Helpers (`src/types/health.ts`, `src/services/localHealthVault.ts`, `src/utils/healthHelpers.ts`)**:
  - Added strict local-device health storage (`nimat_local_health_vault_v1`) with bounded sanitizers, 30-day rolling retention, JSON export, and full wipe (zero Firebase/Firestore writes or cloud uploads).
  - Implemented `evaluateFastingHydrationWindow` to automatically pause water nudges between Fajr and Maghrib during Ramadan or any logged fast today, plus sleep-window quieting respecting `wakeTime` / `sleepTime`.
  - Implemented `computeSittingStreakMinutes` and `selectHealthDuaSuggestions` matching verified bundled Duas (`masnoonDuas.json`) and Tasbeeh targets with authentic citations and gradings to the user's wellness state.
- **Cross-Platform Native Health Bridge (`src/services/healthBridge.ts`, Android `NimatHealthBridgePlugin.java`, iOS `NimatHealthBridgePlugin.swift`)**:
  - Added Capacitor `NimatHealthBridge` interface supporting Android Health Connect permissions/manifest & settings intent, Apple HealthKit read/write permissions & queries (`Info.plist`, `App.entitlements`), and honest Web/PWA local manual mode (zero fabricated readings).
- **Account & Settings Health Sub-Page (`src/components/settings/SettingsHealthPanel.tsx`, `SettingsAccountPanel.tsx`, `AccountSettingsPage.tsx`, `useSettingsNavigation.ts`)**:
  - Added **Health & Wellness** row below **Reminders & Alerts** inside **Personalization & Appearance** routing to `?tab=settings&section=health` with `← Account` Back navigation, device connection card, 5 metric cards (Steps, Hydration, Sleep, Sitting Timer, Heart Rate & Active Calories), RTL Arabic Dua & Tasbeeh cards, fasting-aware alert controls, and non-medical disclaimer.
- **Tests**: Added `tests/healthWellness.test.ts` and updated `tests/companionAndOwnership.test.ts` to cover 4 settings nav items, health aliases, ordering, and local-only/disclaimer guards.

## 2026-12-25 — Combined Membership, System & Privacy Group & Bottom Sign Out Confirmation
- **Combined Account Group (`src/components/settings/SettingsAccountPanel.tsx`)**:
  - Merged **Membership** (`Free & Plus Plans`), **Super Admin Control Console** (verified admins), and **App Diagnostics** into one **Membership, System & Privacy** framed list below **Connected Devices**.
- **Bottom Sign Out with Confirmation (`src/components/navigation/AccountSettingsPage.tsx`)**:
  - Moved **Sign Out (Keep Device Data)** to the very bottom of the Account & Settings page (below the mobile install button as well).
  - Added an accessible `BottomSheet` confirmation dialog (`Cancel` / `Sign Out`) explaining that local data stays saved on the device, with `Esc` guarding.
- **Tests**: Updated `tests/companionAndOwnership.test.ts` to assert the combined **Membership, System & Privacy** group and bottom Sign Out confirmation sheet.

## 2026-12-25 — Reminders & Alerts Moved Under Account & Settings; Connected Devices Section
- **Account & Settings Ordering (`src/components/settings/SettingsAccountPanel.tsx`)**:
  - Moved **Reminders & Alerts** directly below **Appearance & Comfort** inside **Personalization & Appearance** (along with the optional reminder categories note).
  - Renamed **Alerts & Connected Devices** to **Connected Devices**, keeping **Linked Devices & Sync** and **Get Nimat on All Devices**.
- **Account-Owned Reminders Sub-Page & Back Navigation (`src/components/settings/SettingsRemindersPanel.tsx`, `src/components/navigation/AccountSettingsPage.tsx`, `src/hooks/useSettingsNavigation.ts`, `src/context/AppContext.tsx`, `src/components/HubView.tsx`)**:
  - Added `SettingsRemindersPanel` reusing `HubRemindersSection` inside `AccountSettingsPage` (`?tab=settings&section=reminders`) with a `← Account` Back button and `Esc` stepping back to the Account overview.
  - Updated `openHubSection('reminders')` to navigate directly to Account & Settings (`?tab=settings&section=reminders`) so Worship, Home, and Command Palette shortcuts open Alerts under Account.
  - Updated the legacy `HubView` `reminders` route header/back button to display `← Account` and return to Account & Settings.
- **Tests**: Updated `tests/companionAndOwnership.test.ts` for the `reminders` section route, nav row ordering, `Connected Devices` heading, and `← Account` back button.

## 2026-12-25 — Single-Column Account & Settings Hub with Profile & Appearance Sub-Pages
- **Simplified Account Overview (`src/components/navigation/AccountSettingsPage.tsx`, `src/components/settings/SettingsAccountPanel.tsx`)**:
  - Restored the calm single-column centered Account & Settings layout (`max-w-3xl mx-auto`) using `PageHeader`, matching `HubView` and removing the nested `SettingsSidebar` (deleted) and mobile `SegmentedTabs`.
  - Added **Profile & Worship** and **Appearance & Comfort** as framed navigation rows under **Personalization & Appearance** with live summaries (personalization count / location / Fiqh school, and active theme / Auto-Night / Elder Comfort).
  - Kept **Membership & System**, **Reminders & Alerts**, **Linked Devices & Sync**, **Get Nimat on All Devices**, and **Privacy & Diagnostics** directly on the main Account page.
- **Drill-Down Navigation & Deep-Link Preservation (`src/hooks/useSettingsNavigation.ts`, `src/App.tsx`)**:
  - Defaulted `resolveSettingsSection` to `'overview'`, mapping `profile`/`worship`/`goals`/`routine`/`location`/`fiqh` to `'profile'` and `appearance`/`theme`/`comfort`/`display`/`night` to `'appearance'`.
  - Tapping either row opens a dedicated sub-page with a `← Account` Back button and `Esc` / browser-back support returning cleanly to the Account overview; preserved `?tab=settings&section=...` on initial mount and sync in `App.tsx`.
- **Tests**: Updated `tests/companionAndOwnership.test.ts` to verify `'overview'` default, drill-down rows, Back navigation, and removal of `SettingsSidebar`.

## 2026-12-25 — Responsive Adaptive Settings & Architecture Redesign
- **Composite Component Architecture (`src/components/navigation/AccountSettingsPage.tsx`, `src/components/settings/`)**:
  - Rebuilt Account & Settings from a monolithic single-column scroll into an adaptive Composite Pattern architecture.
  - Extracted modular domain panels: `SettingsProfilePanel` (via single-owner `PersonalizationProfileSection`), `SettingsAppearancePanel` (Atmosphere theme switcher + Auto-Night & Elder Comfort toggles), and `SettingsAccountPanel` (Account profile & Google sign in/out, copy Account ID, Plus membership, Reminders & Alerts, Connected Devices, and App Diagnostics).
  - Built `SettingsSidebar` for desktop and tablet screens displaying user snapshot, cloud sync status, active category highlights, and PWA install shortcut.
- **Presenter / Container Navigation & Route Adapter (`src/hooks/useSettingsNavigation.ts`)**:
  - Implemented `useSettingsNavigation` custom hook syncing active tab with browser history and URL search query parameter (`?tab=settings&section=profile|appearance|account`) without hard reloads.
  - Added `resolveSettingsSection(rawSection)` adapter pattern mapping route aliases (`worship`, `routine`, `goals`, `theme`, `comfort`, `membership`, `reminders`, `devices`, `diagnostics`) gracefully into strongly typed `SettingsTab` targets with safe defaults.
- **Multi-Device Responsive Canvas**:
  - **Desktop & Tablet (`>= 768px`)**: Balanced 12-column split layout (`md:col-span-4` sticky sidebar + `md:col-span-8` active panel) inside `max-w-6xl mx-auto`, making full use of wide viewports without horizontal scrollbars or dead whitespace.
  - **Mobile (`< 768px`)**: Sticky top `SegmentedTabs` switcher (`Profile`, `Appearance`, `Account`) rendering only the active category, eliminating vertical scrolling fatigue while respecting $\ge 44$px touch targets and sub-15% sticky surface budget.
- **Tests**: Expanded `tests/companionAndOwnership.test.ts` to verify `resolveSettingsSection` routing parity, 3-tab enumeration, and composite component architecture (119 passing tests).

## 2026-12-25 — Routine-Driven Bedtime Wind-Down & Tahajjud Notifications
- **Bedtime Wind-Down Notification Scheduling (`src/types/worship.ts`, `src/utils/notificationPlanner.ts`, `src/utils/islamicContentHelpers.ts`, `src/utils/syncStateSanitizers.ts`, `src/components/worship/ReminderCategoriesCard.tsx`)**:
  - Added `bedtimeWindDown` category to `ReminderCategoryPrefs`, defaulting to enabled.
  - Wired routine-based bedtime alert in `generateRollingNotificationPlan` calculating 35 minutes before `personalProfile.sleepTime` with prophetic bedtime Sunnah reminders (dim screens, water seated, 3 Quls & Tasbeeh Fatimah 33·33·34).
  - Enhanced Tahajjud alert body with user's pre-Fajr wake target (`personalProfile.wakeTime`).
  - Added "Bedtime Wind-Down & Night Sunnah" category toggle inside Reminders & Alerts (`ReminderCategoriesCard`).
- **Tests**: Expanded `tests/notificationsAndMasjid.test.ts`, `tests/syncStateSanitizers.test.ts`, and `tests/companionAndOwnership.test.ts` (117 passing tests).

## 2026-12-25 — Unified Personalization & Profile Hub (Single Write Owner)
- **Personal Profile Schema, Merge & Rules (`src/types/navigation.ts`, `src/utils/syncStateSanitizers.ts`, `src/utils/syncMergeHelpers.ts`, `src/services/localStateStorage.ts`, `src/services/syncRepository.ts`, `firestore.rules`, `firebase-blueprint.json`, `security_spec.md`)**:
  - Added bounded `PersonalProfile` (`preferredName`, `wakeTime`, `sleepTime`, `setupCompletedAt`, `welcomeDismissedAt`, `updatedAt`) under `UserPreferences.personalProfile`, synced offline-first and validated in Firestore rules with exact `hasOnly` key whitelisting, `HH:mm` 24h regex, and `preferredName <= 60`.
  - Added `mergePersonalProfileWithCloud` (latest `updatedAt` wins for editable fields, non-empty name fallback, `Math.max` for setup/dismiss timestamps).
- **Unified Profile & Settings Hub (`src/components/settings/PersonalizationProfileSection.tsx`, `src/components/navigation/AccountSettingsPage.tsx`)**:
  - Consolidated greeting name, wake–sleep routine (`TimePicker`), city/GPS location (`openLocationPicker`), prayer calculation method, Fiqh school (`Majority`/`Hanafi`), Hijri sighting offset (`−2..+2`), and daily/Khatam reading goals into one dedicated hub inside **Account & Settings**.
- **Personalization Wiring & Zero Scattered Prompts (`HomeDashboard.tsx`, `HomeHeroSection.tsx`, `companionStream.ts`, `WorshipView.tsx`, `HijriAndJumuahSection.tsx`, `HubGoalsSection.tsx`, `HubView.tsx`)**:
  - Personalized Home greeting (`preferredName` before Google `displayName`) and live companion wake/sleep nudges (`timeHint`/`reasonHint` + subtitle copy).
  - Replaced scattered GPS/city banners, prayer method/madhhab selectors, Hijri offset steppers, and goal preset chips across Home, Worship, and Hub with clean read-only summaries linking straight to **Account & Settings**, plus a one-time dismissible welcome setup card on Home.
- **Tests**: Expanded `tests/syncStateSanitizers.test.ts`, `tests/syncMergeHelpers.test.ts`, and `tests/companionAndOwnership.test.ts`.

## 2026-12-25 — Pure 24h Live Companion Flow, Calendar Separation & 4-Column Progress Strip
- **Pure Real-Time Live Flow Engine (`src/utils/companionStream.ts`)**:
  - Removed multi-day Hijri calendar dates (`Eid`, `Muharram`, `White Days`, upcoming weekday fasts) from Home's live stream so date-based events live strictly inside **Worship → Calendar** (opened via the header **Calendar** button).
  - Added `'mubah'` legal classification alongside `fard`, `wajib`, `sunnah_muakkadah`, `nafl`, `mustahabb`, and `caution` to clearly label authentic Sunnah well-being habits (water seated in 3 sips, balanced meals, Qaylulah rest, early sleep for Fajr).
  - Enriched live Tasbeeh, Surah, Dhikr, charity/Zakat, and Sunnah habit subtitles with exact counts, prophetic benefits, and verified sources (`Sahih al-Bukhari`, `Sahih Muslim`, `Jami' at-Tirmidhi`, `Abi Dawud`, `Al-Hakim`).
  - Added smooth **next 12–24 hour rollover** so late-night windows (e.g., 10:00 PM) preview tonight's sleep Sunnah, last-third Tahajjud, and **Tomorrow's Fajr**, Morning Adhkar, Hydration/Breakfast, and Ishraq/Duha in the selected city timezone.
- **Full-Width Responsive 4-Column Progress Strip & Design-System Alignment (`src/components/home/HomeProgressStrip.tsx`, `HomePersonalCompanion.tsx`, `HomeDashboard.tsx`)**:
  - Restored the single-elevation hairline-divided 4-column card strip (**Reading Streak**, **Khatam Planner**, **Hifz Studio**, **Today's Tasbeeh**) adapting cleanly across mobile (1-col), tablet (2×2), and desktop (4-col).
  - Aligned all Home companion cards to shared UI primitives (`SurfaceCard`, `CardHeader`, `AlertBanner`, `MetaLine`, `RowList`, `InteractiveRow`, `Collapsible`, `FilterChip`, `ProgressTrack`, `Cluster`, `Button`) with a sticky left column and zero Salah checkboxes on Home.
- **Single-Owner Disliked Window Notice Deduplication (`HomeDashboard.tsx`, `HomePersonalCompanion.tsx`, `companionStream.ts`)**:
  - Eliminated triplicated "Post-Asr Window" notices on Home by removing the redundant floating top banner (`aside:nth-of-type(3)`) in Band 2 and the redundant "Caution" action row in the Live Companion `rightNow` stream.
  - Established the **Current Prayer card** (`AlertBanner tone="warning"` under the elapsed bar) as the clean, single authoritative owner for active prayer restrictions, while keeping `dislikedWindow.active` functional in the stream engine to suppress voluntary Nafl prayers.
- **Reading Streak Card Decluttering (`HomeProgressStrip.tsx`)**:
  - Removed the cramped preset goal chips (`2m`, `10m`, `20v`, `Rest Day`) from the Reading Streak card, keeping goal management single-owned inside **Hub → Goals** and restoring visual balance with a clean `ProgressTrack` and 7-day consistency indicators matching `Khatam Planner`.
- **Tests**: Updated `tests/companionAndOwnership.test.ts` to enforce zero calendar events in `comingUp`, late-night tomorrow-morning rollover, verified Tasbeeh counts/sources, `Mubah` well-being labels, design-system primitive reuse, zero duplicate disliked window banners in Band 2 or `rightNow`, and zero FilterChips inside the progress strip.

## 2026-12-25 — Home Personal Companion Stream & Single-Column Settings
- **Pure Personal Companion Stream Engine (`src/utils/companionStream.ts`)**:
  - Replaced Home's duplicate 6-row prayer check-in list with `buildCurrentNextPrayerSummary()` (active window progress + next prayer countdown) and `buildCompanionStream()` producing three ordered bands: `earlierMissed` (up to 9 recent items, zero guilt, excluding the active prayer), `rightNow` (school-aware `Fard`, `Wajib`, `Sunnah Mu'akkadah`, permissible `Nafl` with disliked-window suppression, Surah & Dhikr), and `comingUp` (next 5–10 items).
- **Home Personal Companion UI (`src/components/home/HomePersonalCompanion.tsx`, `HomeDashboard.tsx`)**:
  - Removed all Salah `Mark`/`Done` toggle buttons from Home (strictly owned by **Worship → Prayer**) and deleted obsolete `HomeCompanionTimeline.tsx`.
  - Built a serene 2-column layout: **Current & Next Prayer** card + Reading Goal on the left, and one continuous scrollable **Your Live Companion** stream on the right with animated `Collapsible` disclosures for **Earlier** and **Coming Up Next**, unboxed legal labels, and direct links to each owning screen.
- **Account & Settings Layout (`src/components/navigation/AccountSettingsPage.tsx`)**:
  - Switched Account & Settings to a centered single-column layout (`max-w-3xl mx-auto`) and moved **Membership & System** directly below the user profile card.
- **Tests**: Expanded `tests/companionAndOwnership.test.ts` to cover Hanafi vs. Majority Witr labeling, disliked-window Nafl suppression, `earlierMissed`/`comingUp` capping, and zero Home Salah checkboxes.

## 2026-12-25 — Feature Ownership Consolidation & Live Companion Home Redesign
- **Single Live Prayer & Progress Layer (`useLivePrayerContext.ts`, `useSanctuaryProgress.ts`, `masjidQuietService.ts`, `companionSuggestions.ts`)**:
  - Added `subscribeMasjidVaultChanges` pub/sub (in-tab listeners + cross-tab `storage` events) inside `masjidQuietService.ts`.
  - Centralized live clock ticks, prayer schedule, Hijri date, Ramadan/disliked windows, and Masjid Quiet evaluation inside `useLivePrayerContext`.
  - Centralized daily goal, streak, 7-day activity, Hifz due, Khatam percentage, saved count, and Salah completion inside `useSanctuaryProgress`.
  - Added pure helpers `getHeroAtmosphere`, `buildDailyTimelineSlots`, and `selectCompanionSuggestion` in `src/utils/companionSuggestions.ts`.
- **Calm Live Daily Companion Home (`HomeDashboard.tsx`, `HomeCompanionTimeline.tsx`)**:
  - Rebuilt Home into 4 purposeful bands: time-aware Hero, conditional active notices, 2-column Live Companion Timeline (chronological prayer rhythm with inline 1-tap `Mark`/`Done` check-in on started Fard prayers + Masjid Quiet footer alongside time-aware suggestion, reading goal + `2m/10m/20v` + `Rest Day` + 7-day bar, and direct owner shortcuts), and Daily Reflection.
  - Deleted obsolete `HomeStudyTrioSection.tsx`.
- **Single-Owner Deduplication Across Pillars (`WorshipView.tsx`, `MasjidQuietQuickButton.tsx`, `HubView.tsx`, `HubRemindersSection.tsx`, `AccountSettingsPage.tsx`, `DailyLearningView.tsx`)**:
  - Extracted domain-pure `MasjidQuietQuickButton` under `src/components/worship/` (preserving `src/components/ui/` purity) and reused it across Home, Worship, and Reminders & Alerts.
  - Replaced duplicate Prayer Audio & Masjid Quiet controls in `WorshipView` with a compact live status row linking to **Reminders & Alerts** (`?tab=hub&section=reminders`).
  - Removed the redundant 4-card overview KPI strip in `HubView`, stale cross-pillar bounce redirects in `DailyLearningView`, and duplicate stats strip in `AccountSettingsPage`.
  - Added `tests/companionAndOwnership.test.ts` covering suggestion priority, timeline status/toggles, hero atmosphere tokens, legacy route preservation, and `DailyLearningView` redirect hygiene.
- **Full Audit Bug Fixes, Accessibility & UI Polish (`HubRemindersSection.tsx`, `HubView.tsx`, `HomeDashboard.tsx`, `HomeCompanionTimeline.tsx`, `HomeHeroSection.tsx`, `MasjidQuietQuickButton.tsx`, `WorshipView.tsx`)**:
  - Persisted cleared `ringerSnapshot` via `saveMasjidVault(v)` and cleared any active manual quiet timer when disabling Smart Masjid Auto-Silent.
  - Added a cleaned-up 60s refresh clock for `dueHifzCount` in `HubView`, fixed the `Linked Devices & Sync` header metadata, removed the duplicate `← Hub` button on the `devices` sub-view, and raised mobile button targets to `44px` across Hub, Worship Calendar, and Home.
  - Bucketed `HomeDashboard` `timelineSlots` by minute, derived `daySeed` from `live.dayKey`, memoized `HomeCompanionTimeline`, switched `Next` status label contrast to `text-accent`, removed hero muted-text opacity thinning, and added `aria-pressed` to `MasjidQuietQuickButton`.

## 2026-12-24 — Single-Source-of-Truth Cross-Platform Design Tokens & Web Context Cleanup
- **Cross-Platform Design Token Generator (`scripts/generate-design-tokens.ts`, `package.json`, `tests/designTokensParity.test.ts`)**:
  - Generated `NimatDesignTokens.kt` (Android TV & Wear OS) and `NimatDesignTokens.swift` (Apple TV & Apple Watch) directly from `src/data/themes.ts` covering all 8 Nimat themes (`mushaf` default through `oled`).
  - Added `npm run tokens:generate`, `npm run tokens:check`, and automated parity tests verifying exact token sync, zero hardcoded colors in native companions, and unified TV Surah Ar-Ra'd 13:28 Arabic/translation copy.
- **Native TV & Watch Companion Alignment**:
  - Migrated `TvDashboardScreen.kt`, `wear/MainActivity.kt`, `TVDashboardView.swift`, and `WatchContentView.swift` onto generated `NimatDesignTokens.Dark` / `.dark`, unified Surah Ar-Ra'd 13:28 Arabic + translation on Android TV, and cached `DateFormatter` instances outside `TimelineView` / `onReceive` loops on tvOS and watchOS.
- **Web Architecture & Token Hygiene (`ShareCardSheet.tsx`, `ModalContext.tsx`, `AppContext.tsx`, `RecitationCoachSheet.tsx`, `useReusableLogic.ts`)**:
  - Derived `ShareCardSheet` canvas `BrandMark` page bevel and jade-mint fills purely from the active theme palette (removed hardcoded `#FAF5E8`, `#CBEBE0`, `#9DD9C4`).
  - Moved `activeShare` and `activeRecitationTarget` sheet state into `ModalContext`, migrating `ShareCardSheet` and `RecitationCoachSheet` off monolithic `useApp()` onto narrow hooks (`useModals`, `useNavigation`, `useAppPreferences`, `useToasts`).
  - Removed unused `useScrollState` and `WindowScrollState` dead code from `src/hooks/useReusableLogic.ts`.

## 2026-12-23 — Cross-Platform Standard UI Library, AI Elements Kit & AI Scholar Redesign
- **Design Token & Hygiene Fixes (`src/index.css`, `Tooltip.tsx`, `ColorSwatchPicker.tsx`, `tests/themeContrast.test.ts`)**:
  - Added semantic `--ds-z-tooltip: 80` layer token (between popover and toast) and replaced hardcoded `zIndex: 80` in `Tooltip`.
  - Replaced raw `border-black/15` with semantic `border-ink/15` in `ColorSwatchPicker`.
  - Added compositor-only `.ds-shimmer` and `.ds-shimmer-text` animations with full `prefers-reduced-motion` readability fallback.
- **Standard Cross-Platform UI Library (`src/components/ui/`)**:
  - Added domain-pure `ButtonGroup`/`ButtonGroupItem`, adaptive `DropdownMenu` (desktop portal popover ↔ mobile swipe `BottomSheet` with keyboard arrow nav), composable `Tabs` (`underline` & `segmented`), animated `Collapsible` & coordinated `Accordion`, reusable `Command` kit, `KbdGroup`, `CopyButton`, composable `Item`, `Spinner`, `StatusDot`, `Shimmer`/`ShimmerText`, `Breadcrumb`, and `Stepper`.
- **Reusable AI Elements Kit (`src/components/ui/ai/`)**:
  - Added domain-pure `ChatContainer`, `ChatScrollToBottom`, `ChatMessage`/`ChatBubble` (`editorial` | `user`), `ChatMessageHeader`, `ChatMessageActions`/`ChatMessageAction`, `PromptGrid`/`PromptGridItem`, `FollowUpList`, `StreamingStatus`, `CitationMarker`, `SourcesPanel`, and unified `PromptComposer` (`PromptComposerAttachments`, `PromptComposerTextarea`, `PromptComposerToolbar`).
- **AI Scholar Redesign & Audited Migrations**:
  - Redesigned AI Scholar into open editorial responses with subtle user bubbles, unified rounded `PromptComposer` footer with adaptive `DropdownMenu` pickers, real parsed collapsible `SourcesPanel` (`src/components/scholar/scholarCitations.ts`), calm hairline quote callouts (no `border-l-2`), live shimmer researching status, floating scroll-to-bottom anchor, 2×2 starter prompt grid, safe in-place **Regenerate** (`AIScholarView.tsx`), and shared `NumberInput` + `SearchBar` in `ScholarScripturePickerModal` (removing the last raw `type="number"` outside `src/components/ui/`).
  - Migrated `CommandPaletteRow` onto `CommandItem`, `MushafBookView` floating popovers onto adaptive `PopoverSurface`, `PracticeGuidesHub` and `IslamicCalendarEventsSection` category tabs onto standard `Tabs` (plus animated `Collapsible` calendar notes), `AccountSettingsPage` & `PinCompareDrawer` onto `CopyButton`, and `LinkedDevicesPanel` & `UserGrantsConsole` onto `Spinner`.
  - **Phase 4 Secondary Migrations**: Migrated `ShortcutsModal` keycaps onto `KbdGroup`, `App` `ViewLoadingFallback` onto compositor-friendly `Shimmer` blocks, `TajweedLegendBar` onto animated `Collapsible`, `ShareCardSheet` and `SubscriptionPlansView` Account ID copy actions onto `CopyButton`, and `RecitationCoachPanel` recording indicator / analyzing text / options reveal onto `StatusDot`, `ShimmerText`, and animated `motion` disclosure.
  - **Deep Audit Fixes & Shared Hook Hardening (`src/hooks/`, `src/components/ui/`)**:
    - Added LIFO overlay-stack `Escape` handling, shared `useBackOnEscape`, and `useFocusTrap` with focus restoration (`useDialogA11y.ts`, wired into `BottomSheet` and `PopoverSurface`).
    - Added unmount-safe `useClipboard`, `useOnClickOutside`, `useDebouncedValue`, `useControllableState`, `useTimeout`, `useInterval`, and `useScrollDirection` (`useReusableLogic.ts`), and moved render-phase ref mutations into `useEffect` (`useReusableLogic.ts`, `useSpeechToText.ts` + stale recognition instance guard).
    - Fixed `ToastViewport` pause/resume progress bar animation (via `MotionValue`/`animate`) and removed single-line `truncate` clipping on toast descriptions.
    - Fixed dangling `aria-controls` on `TabsTrigger` by tracking mounted `TabsContent` panels in context, removed redundant `role="dialog"` wrapping inside `DropdownMenu` (plus first-item focus fallback), reused `KbdGroup` in `CommandShortcut`, added `borderless` support to `CommandInput`, replaced `SkeletonCard` pulse with `Shimmer` and `border-black/12` with `border-ink/15` in `FeedbackPrimitives`, and added `VisuallyHidden`, `InlineRetry`, and `ProgressRing` (`StandardExtras.tsx`).
    - Fixed uncleaned timers/intervals and silent clipboard failures (`LinkedDevicesPanel`, `SubscriptionPlansView`, `SuperAdminView`, `SubscriptionCatalogConsole`, `PWAUpdatePrompt`, `HadithLibrary`, `QuranReader`), migrated `CommandPalette` onto `CommandInput`/`CommandList`/`CommandEmpty` + `useHotkeys`, added roving `tabIndex` + arrow-key navigation to `PillarSubNav`, unified `AccountSettingsPage`/`AIScholarView` onto `useBackOnEscape`, fixed the 3 UI barrel-bypass imports, and converted `motion` → `m` across UI and feature files under `<LazyMotion>`.

## 2026-12-23 — Android Debug Native Google Sign-In & Tauri Desktop Loopback PKCE
- **Android Debug Identity & Authoritative `google-services.json` (`android/app/build.gradle`, `android/app/src/main/res/values/strings.xml`, `android/variables.gradle`, `capacitor.config.json`)**:
  - Restored `applicationIdSuffix ".debug"` in `android/app/build.gradle` so development builds stay `com.ibdalabs.nimat.debug` and release builds stay `com.ibdalabs.nimat` matching the project's `google-services.json`.
  - Removed the hardcoded `default_web_client_id` override from `android/app/src/main/res/values/strings.xml` so the Google Services Gradle plugin generates the authoritative Web Client ID from the Base64-decoded `google-services.json` secret.
  - Kept `rgcfaIncludeGoogle = true` in `android/variables.gradle` and `skipNativeAuth: true` in `capacitor.config.json` so Credential Manager returns the Google ID token directly to the Firebase Web/JS SDK (single session owner) with no invalid `getIdToken()` fallback.
- **Stop Masking Credential Manager `[16] Account reauth failed` (`src/services/firebase.ts`, `tests/core.test.ts`)**:
  - Removed `16:` from cancellation detection and checked `[16]` / `reauth failed` first so SHA-1 or OAuth client mismatches surface clear diagnostics referencing `com.ibdalabs.nimat.debug` / `com.ibdalabs.nimat` and `google-services.json`.
  - Expanded unit tests covering `[16] Account reauth failed`, cancellations, Developer Error `10`, desktop OAuth config/secret/timeout errors, missing device accounts, and clean native error formatting.
- **Tauri Desktop System-Browser Loopback PKCE OAuth (`src-tauri/src/desktop_oauth.rs`, `src-tauri/src/lib.rs`, `src-tauri/Cargo.toml`, `src-tauri/capabilities/default.json`, `src/services/nativePlatform.ts`, `src/services/firebase.ts`)**:
  - Implemented RFC 8252 loopback OAuth 2.0 (`127.0.0.1:0` ephemeral port) + SHA-256 PKCE (`S256`) + constant-time CSRF `state` verification using `tauri-plugin-opener` to launch the default system browser, exchange the authorization code over HTTPS (with optional build-time `NIMAT_DESKTOP_GOOGLE_CLIENT_SECRET` support for Google Desktop clients that require it), display a static parchment-themed confirmation page, refocus the desktop window, and sign into Firebase Auth via `signInWithCredential`.
- **CI Guardrails & Env Wiring (`.github/workflows/ci-dev.yml`, `.github/workflows/release-multiplatform.yml`, `.env.example`)**:
  - Added non-secret `google-services.json` validation confirming `com.ibdalabs.nimat`, `com.ibdalabs.nimat.debug`, and a `client_type: 3` Web OAuth client exist before building.
  - Added mandatory `ANDROID_DEBUG_KEYSTORE_BASE64` check and automated SHA-1 parity gate (`src/utils/androidSigningCheck.ts`, `scripts/verify-android-signing.ts`) in `ci-dev.yml` so broken debug APKs fail before uploading to Firebase App Distribution; documented `ANDROID_DEBUG_KEYSTORE_BASE64`, dev `VITE_FIREBASE_MEASUREMENT_ID`, `VITE_DESKTOP_GOOGLE_CLIENT_ID`, and optional `NIMAT_DESKTOP_GOOGLE_CLIENT_SECRET` in `docs/standards/FIREBASE_AND_SECRETS_SETUP.md`.
  - Enabled `release_desktop=true` on tag pushes, added explicit `npm run build` before `tauri-action`, set `releaseDraft: false`, wired Firebase + `VITE_DESKTOP_GOOGLE_CLIENT_ID` / optional `NIMAT_DESKTOP_GOOGLE_CLIENT_SECRET` env vars into both build and `tauri-action` steps, and added explicit `environment: development` (`web-pwa-dev`, `desktop-dev-release`) and `environment: production` (`desktop-release`) bindings so environment-scoped secrets/variables inject correctly.
- **Observability, Telemetry Hardening & PWA Error Preservation (`src/services/firebaseTelemetry.ts`, `src/context/AppContext.tsx`, `src/components/ErrorBoundary.tsx`, `src/services/firebase.ts`, `server/logger.ts`, `server.ts`, `server/routes/aiScholar.ts`, `server/routes/aiRecitation.ts`)**:
  - Enriched native Crashlytics with `platform`/`app_version`/`source`/`active_tab` custom keys, user ID sync/clear on auth state changes, PII-redacted breadcrumbs, parsed `StackFrame[]` stack traces, and non-cancelled auth error reporting (`login` / `auth_error` Analytics events + Crashlytics `recordException`).
  - Fixed `traceAsync()` to briefly await telemetry initialization so early startup Quran/Hadith traces are preserved; forwarded React `componentStack` from `ErrorBoundary`.
  - Fixed standalone PWA web sign-in (`shouldRewriteWebPopupError`) so unrelated Firebase Auth errors are no longer masked as `auth/popup-blocked`.
  - Introduced zero-dependency structured JSON `serverLogger` with PII redaction across Express middleware and AI API routes; passed `VITE_FIREBASE_MEASUREMENT_ID` into dev CI builds.

## 2026-12-22 — Action Item, Toggle & Group Design System Harmonization
- **Harmonized Primitives (`ControlPrimitives.tsx`, `DataAndActions.tsx`, `LayoutPrimitives.tsx`)**: Extended `SettingToggleRow` with `variant?: 'card' | 'flush'` matching `InteractiveRow`, aligned horizontal insets to standard `px-3.5 sm:px-4 py-[var(--ds-row-py)]`, and established `<RowList framed>` as the canonical container for grouped items with border radius (`rounded-[var(--ds-radius-control)]`), hairline borders, surface background, and hairline dividers.
- **Account Settings Complete Group Alignment (`AccountSettingsPage.tsx`)**: Replaced the isolated `SurfaceCard` around Eye-Comfort Helpers and the loose, un-bordered App Diagnostics toggle with structured `SectionHeading` + `<RowList framed>` groups. Every section in the right column (Reading Theme, Eye-Comfort Helpers, Alerts & Devices, Privacy & Diagnostics, and Membership & System) now follows the exact same framed group architecture without card-inside-card nesting or floating un-grouped toggles.
- **Hub Overview Framed Group Consistency (`HubView.tsx`)**: Converted the 3-column Hub launchpad (Study, Practice, Library) and the bottom "Get Nimat on All Devices" row from outer cards to `<RowList framed>` groups with `variant="flush"` items, delivering identical radius, background, border, and divider styling across Hub and Settings.
- **Drawer & Dialog Parity (`DisplaySettingsDrawer.tsx`, `LinkedDevicesPanel.tsx`, `HubRemindersSection.tsx`)**: Aligned reading & audio features in Quran settings drawer, sync categories in Linked Devices dialog, and master alert toggle in Hub alerts into `<RowList framed>` containers.

## 2026-12-22 — Hub Action Card Alignment, Duplicate Alerts Removal & Account Settings Note
- **Hub Overview Clean 3-Group Architecture (`HubView.tsx`)**: Removed redundant Group 4 (Alerts) card and accidental duplicate `Linked Devices & Sync` practice row from Hub Overview, consolidating reminders and device sync inside Account Settings (and Worship/Command Palette); rebalanced the grid into a symmetrical 3-column launchpad (`Study`, `Practice`, `Library`); updated the overview header kicker to `'Study · Practice · Library'` and the 4th stat strip item from Alerts to `Saved Items` (`{savedTotalCount}` bookmarks + notes).
- **Tactile Rounded Action Item Styling (`HubView.tsx`)**: Upgraded all action rows across Study, Practice, and Library from `variant="flush"` to `variant="card"` (`className="min-h-[52px] bg-canvas hover:bg-subtle/70"`), giving every action item the exact rounded border radius (`rounded-[var(--ds-radius-control)]`), hairline border, and `active:scale-[0.99]` tactile press feedback loved in Account Settings. Upgraded "Get Nimat on All Devices" to standalone `InteractiveRow variant="card"`.
- **Account Settings Reminder Categories Note (`AccountSettingsPage.tsx`)**: Added the explanatory reminder categories guidance note ("Optional reminder categories include White Days (13–15), Friday Surah Al-Kahf, Daily Adhkar, and historical Islamic milestones.") directly beneath the Reminders & Alerts group in Account Settings.

## 2026-12-22 — Routed Account Settings Page & In-Shell AI Scholar Workspace
- **Account & Settings Page (`AccountSettingsPage.tsx`, `App.tsx`, `Navigation.tsx`, `navigationRoutes.ts`, `commandPaletteSearch.ts`)**: Replaced the slide-over `AccountSettingsSheet` modal with a URL-routed two-column page (`?tab=settings`, alias `?tab=account`) inside the main Header & Sidebar shell with live sync and profile management, top-bar Avatar routing, and Command Palette entry; removed the redundant in-header `← Back` button in favor of clean title/metadata headers while preserving `Esc` and browser back history.
- **Hub Sub-Section Router Parity & Fix (`AccountSettingsPage.tsx`, `AppContext.tsx`, `App.tsx`, `HubView.tsx`, `navigationRoutes.ts`)**: Fixed an issue where clicking "Reminders & Alerts" or "Linked Devices & Sync" from Account Settings (or Worship/Command Palette) was reset to Hub Overview by adding `openHubSection()`, guarding `HubView` against re-wiping `section` on mount, supporting `section` in `buildUrlForAppTab` (`?tab=hub&section=reminders|devices`), and adding direct route aliases in `resolveLegacyRoute`.
- **In-Shell Full-Height AI Scholar (`AIScholarView.tsx`, `DesktopSidebar.tsx`, `TabletNavRail.tsx`, `App.tsx`)**: Brought `AIScholarView` inside `NavigationShell` (`fullHeight`, `hideMobileNav`) so Desktop Sidebar, Tablet Rail, and App Top Bar stay visible while preserving internal thread scrolling and an unobstructed bottom composer on mobile; removed in-header `← Back` button and extra sidebar/rail buttons to maintain a clean, uncluttered 5-pillar navigation structure (`Home`, `Quran`, `Hadith`, `Worship`, `Hub`); and superseded ADR-0013 with ADR-0017.

## 2026-12-22 — Cross-Platform Notification Parity & Masjid Restore Enhancements
- **Android Background Masjid Restoration & Ongoing Notification (`MasjidQuietRestoreReceiver.java`, `NimatAlertBridgePlugin.java`, `AndroidManifest.xml`, `messagingService.ts`, `AppContext.tsx`)**: Added native `AlarmManager` restoration (`setExactAndAllowWhileIdle`/`setAndAllowWhileIdle`), `BOOT_COMPLETED` reconciliation, persistent `"Masjid Quiet Active"` notification with 1-tap `"Restore Sound"` action, and `reconcileMasjidAutoSilence()` on app load/resume so Android never stays stuck in Vibrate mode.
- **Desktop Tray Persistence & Tray Toggle Fix (`src-tauri/src/lib.rs`, `AppContext.tsx`)**: Added `WindowEvent::CloseRequested` hide-to-tray behavior so background prayer timers and tray countdown stay running when the Desktop window is closed; fixed tray `"Toggle Masjid Quiet (45m)"` to toggle cleanly off when active.
- **Web Tab Title Countdown, Home Quick Toggle, iOS Focus Tip & Watch Prayer Haptics (`notificationActionHelpers.ts`, `HomeDashboard.tsx`, `HubRemindersSection.tsx`, `WearHomeScreen.kt`, `WatchContentView.swift`)**: Added pure `formatTabCountdownTitle` + live Web/PWA browser tab countdown updates, 1-tap `45m Quiet` toggle on Home's Salah bar, guided iOS Shortcuts/Focus Automation tip card, `"Sync Watch Alerts"` button in Hub Alerts, and automatic prayer-arrival wrist haptics (12h/24h parsed) on Wear OS and Apple Watch.

## 2026-12-22 — Notifications, Deep-Link Action & Firebase Cloud Messaging Audit Fixes
- **FCM Session Lifecycle & Sign-Out Isolation (`src/services/messagingService.ts`, `src/context/AppContext.tsx`, `src/context/useAppPreferencesSlice.ts`)**: Added `syncActivePushSession()` to auto-restore foreground FCM/native listeners on boot and upgrade guest-enabled alerts to Firestore `/users/{uid}/pushTokens` upon verified sign-in; switched sign-out to `revokePushTokenOnSignOut()` (keeps offline local prayer notifications intact); allowed native Capacitor preference syncs without `VITE_FIREBASE_VAPID_KEY`; and guarded offline Firestore token writes cleanly.
- **iOS APNs Delegate & Native Push Action Listeners (`ios/App/App/AppDelegate.swift`, `src/services/messagingService.ts`)**: Added APNs device token forwarding callbacks (`capacitorDidRegisterForRemoteNotifications` / `capacitorDidFailToRegisterForRemoteNotifications`), replaced `PushNotifications.removeAllListeners()` with tracked listener handles (`registration`, `registrationError`, `pushNotificationReceived`, `pushNotificationActionPerformed`), and checked real Tauri Desktop OS notification permission via `getDesktopNotificationPermission()` / `requestDesktopNotificationPermission()`.
- **Deep-Link Routing, Idempotent Mark-Prayed & Offline Chime (`src/utils/notificationActionHelpers.ts`, `src/utils/navigationRoutes.ts`, `public/firebase-messaging-sw.js`, `src/App.tsx`, `src/services/prayerAudioEngine.ts`, `vite.config.ts`)**: Added pure `parseSalahPrayerKey` and `resolveNotificationNavigationTarget`, fixed `'qada'` routing in `resolveLegacyRoute`, preserved `section` and `?markPrayed=` in `firebase-messaging-sw.js` and `App.tsx` cold-start/deep-links, used idempotent `markSalahIfUnlogged` (preventing accidental toggle-off), resumed suspended `AudioContext`s on chime playback, precached `sounds/nimat_chime.wav` (`wav`) in Workbox, and clarified live FCM vs. local alert status badges in `HubRemindersSection.tsx`.

## 2026-12-22 — Cross-Platform Fard Alerts, Shariah Prayer Audio, Smart Masjid Auto-Silent & Haptics
- **Unified Alerts, Fard DND & Silent/Vibrate Delivery (`src/utils/notificationPlanner.ts`, `src/services/messagingService.ts`, `public/firebase-messaging-sw.js`)**:
  - Added 7-day rolling offline scheduler (`generateRollingNotificationPlan`, capped at 56 items) supporting 11 categories: 5 daily Fard prayers (`perPrayerAlerts`) + `0/10/15m` lead times, Jumu'ah Fard + Al-Kahf + pre-Maghrib Hour of Acceptance, Ramadan & voluntary Suhoor/Iftar, Last Third of Night (Tahajjud), Morning/Evening Adhkar, Hifz due reviews, Daily Quran goal protection, White Days (13–15 Hijri excluding Eid/Tashreeq), canonical & custom Hijri events, Wajib Zakat al-Fitr (27 Ramadan) / Hawl, and Qada nudges.
  - Enforced strict Fiqh separation in `resolveNotificationDeliveryPolicy`: only `urgency === 'fard'` may use Android `fard_dnd_bypass` or iOS `timeSensitive` interruption when `fardDndBypassEnabled` is explicitly opted in; `fardSilentVibrateOnly` preserves vibration for silenced Fard alerts; `isMasjidQuiet` forces silent delivery.
- **Native Bridges (`android/`, `ios/`, `src-tauri/src/lib.rs`, `src/services/nativePlatform.ts`)**:
  - Android: Added `NimatAlertBridgePlugin.java` + `AndroidManifest.xml` permissions (`SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, `ACCESS_NOTIFICATION_POLICY`, `ACCESS_WIFI_STATE`, `RECEIVE_BOOT_COMPLETED`) for notification channels, exact-alarm/DND settings checks, saved Masjid Wi-Fi SSID lookup, and recoverable `AudioManager` ringer snapshot silence/restore.
  - iOS & Desktop: Added `NimatAlertBridgePlugin.swift` + `App.entitlements` (`time-sensitive`), `nimat_chime.wav` across web/Android/iOS, `Toggle Masjid Quiet (45m)` tray item in `src-tauri/src/lib.rs`, Tauri permission-checked notifications, PWA `navigator.setAppBadge` counts, and RFC 5545 `.ics` export (`buildIcsCalendarExport`).
- **Shariah Audio & Free Smart Masjid Auto-Silent (`src/services/prayerAudioEngine.ts`, `src/utils/masjidQuietEngine.ts`, `src/services/masjidQuietService.ts`)**:
  - Added selectable `prayerSoundMode` (`system`, pure 528Hz/660Hz sine `chime`, offline-cached vocal `adhan` in `CacheStorage`, `silent`) with zero musical instruments.
  - Built zero-paid-maps Masjid Auto-Silent evaluating priority `manual_timer (45m)` > `saved_wifi` > `saved_pin` > `osm_cached` (free OpenStreetMap Overpass 8km cache, 14-day TTL) during Fard/Jumu'ah windows.
- **Expanded Haptics, Alert Inbox & UI (`HubRemindersSection.tsx`, `WorshipView.tsx`, `HomeDashboard.tsx`, `QiblaCompassPanel.tsx`, `ReminderCategoriesCard.tsx`)**:
  - Gated `triggerNativeHaptic` on synced `hapticsEnabled` preference; added haptics for Salah completion (`medium`/`success`), Juz/Khatam (`success`), Qibla Kaaba alignment lock (`±3°` enter / `±8°` exit), Quran bookmarks/pins (`light`), and prayer alert arrival.
  - Added In-App Alert Inbox (`computeActiveDueAlerts`), per-prayer & Fard-duty controls, synced `ReminderCategoriesCard`, and 1-tap missed Fard prayer mark + Masjid Quiet pill on Home.
- **Schema Parity & Tests (`firestore.rules`, `firebase-blueprint.json`, `security_spec.md`, `tests/notificationsAndMasjid.test.ts`)**: Synced new preference keys (`<= 60` max field bound, bounded alert maps) and added unit tests covering planning, delivery policies, ICS export, Masjid Quiet, alert inbox, sanitizers, and cloud preference merges.

## 2026-12-22 — Multi-Theme & RTL Browser Visual Regression Suite (`npm run test:visual`)
- **Automated Chromium Suite (`tests/browser/visualRegression.ts`, `package.json`, `.gitignore`)**: Added `npm run test:visual` using `playwright-core` + headless Chromium to capture `tmp/visual-regression/` PNGs and verify all 8 themes (`mushaf`, `light`, `sepia`, `sage`, `elder`, `kids`, `dark`, `oled`), rendered WCAG AA contrast ratios (`>= 4.5:1`), adaptive compact density tokens (`--ds-control-h`, `--ds-row-h`, `.elder-comfort`), 5-pillar desktop (`1280×800`) and mobile (`390×844`) zero overflow, unclipped `[role="tablist"]` controls, RTL Arabic (`dir="rtl"`), Command Palette overlay, and `>= 44px` mobile bottom nav touch targets (**20/20 checks**, `0 pageerror`s).
- **Layout Regressions Fixed**:
  - `src/components/quran/QuranReaderToolbar.tsx`: Added `flex-wrap` and `shrink-0` on layout `SegmentedTabs`, and deferred verbose Display & Audio inline details to `2xl` when the desktop index pane is open so the `Mushaf` tab never clips at `1280px`.
  - `src/components/ui/ControlPrimitives.tsx` & `FeedbackPrimitives.tsx`: Adjusted `SegmentedTabs` mobile padding (`px-2.5 sm:px-3.5`) and `PageHeader` actions `max-w-full` so 4-tab headers (`Worship & Prayer`) fit at `390px` without right-edge clipping.
  - `src/components/HomeDashboard.tsx` & `WorshipView.tsx`: Enabled clean flex wrapping on the home prayer times header at `390px` and shortened the city directory search placeholder so it fits neatly beside the `/` shortcut badge.

## 2026-12-22 — Design System v2, Adaptive Compactness & Architecture Refinement
- **Semantic Typography Scale & Sub-12px Cleanup (`src/index.css` + ~80 components)**: Added `.type-title`, `.type-body`, `.type-meta`, and `.type-micro` (`@layer components`) backed by CSS custom properties and `.elder-comfort` floor overrides; replaced 235 sub-12px `text-[9|10|11px]` literals across the codebase, leaving only 6 documented geometric exceptions across 5 allowlisted files.
- **Adaptive Compact Density (`src/index.css`, `ControlPrimitives.tsx`, `LayoutPrimitives.tsx`, `DataTable.tsx`)**: Added desktop fine-pointer compaction tokens (`@media (min-width: 768px) and (pointer: fine)` for `--ds-control-h*`, `--ds-row-h`, `--ds-table-cell-py`) while preserving `>= 44px` mobile touch targets and `.elder-comfort` floor sizing.
- **UI Primitives Split & Compact Primitives (`src/components/ui/`)**: Decomposed `Primitives.tsx` into `LayoutPrimitives.tsx`, `ControlPrimitives.tsx`, and `FeedbackPrimitives.tsx` behind a clean 67-line barrel, extracted `DataTable.tsx`, added compact layout primitives (`Stack`, `Cluster`, `RowList`, `SettingRow`, `KeyValueRow`, `SectionHeading`, `MetaLine`, `Disclosure`, `LinkButton`), and migrated all raw `<a>` and `<table>` elements outside `src/components/ui/`.
- **Types, Command Palette & Context Decomposition**: Split `src/types/app.ts` into 5 domain modules (`entitlements`, `navigation`, `platforms`, `quran`, `worship`); extracted pure zero-DOM `src/utils/commandPaletteSearch.ts` + `CommandPaletteRow.tsx` from `CommandPalette.tsx`; extracted `useAppWorshipAndProgressSlice.ts`, stable `AppActionsContext` (`useAppActions()`), and `AppPreferencesContext` (`useAppPreferences()`) from `AppContext.tsx` (1,868 → **1,039** lines) while keeping `useApp()` 100% backward-compatible and migrating narrow callers (`PWAUpdatePrompt`, `ChromeContext`, `ShortcutsModal`, `PracticeGuidesHub`, `ZakatCalculatorPanel`, `ReminderCategoriesCard`, `IslamicCalendarEventsSection`).
- **Tests & Static Guards (`tests/commandPaletteSearch.test.ts`, `tests/themeContrast.test.ts`)**: Added pure unit tests for Command Palette direct jumps & matching plus static guards for adaptive density tokens, raw `<a>`/`<table>` bans, sub-12px allowlist, UI primitive domain purity, and barrel parity (**77/77 passing**).

## 2026-12-22 — TV Pairing Determinism, Declarative TTL Config & Service Splits (Slice 6)
- **TV Pairing Code Determinism (`server/tvPairing.ts:24`)**: Removed `'L'` from `UNAMBIGUOUS_CODE_CHARS` so generated 6-character pairing codes never contain `[01OIL]` (`1,000/1,000` clean; full suite **68/68** passing deterministically).
- **Declarative Firestore TTL Overrides (`firestore.indexes.json`)**: Added `fieldOverrides` with `"ttl": true, "indexes": []` on `expireAt` for `tv_pairings` and `tv_pairing_codes` (live activation still requires running `./scripts/setup-firestore-ttl.sh` in Cloud Shell, `firebase deploy --only firestore:indexes` after authenticating, or Firebase Console).
- **Sync & Catalog Service Decomposition**: Extracted `src/services/localStateStorage.ts` (406 lines) and `src/services/linkedDevicesSync.ts` (309 lines) from `src/services/syncRepository.ts` (1,780 → **1,159 lines**); extracted `src/data/subscriptionCatalogDefaults.ts` (384 lines) from `src/services/subscriptionCatalogService.ts` (1,106 → **751 lines**), preserving all existing re-exports and runtime behavior.

## 2026-12-22 — Architecture & Design System Roadmap Completion (Slices 1–5)
- **Design System Unification (Slice 1)**: Added `placement="right-bottom"` to `PopoverSurface`, migrated `ThemePickerPopover` and `WordMeaningPopover` onto `PopoverSurface`/`IconButton`/`Button` (**0** custom `role="dialog"` outside `ui/`), migrated 9 pure raw card shells onto `SurfaceCard` (16 intentional non-card containers remaining), and added dialog-primitive guard #57 in `tests/themeContrast.test.ts`.
- **Sync Merge Helpers & Tests (Slice 2)**: Extracted pure zero-Firebase domain merge helpers into `src/utils/syncMergeHelpers.ts` (394 lines) from `src/services/syncRepository.ts` (2,061 → **1,779 lines**) with unit tests in `tests/syncMergeHelpers.test.ts`.
- **Root Context Slices (Slice 3)**: Extracted `useAppPreferencesSlice.ts` (242 lines, owning location/GPS permission observation) and `useAppStudyLibrarySlice.ts` (447 lines) from `src/context/AppContext.tsx` (2,394 → **1,867 lines**) behind the unchanged `useApp()` facade.
- **Reader, Mushaf, Coach & Hifz Splits (Slice 4)**: Extracted `src/utils/mushafPagination.ts` (102 lines + `tests/mushafPagination.test.ts`) and `MushafPageCard.tsx` (386 lines) from `MushafBookView.tsx` (1,250 → **838**); `RecitationVoiceSettingsPanel.tsx` (119) and `RecitationScripturePlate.tsx` (181) from `RecitationCoachPanel.tsx` (1,269 → **1,056**); `HifzAddCardSheet.tsx` (157) from `HifzStudio.tsx` (1,274 → **1,181**); and `QuranAyahActionSheet.tsx` (134) from `QuranReader.tsx` (1,349 → **1,255**).
- **Server Routers & Guard Adapters (Slice 5)**: Slimmed `server.ts` (1,095 → **132 lines**) by extracting `server/ai/clientsAndAuth.ts` (174), `server/routes/aiScholar.ts` (335), and `server/routes/aiRecitation.ts` (488); split `server/entitlementGuard.ts` (1,062 → **831 lines**) by extracting `server/auth/firebaseTokenVerifier.ts` (159) and `server/entitlements/firestoreRestAdapter.ts` (93) with pure Node unit tests in `tests/serverAuthHelpers.test.ts`. Preserved all auth, rate-limiting, fail-closed quota checks, and server-only `GEMINI_API_KEY` guarantees.

## 2026-12-22 — SurfaceCard Tailwind v4 Cascade Fix & `--color-accent-soft` (Wave 7)
- **Registered Missing `--color-accent-soft` (`src/index.css`)**: Added `--color-accent-soft: color-mix(in srgb, var(--ds-accent) 12%, transparent)` in `@theme inline`, fixing 11 `bg-accent-soft*` call sites that previously compiled to nothing across all 8 themes.
- **`SurfaceCard` `tone="custom"` & Cascade Fix (`src/components/ui/Primitives.tsx` + 11 components)**: Discovered in compiled Tailwind v4 CSS order that default `bg-surface`, `border-hairline`, and `p-[var(--ds-card-pad-*)]` silently overrode caller `bg-*`, `border-accent*`/`border-gold*`, and `p-*` utilities. Added `tone="custom"`, migrated 30+ colliding call sites (`tone="custom"` / `padding="none"`), and converted 9 more raw card shells across `RecitationCoachPanel`, `AIScholarView`, and `SubscriptionCatalogConsole` onto `SurfaceCard` (raw card shells: 34 → 26).
- **Regression Guard (`tests/themeContrast.test.ts`)**: Added test #56 enforcing `--color-accent-soft` definition and blocking future `SurfaceCard` `bg-*`/`border-*`/`p-*` cascade collisions (**56/56 passing**).

## 2026-12-22 — Semantic Z-Layers, Pure DatePicker & SurfaceCard Unification (Wave 6)
- **Zero Raw `z-10`–`z-50` Classes (`src/components/`)**: Migrated all 19 remaining raw Tailwind z-index utilities across `Primitives`, `IslamicOrnaments`, `AdaptiveActionToolbar`, `QiblaCompassPanel`, `TasbeehAndAdhkarPanel`, `InteractiveArabicText`, `QuranReaderToolbar`, `MushafBookView`, `TabletNavRail`, `DesktopSidebar`, `MobileBottomNav`, `AIScholarView`, `OfflineIndicator`, and `HomeHeroSection` to semantic `--ds-z-*` tokens with identical numeric stacking values, and added a regression guard in `tests/themeContrast.test.ts`.
- **100% Domain-Free `ui/forms/` (`DatePicker.tsx`, `FastingAndQadaPanel.tsx`)**: Replaced `services/hijriCalendar` import inside `ui/forms/DatePicker.tsx` with generic `getMonthSubtitle`, `getDaySubtitle`, and `formatSelectedDate` callbacks supplied by `FastingAndQadaPanel.tsx`.
- **Card Shell Unification**: Migrated 11 raw `rounded-[var(--ds-radius-card)]` shells across `SubscriptionPlansView` (7), `SubscriptionComparisonTables` (2), and `SubscriptionAddonBuilder` (2) onto `SurfaceCard` (0 raw card shells left across all three subscription modules).

## 2026-12-22 — Pure Design System Primitives & Token Hygiene (Wave 5)
- **New Pure UI Primitives (`src/components/ui/DisplayPrimitives.tsx`)**: Added zero-domain-dependency `Kbd`, `Avatar`, `AudioDockShell`, `SkeletonLines`, `StatTile`, and `Divider`, re-exported from `src/components/ui/index.ts`.
- **Contrast & CSS Token Fixes (`src/index.css`, `UpdatePromptBanner`, `HifzStudio`, `HomeDashboard`, `BottomSheet`, `AppTopBar`)**: Fixed `bg-accent text-white` (`UpdatePromptBanner`) and `bg-danger text-white` Dark/OLED contrast bug (`HifzStudio`) → `text-accent-ink`; moved hero atmosphere gradients (`--ds-hero-veil-*`/`--ds-hero-tint-*`), scrim (`--ds-scrim`), topbar shadow (`--ds-shadow-topbar`), and gold ring shadows (`--ds-shadow-gold-ring*`) to CSS tokens; replaced raw `z-20`/`z-30` in touched shells with `--ds-z-*`.
- **Duplicate Shell Unification**: Migrated all 7 raw `<kbd>` tags to `Kbd`, duplicated avatars (`AppTopBar`, `AccountSettingsSheet`) to `Avatar`, floating docks (`AudioDockAndRepeatSheet`, `HadithNarrationDock`) to `AudioDockShell`, loading bars (`SurahInfoDrawer`, `AyahStudyDrawer`) to `SkeletonLines`, `PillarSubNav` bar styles to shared `SUBNAV_BAR_CLASS`, and `RecitationFeedbackReport` card/KPI blocks to `SurfaceCard` + `StatTile`.
- **Regression Guards (`tests/themeContrast.test.ts`)**: Added static assertions blocking `bg-accent`/`bg-danger` paired with `text-white` and literal `shadow-[...]` classes across `src/components/`.

## 2026-12-22 — Architecture & Design System Refactoring (Phases 3–5 Wave 4)
- **Home & Coach Decomposition**: Extracted `HomeDailyReflectionSection` (197) and `HomeStudyTrioSection` (110) from `HomeDashboard.tsx` (997 → 770 lines), and `RecitationFeedbackReport` (191) from `RecitationCoachPanel.tsx` (1,414 → 1,268 lines).
- **`InteractiveRow` Flush Variant (`src/components/ui/DataAndActions.tsx`)**: Added `variant?: 'card' | 'flush'` so hairline-divided lists inside `SurfaceCard` avoid nested card boxes while sharing accessible hover/chevron/tabular-nums behavior.
- **Button & Row Unification**: Unified `HubView.tsx` Overview groups and back action (1,043 → 978 lines; raw `<button>`: 17 → 8) onto `InteractiveRow` (`flush`) and `Button`; unified `HomeDashboard.tsx` goal presets, Rest Day, guest dismiss, and Sunnah quick tools (raw `<button>`: 23 → 7) onto `FilterChip`, `IconButton`, and `Button`.

## 2026-12-22 — Architecture & Design System Refactoring (Phases 3–5 Wave 3)
- **Pure Sync Sanitizers (`src/utils/syncStateSanitizers.ts`, `tests/syncStateSanitizers.test.ts`)**: Extracted 24 zero-Firebase sanitizers and `toSafeFirestoreId` from `syncRepository.ts` (2,392 → 2,061 lines) with re-exports preserving compatibility and unit test coverage (55/55 passing).
- **Subscription & Hifz Decomposition**: Extracted `SubscriptionAddonBuilder` and `SubscriptionComparisonTables` from `SubscriptionPlansView` (1,260 → 910 lines) and `HifzRecallRatingBar` from `HifzStudio` (1,332 → 1,274 lines).
- **Design System Button/Chip Unification**: Replaced repeating raw `<button>` grids in `AudioDockAndRepeatSheet` (13 → 9), `RecitationCoachPanel` (12 → 9), `SubscriptionPlansView` (4 → 1), and `HifzStudio` (12 → 8) with `FilterChip` and `Button`.

## 2026-12-22 — Architecture & Design System Refactoring (Phases 3–5 Wave 2)
- **Zero Remaining Raw Labels Outside `ui/`**: Migrated all remaining `<label>` elements across `UserGrantsConsole`, `SubscriptionCatalogConsole`, `LinkedDevicesPanel`, `IslamicCalendarEventsSection`, `AudioDockAndRepeatSheet`, `DisplaySettingsDrawer`, `RecitationTutorView`, `RecitationCoachPanel`, and `SuperAdminView` to `<FormField>`.
- **Context & View Decomposition (`ModalContext`, `HubView`)**: Wired `src/context/ModalContext.tsx` (`useModals`) into `AppContext` behind the unchanged `useApp()` facade; extracted `HubGoalsSection`, `HubStatsSection`, and `HubRemindersSection` from `HubView` (1,434 → 1,043 lines) and unified folder/target/lead-time controls with `FilterChip`.
- **Server Modularization (`server/middleware/security.ts`, `server/ai/geminiHelpers.ts`)**: Extracted rate limiting, security/CORS middleware, and Gemini model/retry/timeout helpers from `server.ts` (~1,405 → 1,095 lines).
- **Tests (`tests/sm2AndHijri.test.ts`)**: Added unit coverage for SM-2 scheduling, Hijri date clamping/month grids, and Gemini attempt-plan/error helpers (52/52 tests passing).

## 2026-12-22 — Architecture & Design System Refactoring (Phases 3–5 Slices)
- **Hotspot UI Unification**: Migrated raw `<label>` blocks and inline toggle/chip/action buttons to `FormField`, `FilterChip`, `IconButton`, and `Button` in `WorshipView`, `HijriAndJumuahSection`, and `HomeDashboard`.
- **Context Decomposition (`src/context/ToastContext.tsx`, `src/context/NavigationContext.tsx`, `AppContext.tsx`)**: Extracted transient toast and active-tab navigation providers (`useToasts`, `useNavigation`) behind the unchanged `useApp()` facade.
- **View & Server Decomposition**: Extracted `QiblaCompassPanel` and `TasbeehAndAdhkarPanel` from `WorshipView` (~1,463 → ~965 lines), `HomeHeroSection` from `HomeDashboard`, and `server/routes/healthAndAdmin.ts` from `server.ts`.
- **3-Layer Admin Parity Guard (`tests/entitlementPolicy.test.ts`)**: Added `firestore.rules` `SUPER_ADMIN_EMAIL` parity check alongside client and server checks.

## 2026-12-22 — Architecture & Design System Hardening (Phases 1–2)
- **Semantic Tokens & Z-Layer Scale (`src/index.css`)**: Added `--ds-success`, `--ds-info`, fixed editorial hero/compass tokens (`--ds-hero-*`, `--ds-compass-*`), and an ordered z-layer scale (`--ds-z-sticky` through `--ds-z-toast`). Replaced hardcoded hex colors, the last raw `emerald-500` Tailwind leak (`PlatformsDownloadSheet`), `text-white` on `bg-accent` (`PlatformsDownloadSheet`), and arbitrary `z-[N]` literals (`ToastViewport`, `PopoverSurface`, `BottomSheet`, `AppTopBar`, `MushafBookView`, `ReadingProgressHairline`).
- **Shared Pure Entitlement Policy (`src/shared/entitlementPolicy.ts`)**: Unified `SUPER_ADMIN_EMAIL`, `VALID_ADDON_IDS`, feature ID sets, `getUtcDateKey`, `resolveRecommendedPack`, and `evaluateSharedFeaturePolicy` so both `src/services/subscriptionCatalogService.ts` and `server/entitlementGuard.ts` enforce identical rules with zero drift.
- **New UI Primitives (`src/components/ui/DataAndActions.tsx`, `Primitives.tsx`, `index.ts`)**: Added `Badge`, `FilterChip`, `ConfirmSheet`, `CardHeader`, `InteractiveRow`, and `Button` `danger`/`danger-subtle` variants. Migrated `PlatformsDownloadSheet`, `ZakatCalculatorPanel`, `FastingAndQadaPanel`, and `SubscriptionCatalogConsole`.
- **Automated Tests & Docs (`tests/themeContrast.test.ts`, `tests/entitlementPolicy.test.ts`, `docs/architecture/DESIGN_SYSTEM_AND_UX.md`, `docs/history/TECH_DEBT_AND_ROADMAP.md`)**: Added 8-theme WCAG AA contrast checks, hero contrast checks, z-layer ordering assertions, component token hygiene checks, and shared entitlement policy matrix tests.

## 2026-12-22 — Nimat Form & Native Control Design System and Full-App Migration
- **Pure Helpers (`src/utils/formControls.ts`)**: Added zero-dependency math/formatting utilities for decimal precision, numeric clamping/stepping, ISO date grids, 12h/24h time conversion, hex color normalization/contrast, and viewport-clamped popover positioning.
- **Design System Primitives (`src/components/ui/forms/`, `src/components/ui/Primitives.tsx`, `src/components/ui/index.ts`)**: Added editorial hairline, 8-theme-safe primitives — `PopoverSurface`, `FormField`/`FormSection`/`FormGrid`, adaptive `Select` (desktop popover + mobile `BottomSheet` + auto-search + backward-compatible JSX `<option>` children), `NumberInput`, `Slider`, `DatePicker` (with optional offline Hijri subtitles), `TimePicker`, `Checkbox`, `RadioGroup`, and `ColorSwatchPicker` — and upgraded `Input`/`Textarea` with `fieldSize` and consistent hover/focus/invalid states.
- **Full-App Migration**: Replaced raw native `<select>`, `range`, `date`, `checkbox`, `number`, and `textarea` controls across Quran (`AudioDockAndRepeatSheet`, `DisplaySettingsDrawer`, `AyahStudyDrawer`, `QuranMultiAxisIndex`, `MushafBookView`), Hadith (`HadithNarrationDock`, `HadithLibrary`), Worship (`IslamicCalendarEventsSection`, `ZakatCalculatorPanel`, `FastingAndQadaPanel`, `WorshipView`), Hifz (`HifzStudio`), Hub (`HubView`), `BookmarkFolderSheet`, and Admin consoles (`UserGrantsConsole`, `SubscriptionCatalogConsole`).
- **Tests & Docs (`tests/formControls.test.ts`, `docs/architecture/DESIGN_SYSTEM_AND_UX.md`)**: Added unit tests for all pure form helpers and documented the Form Design System primitive catalog and usage rules.

## 2026-12-22 — Replace Share Card Open Book Seal With Official Nimat Brand Logo
- **UI & Canvas (`src/components/ui/BrandMark.tsx`, `src/components/ui/index.ts`, `src/components/ShareCardSheet.tsx`)**: Added optional `accentColor` / `goldColor` overrides to `BrandMark` (defaulting to active theme CSS tokens), removed the unused `OpenBookSeal`, and replaced both the live preview SVG seal and exported PNG canvas top/footer seals (`drawOpenBookSeal`) with Nimat's official quatrefoil medallion `BrandMark` centered accurately across all 8 themes.

## 2026-12-22 — Fix Dev Server Startup Crash Under Express 5
- **Root Cause & Fix (`server.ts`)**: Replaced legacy wildcard routes `app.all('/api/*', ...)` and `app.get('*', ...)` (which threw `PathError` under `express@5.3.0`) with Express 4/5-compatible `app.use('/api', ...)` and GET/HEAD SPA fallback middleware.
- **Verification**: Restarted dev server, confirmed `/api/health` (`200 OK`), `/api/unknown` (`404 JSON`), and `/` (`200 OK`), plus 26/26 unit tests, TypeScript check, and production build.

## 2026-12-22 — Phase 4 Seasonal Sanctuary, Desktop Tray Countdown, Disliked Prayer Windows & TTL Automation
- **Companion Modes (`src/utils/companionModes.ts`, `src/components/HomeDashboard.tsx`)**: Added Ramadan Suhoor/Iftar countdown, Last-10-Nights & odd-night indicator, 30-Juz Khatam pace, and Makruh voluntary prayer window awareness (Sunrise, Solar Zenith *Zawal*, post-Asr) per Fiqh standards.
- **Desktop Tray Countdown (`src-tauri/src/lib.rs`, `src/services/nativePlatform.ts`, `src/App.tsx`)**: Added `update_tray_countdown` Tauri command and offline 60s local timer updating the system tray tooltip (`Nimat · <Prayer> in <duration> (<time>)`).
- **TV Ambient Mode (`android/tv/.../TvDashboardScreen.kt`)**: Added Jumu'ah Surah Al-Kahf and Ramadan ambient header badges.
- **Firestore TTL Automation (`scripts/setup-firestore-ttl.sh`, `docs/standards/PRODUCTION_AND_RELEASE.md`)**: Added idempotent `gcloud firestore fields ttls update expireAt` script for `tv_pairings` and `tv_pairing_codes` across dev and prod databases.

## 2026-12-22 — Phase 3 Native Watch Bridges & Offline-First TV Pairing Managers
- **Capacitor Watch Bridges (`src/services/watchBridge.ts`, `android/app/.../NimatWearBridgePlugin.java`, `MainActivity.java`, `android/app/build.gradle`, `ios/App/App/NimatWatchBridgePlugin.swift`, `src/App.tsx`)**: Added bidirectional Wear Data Layer (`NimatWearBridge`) and WatchConnectivity (`NimatWatchBridge`) plugins pushing `WatchPrayerSyncPayload` and ingesting Watch Tasbeeh deltas via `adaptWatchTasbeehMessage` with persisted `WatchAdapterCursor`.
- **Wear OS Lossless v2 Sync (`android/wear/.../WearDataSyncManager.kt`, `WearHomeScreen.kt`)**: Emits `dailyPhraseCountsJson`, `delta`, and `resetEpoch` on tap, phrase cycle, and reset.
- **TV Optional Pairing Managers (`android/tv/.../TvPairingManager.kt`, `ios/TVApp/TVPairingManager.swift`)**: Added `/api/tv/pair/{init,poll}`, `GET /api/tv/schedule` (`<channelId>.<secret>`), and 30-day offline schedule caching while preserving standalone offline boot as the default.

## 2026-12-22 — Phase 2 Server TV Pairing (`/api/tv/*`), Prohibited-Fasting Guards & Conflict-Resolution Merges
- **Firestore Rules (`firestore.rules`)**: Locked `/tv_pairings/{sessionId}`, `/tv_pairing_codes/{code}`, and `/tv_channels/{channelId}` as server-only (`allow read, write: if false`), added owner-scoped `/shared_schedules/{scheduleId}`, and permitted `lastReviewedAt` on `hifzCards` plus `countsByDeviceAndPreset` / `resetEpochs` on `dhikrStats`.
- **Server TV Pairing & Schedule API (`server/tvPairing.ts`, `server.ts`, `src/types/app.ts`)**: Added `POST /api/tv/pair/{init,claim,poll}`, `GET /api/tv/schedule` (`<channelId>.<secret>` token auth with `ownerUid` stripped), and `POST /api/tv/channel/revoke` using IAM OAuth2 service credentials, 300s TTL, rate limiters, and 5-attempt lockout. Wired pairing & revocation into `LinkedDevicesPanel.tsx`.
- **Prohibited-Fasting Suppression & Sync Merges (`src/services/hijriCalendar.ts`, `src/utils/islamicContentHelpers.ts`, `src/services/messagingService.ts`, `src/utils/syncConflictMerge.ts`, `src/services/syncRepository.ts`)**: Suppressed White Day (13 Dhul Hijjah) and Mon/Thu Sunnah fasts on Eid al-Fitr & 10–13 Dhul Hijjah; added per-device Dhikr Pn-Counter merge with 8-device `'legacy'` folding, multi-day dirty write-back, Hifz `(lastReviewedAt, repetitions)` dominance, and Note `updatedAt` LWW, all covered by `tests/core.test.ts`.

## 2026-12-22 — Phase 1 Multi-Device Linking, Watch Normalization Adapter & Linked Devices UI
- **Firestore Rules (`firestore.rules`)**: Added `/users/{userId}/devices/{deviceId}` single-owner schema & bounds validation and expanded `isValidPushToken` platform whitelist (`web`, `pwa`, `android`, `ios`, `desktop`).
- **Types, Watch Adapter & Sync (`src/types/app.ts`, `src/utils/watchSyncAdapter.ts`, `src/services/syncRepository.ts`)**: Added `LinkedDeviceRecord`, `WatchPrayerSyncPayload`, `WatchTasbeehDeltaPayload`, `adaptWatchTasbeehMessage` (v1/v2 normalization + idempotent cursor), and `/users/{uid}/devices` CRUD helpers.
- **Linked Devices UI & Deep Links (`src/components/platforms/LinkedDevicesPanel.tsx`, `HubView.tsx`, `AccountSettingsSheet.tsx`, `CommandPalette.tsx`, `navigationRoutes.ts`, `App.tsx`)**: Added `?tab=hub&section=devices` with device cards, 8-state semantic status badges, rename/unlink/sync-scope `BottomSheet` controls, TV pairing code hook (`setPendingTvPairTarget`), and unit tests in `tests/core.test.ts`.

## 2026-12-22 — Linked Wear OS (`:wear`) & Android TV (`:tv`) into Android Gradle & CI
- Included `:wear` (`com.ibdalabs.nimat.wear`) and `:tv` (`com.ibdalabs.nimat.tv`) in `android/settings.gradle`, added Kotlin/Compose Gradle plugins (`2.2.10`) in `android/build.gradle`, and configured `.debug` suffix + `key.properties` signing + `proguard-rules.pro` for both modules (zero Firebase app registration needed for `:wear` / `:tv`).
- Updated `.github/workflows/ci-dev.yml` (`dev-latest`) and `.github/workflows/release-multiplatform.yml` (`watch-tv-release`) to build and upload `nimat-wear-*` and `nimat-tv-*` APKs automatically.
- Updated `wear-os` and `android-tv` in `src/data/platformsCatalog.ts` to `beta` linking to `https://github.com/azharameen/nimat/releases/latest`.

## 2026-12-22 — Phase 4 Live Watch Sync & Offline TV Prayer Calculators
- **Wear OS (`android/wear/`)**: Added `WearDataSyncManager.kt` (Wear Data Layer `/nimat/prayer-schedule`, `/nimat/qibla`, `/nimat/tasbeeh` + `computeMakkahBearing`) wired into `MainActivity.kt` and `WearHomeScreen.kt`.
- **Android TV (`android/tv/`)**: Added pure-Kotlin `PrayerTimeCalculator.kt` (astronomical Fajr–Isha + Sunrise + 8 global city presets + `HH:mm:ss` Next Salah countdown) and D-pad-focusable `CitySwitcherBar` in `TvDashboardScreen.kt`.
- **Apple Watch (`ios/WatchApp/`)**: Added `WatchSyncManager.swift` (`WCSession` / `WatchConnectivity` + `UserDefaults` cache + `computeMakkahBearing`) wired into `WatchContentView.swift`.
- **Apple tvOS (`ios/TVApp/`)**: Added pure-Swift `TVPrayerCalculator.swift` (astronomical Fajr–Isha + 8 city presets + `HH:mm:ss` countdown) and Siri Remote focusable city picker (`@AppStorage`) in `TVDashboardView.swift`.

## 2026-12-22 — Standardize Platform Naming (`Nimat`) & Native Mobile/Desktop Features
- Standardized launcher/installer product naming to **`Nimat`** (`src-tauri/tauri.conf.json` `productName` + `mainBinaryName: "nimat"`, Android `strings.xml` `app_name`, iOS `Info.plist` `CFBundleDisplayName`) while preserving `"Nimat - Live with Islam"` for full window/activity titles.
- Added Desktop (Tauri v2) **System Tray** (`Open Nimat`, `Quit`, left-click restore), global quick-open shortcut (`CmdOrCtrl+Shift+N` via `tauri-plugin-global-shortcut`), and native OS notification dispatch (`dispatchDesktopNotification` in `src/services/nativePlatform.ts` & `src/services/messagingService.ts`).
- Installed `@capacitor-community/keep-awake@9.0.0` (auto-keeps screen awake during Quran, Hifz, and Recitation Tutor sessions in `App.tsx`) and `@capacitor/share@9.0.3` (native Android/iOS Share Sheet in `ShareCardSheet.tsx`).

## 2026-12-22 — Free Rolling `dev-latest` Multi-Platform Pre-Release on `main`
- Expanded `.github/workflows/ci-dev.yml` to publish **\$0-cost** development builds on every `main` push under a rolling **`dev-latest` GitHub Pre-release** (`prepare-dev-release`, `web-pwa-dev`, `android-debug-appdist` + `.apk` upload, and 3-OS `desktop-dev-release` for Windows/macOS/Linux via Tauri v2) — keeping Cloud Run / App Hosting strictly on `release` to avoid dev Cloud Build / Artifact Registry charges.

## 2026-12-22 — Direct GitHub Releases Links & Signed APK Release Artifact
- Updated `src/data/platformsCatalog.ts` directly (avoiding unnecessary Remote Config JSON overhead): `web-pwa` links to `https://nimat-678270213339.asia-southeast1.run.app`, and `android`, `windows`, `macos`, and `linux` link directly to `https://github.com/azharameen/nimat/releases/latest` (`beta` status until official Play/Store launch). Kept `ios-ipados`, `wear-os`, `apple-watch`, `android-tv`, and `apple-tv` as `coming_soon`.
- Updated `android-release` in `.github/workflows/release-multiplatform.yml` to build and attach **both** signed `.aab` and signed `.apk` (+ `.sha256`) to every GitHub Release.
- Documented all platform download links and release artifacts in `docs/standards/PRODUCTION_AND_RELEASE.md`.

## 2026-12-21 — Native Crashlytics, Push Notifications & Analytics Measurement ID Wiring
- Installed `@capacitor-firebase/crashlytics@9.0.0` and `@capacitor/push-notifications@9.0.2`.
- Wired native Crashlytics (`setEnabled` + `recordException` respecting `telemetryOptOut`) in `src/services/firebaseTelemetry.ts` and conditional `com.google.firebase.crashlytics` Gradle plugin in `android/build.gradle` + `android/app/build.gradle`.
- Wired native FCM/APNs push registration & foreground listener alongside `@capacitor/local-notifications` in `src/services/messagingService.ts`.
- Wired `VITE_FIREBASE_MEASUREMENT_ID` in `.github/workflows/release-multiplatform.yml` and documented it in `docs/standards/FIREBASE_AND_SECRETS_SETUP.md`.

## 2026-12-21 — Native Google Sign-In, Haptics, Local Notifications, Deep Links & Back Button
- Installed Capacitor 9 plugins (`@capacitor-firebase/authentication`, `@capacitor/haptics`, `@capacitor/local-notifications`, `@capacitor/app`, `@capacitor/status-bar`).
- Fixed Android/iOS Google Sign-In in `src/services/firebase.ts` using `FirebaseAuthentication.signInWithGoogle()` + `signInWithCredential` (and Tauri Desktop redirect fallback + native sign-out + Android SHA-1/Web Client ID error diagnostics).
- Added `triggerNativeHaptic` & `syncNativeStatusBar` in `src/services/nativePlatform.ts` and wired them into Tasbeeh (`WorshipView`), `HifzStudio`, `MushafBookView`, and `App.tsx`.
- Added native `@capacitor/local-notifications` permission & delivery support in `src/services/messagingService.ts`.
- Wired `@capacitor/app` deep links (`com.ibdalabs.nimat://`) and Android hardware back-button navigation in `src/App.tsx`.

## 2026-12-21 — Phase 4 Native Companion Scaffolds (Wear OS, Android TV, watchOS, tvOS)
- Scaffolded 4 isolated, 100% ad-free companion targets without altering existing Capacitor `android/` or `ios/` CI builds:
  - **Wear OS** (`android/wear/` — `com.ibdalabs.nimat.wear`): Kotlin + Jetpack Compose, wrist-haptic Tasbeeh, Next Salah & Qibla cards.
  - **Android TV / Google TV** (`android/tv/` — `com.ibdalabs.nimat.tv`): Kotlin + Compose for TV, 10-ft living-room/Masjid live clock, Hijri date, D-pad-focusable prayers & Surah Ar-Ra'd 13:28 reflection.
  - **Apple Watch** (`ios/WatchApp/` — `com.ibdalabs.nimat.watchkitapp`): SwiftUI `TabView` with Prayer summary & haptic Tasbeeh progress ring.
  - **Apple tvOS** (`ios/TVApp/` — `com.ibdalabs.nimat.tv`): SwiftUI 10-ft living-room/Masjid dashboard with `TimelineView` clock, focusable prayer row & Surah Ar-Ra'd 13:28 reflection.

## 2026-12-21 — Group Dependabot PRs, Remove Unused `lucide-react` & `LazyMotion` Setup
- Grouped minor/patch updates in `.github/dependabot.yml` across `npm`, `github-actions`, `gradle` (`/android`), and `cargo` (`/src-tauri`), and added a semver-major ignore rule for `@types/node` so types stay aligned with Node 24 LTS.
- Removed unused `lucide-react` dependency (`package.json`, `package-lock.json`, `vite.config.ts`) — the entire app already uses `@phosphor-icons/react` exclusively.
- Wrapped `src/App.tsx` with `LazyMotion` (`domMax`) and migrated `Tooltip.tsx`, `ToastViewport.tsx`, and `ThemePickerPopover.tsx` to `m.div`.
- Verified `npm audit --omit=dev`: all 4 moderate findings are build-time transitive deps inside `vite-plugin-pwa → workbox-build → glob/minimatch` (none affect runtime).

## 2026-12-21 — Reset Initial App Version to `1.0.0` Across All Platforms
- Reset baseline version from legacy `2.4.0` to **`1.0.0`** across `package.json`, `src/utils/appVersion.ts`, `android/app/build.gradle`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml` for the fresh `com.ibdalabs.nimat` launch.

## 2026-12-21 — Updated App ID to `com.ibdalabs.nimat` & Added Firebase/Secrets Setup Guide
- Updated canonical mobile/desktop app ID from `com.ai.afazs.nimat` to **`com.ibdalabs.nimat`** (with Android side-by-side debug flavor `com.ibdalabs.nimat.debug`) across `capacitor.config.json`, `android/` (incl. `MainActivity.java` package move), `ios/`, `src-tauri/`, `src/data/platformsCatalog.ts`, `scripts/build-mobile-firebase.ts`, and docs.
- Added [FIREBASE_AND_SECRETS_SETUP.md](../standards/FIREBASE_AND_SECRETS_SETUP.md) documenting which platforms need Firebase apps, exact `development` & `production` GitHub Environment secrets/variables, PowerShell keystore/Base64 commands, and ruleset checklist.

## 2026-12-21 — Multi-Platform Foundation (`com.ai.afazs.nimat`), Platforms UI, Update Gate & CI/CD Security
- **Identity & Cross-Origin API**: Updated `capacitor.config.json` `appId` to `com.ai.afazs.nimat` (`androidScheme: "https"`), added `src/utils/apiUrl.ts` (`getApiUrl` / `resolveApiUrl`) across AI Scholar, Recitation Tutor, TTS, and Admin policy refresh, added strict CORS allowlist (`capacitor://localhost`, `tauri://localhost`, `ALLOWED_ORIGINS`, incl. `X-Firebase-AppCheck` & `X-Admin-Preview-Mode`) in `server.ts`, and added `src/services/nativePlatform.ts`.
- **Unified Versioning & Offline-Safe Update Gate**: Bumped `package.json` version to `2.4.0`, injected `__APP_VERSION__` via `vite.config.ts`, added pure `src/utils/appVersion.ts` (`compareSemver`, `isDevVersion`, `evaluateUpdateStatus`), synced `firebaseTelemetry.ts`, and added `src/components/UpdatePromptBanner.tsx` (soft dismissible banner + online-only force-update modal that never locks out offline worshippers).
- **Supported Platforms & Downloads UI**: Added `src/data/platformsCatalog.ts` and `src/components/platforms/PlatformsDownloadSheet.tsx` (Web/PWA, Android, iOS, Windows/macOS/Linux via Tauri v2, Wear OS, Apple Watch, Android TV, Apple tvOS) wired into `AccountSettingsSheet.tsx` and `HubView.tsx` overview.
- **GitHub Actions CI/CD & Security**: Added `.github/dependabot.yml`, `codeql.yml`, `dependency-review.yml`, `ci-dev.yml` (with Firebase App Distribution debug APK job), updated `deploy-prod.yml` (strict `release` PR-only Firestore rules/indexes deploy + `vX.Y.Z` tag creation), `release-multiplatform.yml` (per-platform release checkboxes + `v*` tag triggers), bumped CI workflows to Node 24 for Capacitor 9 compatibility, wired `platform_version_policy_json` + `UpdatePromptBanner` into `src/App.tsx`, scaffolded Tauri v2 desktop config (`src-tauri/`), generated native `android/` and `ios/` Capacitor workspaces with permissions, deep links (`com.ai.afazs.nimat://`), side-by-side `.debug` flavor, optional `key.properties` signing, added `docs/mobile/COMPANION_APPS_ROADMAP.md` (Phase 4 Watch & TV), and expanded `.gitignore` for signing/Firebase secret files.

## 2026-12-20 — Fix Startup Crash on Standalone `VITE_FIREBASE_DATABASE_ID=(default)`
- **Root Cause & Fix (`src/utils/firebaseEnv.ts`, `tests/firebaseEnv.test.ts`)**: Tightened the fail-fast `VITE_FIREBASE_APP_ID` check to trigger only when `VITE_FIREBASE_APP_ENV=production` is explicitly set (App Hosting / mobile release), preventing a startup crash in AI Studio preview when `VITE_FIREBASE_DATABASE_ID=(default)` is present in the environment without `VITE_FIREBASE_APP_ID`.
- **Verification**: Verified resolver output against exact Vite dev env vars, restarted dev server (`/api/health` 200 OK), and passed all 18 unit tests, TypeScript check, and production build.

## 2026-12-20 — Flipped Release Branching (`main` Dev Default → `release` Production)
- **GitHub Actions (`.github/workflows/deploy-prod.yml`)**: Flipped triggers so `main` (default development branch matching AI Studio sync) runs CI checks only (`npm test`, `npm run lint`, `npx eslint firestore.rules`, `npm run build`), while PR merges into `release` run CI checks and deploy shared `firestore.rules` + Standard indexes to `nimat-ai` `(default)`.
- **App Hosting & Docs**: Updated `apphosting.yaml` comments, [ADR-0016](../decisions/0016-single-project-nimat-ai-dual-app-release.md), and `docs/standards/PRODUCTION_AND_RELEASE.md` to track `release` for production rollouts.

## 2026-12-20 — Single-Project `nimat-ai` Dual-App Release Pipeline (`develop` → `main`)
- **Same-Project Resolver (`src/utils/firebaseEnv.ts`)**: Upgraded client and server config resolution to support `development` (AI Studio dev web app + dev DB) and `production` (`nimat-web` + `(default)` Standard DB) inside `nimat-ai`, with fail-fast validation when `VITE_FIREBASE_APP_ID` is omitted for production overrides and expanded unit tests (`tests/firebaseEnv.test.ts`).
- **Environment Visibility**: Updated `src/services/firebase.ts`, `src/components/SuperAdminView.tsx`, and `server.ts` startup logs to display active environment (`Development` vs. `Production`), database ID, and short Web App ID suffix.
- **App Hosting & GitHub Actions**: Scoped `apphosting.yaml` with `BUILD` (public `VITE_FIREBASE_*`) vs. `RUNTIME` (`FIREBASE_*` + `GEMINI_API_KEY` secret). Updated `.github/workflows/deploy-prod.yml` to run CI checks on `develop` & `main` and deploy shared `firestore.rules` + Standard indexes to `(default)` on `main` (App Hosting owns full-stack rollout).
- **Android Debug / Release Modes**: Updated `scripts/build-mobile-firebase.ts` and added `npm run build:mobile:debug` / `npm run build:mobile:release` scripts.
- **Docs**: Added [ADR-0016](../decisions/0016-single-project-nimat-ai-dual-app-release.md) (superseding ADR-0015), updated `docs/decisions/README.md`, `docs/standards/PRODUCTION_AND_RELEASE.md`, and `.env.example`.

## 2026-12-19 — Connected to `nimat-ai` Firebase Project
- **Firebase Provisioning**: Successfully provisioned and bound the app to Firebase project `nimat-ai` (`ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438`).
- **Configuration & Rules**: Updated `firebase-applet-config.json`, synced database ID in `firebase.json`, updated default alias in `.firebaserc`, and deployed Firestore security rules.
- **Verification**: Dev server restarted, health check 200 OK, tests (16/16) and build checks passing cleanly.

## 2026-12-19 — GitHub Import Migration & Environment Normalization
- **Lockfile & Artifact Cleanliness**: Removed redundant root `bun.lock` to ensure standard npm package management.
- **Environment Declarations**: Added `GEMINI_API_KEY=`, `PORT=3000`, and `DISABLE_HMR=false` to `.env.example` to ensure full environment parity.
- **Verification**: Verified dev server health (`/api/health` 200 OK), HTML delivery (200 OK), all unit tests passing (16/16), TypeScript lint (`tsc --noEmit`), and production build (`compile_applet`).

## 2026-12-19 — Dual-Environment Firebase Setup (Dev Default + Prod `nimat-ai` Override)
- **Kept Development Default Intact**: `firebase-applet-config.json` and `firebase.json` stay on AI Studio's managed dev project (`studio-8325749739-eefac` / `ai-studio-c59c0f3f-3562-4a8c-9df5-1360c3c65b8c`), while `.firebaserc` adds explicit `dev` and `prod` (`nimat-ai`) aliases ([ADR-0015](../decisions/0015-dual-environment-firebase-dev-and-prod.md)).
- **Shared Env Resolver (`src/utils/firebaseEnv.ts`)**: Added pure, unit-tested client & server config resolvers wired into `src/services/firebase.ts`, `server/entitlementGuard.ts`, `server.ts` startup logs, `SuperAdminView.tsx` subtitle, and `scripts/build-mobile-firebase.ts`. Partial client overrides fail fast to prevent mixing dev/prod keys.
- **Production CLI & GitHub Actions**: Added `firebase.prod.json`, `firestore.indexes.standard.json` (`"indexes": []` for Firestore Standard), expanded `.env.example` (zero secrets), and added `.github/workflows/deploy-prod.yml` (`workflow_dispatch`, ready to enable on `push` to `main`). Updated `docs/standards/PRODUCTION_AND_RELEASE.md` with GitHub Variables/Secrets and Cloud Run/App Hosting instructions.

## 2026-12-19 — Rebrand to Nimat - Live with Islam (Learn · Worship · Inspire)
- **Canonical Brand Identity** ([ADR-0014](../decisions/0014-rebrand-to-nimat-live-with-islam.md)): Renamed user-facing branding across the app shell (`DesktopSidebar`, `TabletNavRail`, `AppTopBar`, `App.tsx` maintenance screen), install/update prompts (`PWAInstallButton`, `PWAUpdatePrompt`), share cards (`ShareCardSheet` watermark and export filenames), subscription UI (`RecitationCoachPanel`, `SubscriptionPlansView`, `subscriptionCatalogService`), offline summary/audio/push fallbacks (`quranApi`, `audioController`, `messagingService`, `firebase-messaging-sw.js`), `ErrorBoundary` log prefix, `index.html` SEO/OpenGraph/JSON-LD, `vite.config.ts` PWA manifest, `capacitor.config.json` `appName`, `server.ts` Scholar prompt/health slug/startup log, and `server/entitlementGuard.ts`.
- **Preserved Identifiers**: Kept `capacitor.config.json` `appId` (`noor.al.huda.app` pending the legacy Play Store package ID), `localStorage` keys (`noor_al_huda_*`), IndexedDB name (`noor_al_huda_offline_db`), Firestore paths/rules, `metadata.json`, and teacher persona (`Ustadha/Ustadh Noor`) intact for zero-breakage continuity.
- **Verification**: `npm test` (12/12 passing), `tsc --noEmit` (0 errors), production build (`compile_applet`) succeeded, restarted dev server verified on `/api/health`.

## 2026-12-19 — Standalone Full-Screen AI Scholar, Auto-Scroll Fixes, Editorial Widths & Edge-Aware Tooltips
- **Dedicated Full-Screen AI Scholar Page** (`src/components/AIScholarView.tsx`, `src/App.tsx`): Detached AI Scholar from `NavigationShell` and `HubStudyBar` into its own `h-dvh overflow-hidden` full-screen chat screen with a pinned header, **Smart Back** button returning to `previousTab` (plus `Esc` shortcut), centered `max-w-3xl` thread, calm empty welcome state, pinned safe-area composer, and non-fatwa citation disclaimer ([ADR-0013](../decisions/0013-standalone-ai-scholar-and-layout-polish.md)).
- **Auto-Scroll Root-Cause Fixes**: Enabled manual scroll restoration (`history.scrollRestoration = 'manual'`) and top resets on `activeTab` change (`App.tsx`); replaced `bottomRef.current?.scrollIntoView()` with container-only `threadScrollRef` scrolling (`AIScholarView.tsx`); changed full-height shell to `h-dvh overflow-hidden` (`Navigation.tsx`); replaced `autoFocus` with `focus({ preventScroll: true })` (`MushafBookView.tsx`); added guarded `didMountSectionRef` scroll-to-top resets on sub-tab switches in `HubView.tsx`, `WorshipView.tsx`, and `DailyLearningView.tsx`.
- **Tailored Editorial Widths**: Parameterized `NavigationShell` with per-screen max widths (`Home`/`Admin`: `1280px`, `Quran`/`Hadith`: `1380px`, `Worship`: `1160px`, `Hub`: `1200px`, `Study`/`Hifz`/`Tutor`: `1120px`) and removed duplicate horizontal gutters in `RecitationTutorView.tsx`.
- **Edge-Aware Tooltips & Everyday English + Arabic Copy**: Rewrote `src/components/ui/Tooltip.tsx` with `useLayoutEffect` measurement, `12px` viewport clamping, side flipping, wrapping, and scroll/Escape dismissal; upgraded native `title=` attributes and added clear everyday English + Arabic tooltips across `AppTopBar`, `DesktopSidebar`, `TabletNavRail`, `PillarSubNav`, `QuranReaderToolbar`, `HadithLibrary`, and `HubView`. Aligned `ShortcutsModal.tsx`, `CommandPalette.tsx`, and `SuperAdminView.tsx` labels with standalone AI Scholar.
- **Verification**: `npm test` (12/12 passing), `tsc --noEmit` (0 errors), production build (`compile_applet`) succeeded, zero `any`/unsafe DOM calls/`autoFocus` regressions in `src/` & `tests/`.

## 2026-12-19 — Standalone Quran & Hadith Pillars, Overview-First Grouped Hub & Top-Bar AI Scholar
- **Standalone 5-Pillar Navigation** (`Home`, `Quran`, `Hadith`, `Worship`, `Hub`): Promoted **Quran** (`2`) and **Hadith** (`3`) to dedicated top-level pillars with zero sub-bar chrome above either reader, and moved **Hifz (Quran + Hadith)**, **AI Recitation Tutor**, and **Learn** (`Guides`, `Lessons`, `Topics`, `AI Scholar`) into **Hub** (`5`) ([ADR-0012](../decisions/0012-standalone-quran-hadith-and-hub-overview.md), superseding ADR-0011).
- **Overview-First Grouped Hub** (`src/components/HubView.tsx`): Added unboxed live summary strip (`Hifz Due`, `Reading Streak`, `Khatam Progress`, `Alerts`) and 2×2 grouped cards — **Study** (`Guides`, `Lessons`, `Topics`, `AI Scholar`), **Practice** (`Hifz Q+H`, `Tutor`), **Library** (`Saved`, `Goals`, `Stats`), and **Alerts** (`Reminders`) — plus `← Hub` return controls via `HubStudyBar` and `HubPracticeBar`. Moved the due-Hifz indicator to `Hub` across desktop sidebar, tablet rail, and mobile bottom bar.
- **Top-Bar AI Scholar Quick Shortcut** (`src/components/navigation/AppTopBar.tsx`, `Navigation.tsx`): Added persistent compact `Scholar` shortcut (`md+`: icon + label; `<md`: `44px × 44px` icon button) preserving full-height composer layout.
- **Zero-Loss Routing, Search, PWA & Shortcuts**: Updated `src/utils/navigationRoutes.ts` (`HubGroupId`, `getHubGroupForSubTab`, `resolveLegacyRoute`), `CommandPalette.tsx` (added `Hub Overview` + group-prefixed labels), `ShortcutsModal.tsx` (`1`–`5` pillars + `6` Guides, `7` Scholar, `8` Tutor, `9` Hifz), `SuperAdminView.tsx` banner targets, `WorshipView.tsx` & `AccountSettingsSheet.tsx` copy, and `vite.config.ts` PWA shortcuts (`/?tab=quran`, `/?tab=hadith`, `/?tab=worship`, `/?tab=hub&section=practice`).
- **Verification**: `npm test` (12/12 passing), `tsc --noEmit` (0 errors), production build (`compile_applet`) succeeded, zero `any`/unsafe DOM calls/removed imports in `src/` & `tests/`.

## 2026-12-19 — Five-Pillar Information Architecture, Unified Hub & Legacy Route Adapter
- **5-Pillar Shell** (`Home`, `Read`, `Worship`, `Learn`, `Hub`): Reorganized desktop sidebar, tablet rail, and mobile bottom bar into 5 direct pillars, retiring the hidden mobile `More` drawer while keeping verified `Super Admin` in Account & Settings ([ADR-0011](../decisions/0011-five-pillar-information-architecture.md)).
- **Read & Learn Pillar Sub-Bars** (`src/components/navigation/PillarSubNav.tsx`): Added `ReadPillarBar` (`Quran | Hadith | Hifz | Tutor`, displaying `dueHifzCount` on `Hifz` and preserving **both Quran and Hadith SM-2 cards**) and `LearnPillarBar` (`Guides | Lessons | Topics | AI Scholar`).
- **Worship Consolidation** (`src/components/WorshipView.tsx`): Simplified 6 tabs to 4 crisp tabs — `Prayer` (inline `Times | Qibla`), `Duas & Dhikr` (`Tasbeeh | Adhkar | Duas | 99 Names` with extracted `AsmaUlHusnaPanel.tsx`), `Fasting & Zakat` (`Fasting | Zakat`), and `Calendar` (linking straight to `Hub → Reminders`).
- **Unified Personal Hub** (`src/components/HubView.tsx`): Consolidated `Saved` (Bookmarks, drag-reorder folders, Reflection Notes, cloud pagination), `Goals` (Daily Reading Goal & 30-Juz Khatam), `Stats` (7d/30d Ibadah Insights, 30-day Dhikr fetch, Recitation mistakes, Hifz Q+H links), and `Reminders` (single unified alert control panel incl. `ReminderCategoriesCard`).
- **De-duplication & Zero Feature Loss**: Replaced duplicated reminder toggles in `AccountSettingsSheet.tsx` and `WorshipView.tsx` with clean links to `Hub → Reminders`; converted `HomeDashboard.tsx` Salah buttons into a compact read-only progress summary (`X/5 Fard logged`) with a 1-tap jump to `Worship → Prayer`; slimmed `DailyLearningView.tsx` to `Guides`, `Lessons`, and `Topics` while transparently redirecting legacy sub-sections.
- **Legacy Route Adapter & Unified Offline Search**: Added pure `src/utils/navigationRoutes.ts` (`resolveLegacyRoute`, session jump helpers) keeping every old URL/PWA deep link valid plus compatibility hotkeys `6`–`8`, updated `vite.config.ts` PWA shortcuts, and added pure `src/utils/unifiedSearchIndex.ts` indexing Guides (9), Duas (42), Adhkar (9), Topics (8), Lessons (6), and Hijri Events (21+) in `CommandPalette.tsx`.
- **Verification**: `npm test` (12/12 passing), `tsc --noEmit` (0 errors), production build (`compile_applet`) succeeded, zero `any`/unsafe DOM calls in touched files.

## 2026-12-18 — Bundled Sacred Content JSON, Multi-Madhhab Guides Hub, Verified Events & Granular Reminders
- **Bundled Offline JSON Content Layer** (`src/data/content/`): Extracted sacred core data verbatim (zero altered Arabic text/diacritics) into `worshipBasics.json`, `masnoonDuas.json`, `islamicKnowledge.json`, `islamicEvents.json`, and `practiceGuides.json` ([ADR-0009](../decisions/0009-bundled-json-and-remote-config-content-layer.md)).
- **Verified Islamic Events & Scholarly Notes**: Enriched 21 canonical events with `rulingType`, `dateConfidence`, `scholarlyNote`, and `sources` (including Seerah, Sahaba, Shuhada, and Forbidden Fasting days; zero invented Prophet birth dates). Added `forbidden_fast` calendar filter, expandable scholarly notes, and optional additive Remote Config overlay (`curated_events_overlay_json` merged safely via `mergeEventOverlays()`).
- **Multi-Madhhab Practice & Fiqh Guides Hub** (`src/components/worship/PracticeGuidesHub.tsx`): Replaced the legacy 3-guide block in `DailyLearningView.tsx` with a searchable, audio-enabled hub covering 9 guides with All/Hanafi/Majority notes, ruling badges, and person sub-tabs for *Ghusl al-Mayyit & Kafan* (Adult Male, Adult Female, Child & Stillborn/Miscarried) and *Salat al-Janazah* (Adult Male, Adult Female, Child) ([ADR-0010](../decisions/0010-multi-madhhab-guides-and-verified-events.md)).
- **Forbidden Fasting Warnings & Cross-Links**: Added `getForbiddenFastingNotice()` banner in `FastingAndQadaPanel.tsx` (1 Shawwal, 10–13 Dhul Hijjah) and Quick Worship & Fiqh Guides strip in `WorshipView.tsx` while keeping existing deep links (e.g. `/?tab=worship&section=tasbeeh`) intact.
- **Granular Opt-In Reminders & Bug Fix**: Added `ReminderCategoriesCard.tsx` (`localStorage`-backed so `firestore.rules` stays unchanged) and updated `src/services/messagingService.ts` to use `isEventReminderAllowed()` — fixing a bug where `ev.reminderEnabled === false` was ignored — plus optional White Days, Jumu'ah Surah Al-Kahf, and Daily Adhkar reminders.
- **Verification**: `npm test` (10/10 passing), `tsc --noEmit` (0 errors), production build (`compile_applet`) succeeded, and relative Markdown links checked.
- **Follow-up Note**: Recommend qualified local scholar spot-check of exact Arabic diacritics/wording in newly added *Janazah* duas, *Kafan* details, and *Ikhtilaf* notes before wide public launch, plus real-device notification/sensor testing.

## 2026-12-18 — Provider-Agnostic Knowledge Base & Living Docs Governance
- **Added**: Canonical root [`AGENTS.md`](../../AGENTS.md) with non-negotiable guardrails, progressive-disclosure doc routing, and mandatory Change-to-Doc Update Matrix.
- **Added**: Thin redirect-only assistant pointers at `.github/copilot-instructions.md`, `GEMINI.md`, and `CLAUDE.md` (zero duplicated rules).
- **Added**: Compact provider-agnostic workflow guide (`docs/standards/AGENTIC_WORKFLOW.md`) linked from `AGENTS.md` and `docs/README.md`, covering the 6-step lifecycle, quality-first 1–3 starting doc budget with mandatory cross-layer escalation, code-to-architecture/doc impact matrix, risk-level review triggers (+ Sacred/Islamic overlay), risk-mitigation & owner notification protocol, and copy-paste prompt templates.
- **Added**: Modular knowledge base under `docs/`:
  - Islamic domain & fiqh standards (`docs/domain/ISLAMIC_GUIDELINES_AND_FIQH_STANDARDS.md`) with legal classifications (`Fard`/`Wajib`, `Sunnah Mu'akkadah`, `Sunnah Ghair Mu'akkadah`/`Mustahabb`/`Nafl`, `Mubah`, `Makruh`, `Haram`), sacred text/media integrity, no-fatwa guardrails, and prayer/fasting/Zakat invariants
  - Product catalog (`docs/product/PRODUCT_AND_FEATURES.md`)
  - Architecture suite (`SYSTEM_ARCHITECTURE.md`, `DATA_SYNC_AND_OFFLINE.md`, `SECURITY_AUTH_AND_ENTITLEMENTS.md`, `AI_AND_SERVER_ENDPOINTS.md`, `DESIGN_SYSTEM_AND_UX.md`)
  - Standards suite (`AGENTIC_WORKFLOW.md`, `CODING_GUIDELINES.md`, `TESTING_AND_QUALITY.md`, `PRODUCTION_AND_RELEASE.md`, `ADVANCED_THINKING.md`)
  - 8 accepted ADRs + index + blank template (`docs/decisions/`)
  - 6 reusable vendor-neutral task playbooks (`docs/playbooks/`)
  - Living history logs (`CHANGELOG.md`, `BUGS_AND_LESSONS_LEARNED.md`, `TECH_DEBT_AND_ROADMAP.md`)
- **Scope**: Documentation and governance only — zero application source, UI, or `firestore.rules` changes.

## 2026-12-18 — Complete Code, Architecture & Security Review Fixes
- **Security & Entitlements**:
  - Aligned client entitlement checks (`src/services/subscriptionCatalogService.ts`, `src/services/entitlementService.ts`) with `server/entitlementGuard.ts` so `ai_recitation_voice` and `ai_recitation_personas` strictly require the `voice_coach` Add-On even during trials/previews (see [ADR-0004](../decisions/0004-strict-voice-coach-addon-parity.md)).
  - Hardened `server.ts` and `server/entitlementGuard.ts`: JSON parse error middleware, centralized API error handler, `AbortSignal.timeout(8_000)` on outbound fetches, caught `verifier.verify()` errors, tightened usage-create fallback, and returned `400` on invalid `voiceName` before `403` entitlement rejection.
  - Updated and deployed `firestore.rules` with bounded custom Islamic event validations (`npx eslint firestore.rules` clean with 0 warnings/errors).
- **Architecture, Data & Reliability**:
  - Added strict custom Islamic event/task TypeScript models (`src/types/app.ts`) removing `as unknown as` casts.
  - Extracted pure sanitizer module `src/utils/islamicEventSanitizers.ts` (bounds enforcement, safe numeric day parsing preventing `NaN`).
  - Fixed silent drop of `autoNightMode` and `elderComfort` during `loadAndMergeCloudState` in `src/services/syncRepository.ts`.
  - Wired custom event reminders in `src/services/messagingService.ts`.
  - Updated `src/components/worship/IslamicCalendarEventsSection.tsx` and `src/components/worship/HijriAndJumuahSection.tsx` to index events per cell (avoiding O(n) per-cell scans) and only show completion checkboxes on task-type items.
  - Improved resilience in `src/services/recitationService.ts`, `src/context/RemoteConfigContext.tsx`, `src/components/ErrorBoundary.tsx`, and `src/components/HomeDashboard.tsx`.
- **Verification**: `npm test` (9/9 passing), `npx eslint firestore.rules` (0 warnings/errors), production build and `tsc --noEmit` passing.

## 2026-12-18 — UI & UX Polish (Calendar Actions, Banners, Responsiveness)
- **Worship Calendar**: Moved the **Add Event & Task** button into the calendar view card next to the pagination controls for clearer discoverability.
- **Home Dashboard Banners**: Updated `HomeDashboard.tsx` so both the announcement banner and seasonal reflection banner render simultaneously instead of the announcement banner hiding seasonal reflection.
- **Responsiveness Fix**: Resolved horizontal overflow caused by the Sunnah Quick Surahs strip using `min-w-0` on flex/grid containers and cards, `flex-wrap`, and `xl:grid-cols-6` for smooth desktop/tablet/mobile adaptation.
