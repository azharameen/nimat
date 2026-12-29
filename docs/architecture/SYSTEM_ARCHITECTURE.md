# System Architecture

## 1. High-Level Runtime Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   Browser / PWA / Capacitor Shell                    │
│                                                                      │
│  React 19 SPA (Vite 8 + Tailwind v4 + Motion)                        │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ Providers: RemoteConfigProvider → AppProvider → ChromeProvider │  │
│  │   → ErrorBoundary → SanctuaryRouter (lazy-loaded views)        │  │
│  └───────────────┬───────────────────────────────┬────────────────┘  │
│                  │                               │                   │
│         Offline-First Local Layer         Cloud & API Calls          │
│         • localStorage (app state)        • Firebase Auth (popup)    │
│         • Cache API / IndexedDB           • Firestore (owner-scoped) │
│           (scripture & audio)             • Remote Config / AppCheck │
│         • Service Worker (Workbox)        • External Quran/Hadith    │
│         • Adhan + Hijri math (local)        APIs (cached SWR)        │
└──────────────────────────────────────────────────┬───────────────────┘
                                                   │ HTTPS / SSE
                                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    Express Full-Stack Server (server.ts)             │
│  • Port 3000 (dev: Vite middleware · prod: dist/ static + SPA)       │
│  • Security headers & rate limiter (server/middleware/security.ts)   │
│  • AI helpers & attempt plans (server/ai/geminiHelpers.ts)           │
│  • Health & admin routes (server/routes/healthAndAdmin.ts)           │
│  • server/entitlementGuard.ts (RS256 JWT + Firestore REST v1)        │
│  • Server-side @google/genai client (GEMINI_API_KEY stays here)      │
└──────────────────────────────────────────────────────────────────────┘
```

## 2. Entry Points & Shell

- **Server Entry**: `server.ts` — Serves `/api/*`, mounts Vite middleware in dev, serves `dist/` with tuned cache headers in production (`no-cache` for `index.html`, `sw.js`, `manifest.webmanifest`, `firebase-messaging-sw.js`; immutable 1-year cache for hashed `assets/`).
- **Client Entry**: `src/main.tsx` → `src/App.tsx` (`SanctuaryRouter`). Enforces `history.scrollRestoration = 'manual'`, resets scroll to top on route changes, tracks `previousTab` for **Smart Back**, renders `AIScholarView` standalone (`h-dvh overflow-hidden`) outside `NavigationShell`, and passes tailored `maxWidthClass` per pillar ([ADR-0013](../decisions/0013-standalone-ai-scholar-and-layout-polish.md)).
- **Build Splitting (`vite.config.ts`)**: Manual vendor chunks split `react-vendor`, `firebase-vendor`, `motion-vendor`, `icons-vendor`, and `adhan-vendor`. Heavy feature tabs (`QuranReader`, `HadithLibrary`, `HifzStudio`, `RecitationTutorView`, `WorshipView`, `DailyLearningView`, `AIScholarView`, `HubView`, `SuperAdminView`) are `React.lazy()` loaded.

## 3. State & Context Layer

| Context | File | Responsibility |
| --- | --- | --- |
| `RemoteConfigProvider` | `src/context/RemoteConfigContext.tsx` | Fetches Remote Config, `system_config/global`, and `system_config/subscriptions`; merges flags with `DEFAULT_SUBSCRIPTION_CATALOG`; persists dismissed banner IDs; memoized provider value |
| `ToastProvider` | `src/context/ToastContext.tsx` | Owns transient toast queue (`showToast`, `dismissToast`), re-exported via `useToasts()` and `useApp()` |
| `NavigationProvider` | `src/context/NavigationContext.tsx` | Owns `activeTab` routing state, re-exported via `useNavigation()` and `useApp()` |
| `ModalProvider` | `src/context/ModalContext.tsx` | Owns global modal flags (membership, command palette, shortcuts, location picker), re-exported via `useModals()` and `useApp()` |
| `AppProvider` | `src/context/AppContext.tsx` | Facade composing `ToastProvider`, `NavigationProvider`, `ModalProvider`, `AppActionsContext` (`useAppActions()` stable action dispatchers), `AppPreferencesContext` (`useAppPreferences()` focused preferences/theme reads), `useAppPreferencesSlice`, `useAppStudyLibrarySlice`, and `useAppWorshipAndProgressSlice`; owns `LocalAppState`, Firebase Auth state, cloud sync orchestration, deep-links, AI usage sync, and `useApp()` backward-compatible hook |
| `ChromeProvider` | `src/context/ChromeContext.tsx` | Shell chrome visibility, focus mode, collapsed sidebar state, floating audio bar & bottom dock presence (subscribes narrowly to `useNavigation()`) |

## 4. Service, Types & Utility Boundaries

- **Domain Type Modules (`src/types/`)**: Split by bounded context into `entitlements.ts`, `navigation.ts`, `platforms.ts`, `quran.ts`, and `worship.ts`, with `src/types/app.ts` preserved as a pure re-export barrel.
- **Pure Domain / Math Modules (zero Firebase imports, directly unit-testable in Node)**:
  - `src/shared/entitlementPolicy.ts` — Shared client/server pure entitlement constants & evaluator (zero IO/Firebase/Node)
  - `src/utils/navigationRoutes.ts` — Standalone Quran/Hadith 5-pillar Legacy Route Adapter, Hub 4-group mappers (`study`, `practice`, `library`, `alerts`), and `sessionStorage` jump helpers (`setPendingWorshipTarget`, `setPendingHubTab`)
  - `src/utils/unifiedSearchIndex.ts` — Offline Command Palette search across Guides, Duas, Adhkar, Topics, Lessons, and Hijri Events
  - `src/utils/commandPaletteSearch.ts` — Pure zero-DOM Command Palette direct-jump parser and result builder (tested in `tests/commandPaletteSearch.test.ts`; rendered via `CommandPaletteRow.tsx`)
  - `src/utils/islamicEventSanitizers.ts` — Custom Islamic event & disabled reminder sanitization and cloud merge
  - `src/utils/syncStateSanitizers.ts` — Pure state, preference, Salah/fasting/Qada, folder, pin, and location sanitizers + `toSafeFirestoreId`
  - `src/services/zakatCalculator.ts` — Gold/silver nisab and net zakatable wealth
  - `src/services/sm2.ts` — SM-2 spaced repetition algorithm
  - `src/services/quranTextParser.ts` — Safe Tajweed, footnote, HTML-stripping, and search highlight parsers
  - `src/services/prayerService.ts` — Adhan schedules, Qibla bearing, safe timezone aliasing, Maghrib–Fajr window
  - `src/services/hijriCalendar.ts` — JDN round-trip, offset clamping (`-2..+2`), month grids, Islamic week key
  - `src/data/themes.ts` — 8 theme specs and cycling helpers
- **Firebase & Network Services**:
  - `src/services/firebase.ts` — Firebase init, offline/degraded-mode tracker, `handleFirestoreError`
  - `src/services/syncRepository.ts` — Local storage load/save + Firestore CRUD & bidirectional merge
  - `src/services/adminConfigService.ts` / `src/services/subscriptionCatalogService.ts` / `src/services/entitlementService.ts`
  - `src/services/firebaseTelemetry.ts` — Analytics, Performance traces, sanitized error logs (respects opt-out)
  - `src/services/messagingService.ts` — FCM web push registration + local reminder scheduler (prayer, Hifz, and Hijri calendar events)
  - `src/services/recitationService.ts` — `postAiJson` wrapper for `/api/ai/recitation` and `/api/ai/recitation-tts`
  - `src/services/quranApi.ts`, `src/services/hadithApi.ts`, `src/services/offlineCache.ts` — External scripture APIs with caching and bundled fallbacks

## 5. External Integrations

- **Scripture APIs (runtime-cached StaleWhileRevalidate via Workbox)**: `api.quran.com`, `api.alquran.cloud`, `cdn.jsdelivr.net`.
- **Fonts**: `fonts.googleapis.com`, `fonts.gstatic.com` (CacheFirst).
- **AI Models**: Strictly via backend `server.ts` using `@google/genai`.
- **Mobile Shell**: Capacitor 9 (`capacitor.config.json`, `scripts/build-capacitor.ts`, `scripts/build-native.ts`, `scripts/build-mobile-firebase.ts`).
