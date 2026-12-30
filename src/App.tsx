import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LazyMotion, MotionConfig, domMax } from 'motion/react';
import { CityPickerModal } from './components/CityPickerModal';
import { CommandPalette } from './components/CommandPalette';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeDashboard } from './components/HomeDashboard';
import { NavigationShell } from './components/Navigation';
import { HubPracticeBar, HubStudyBar } from './components/navigation/PillarSubNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAUpdatePrompt } from './components/PWAUpdatePrompt';
import { UpdatePromptBanner } from './components/UpdatePromptBanner';
import { MembershipPlanSheet } from './components/recitation/MembershipPlanSheet';
import { RecitationCoachSheet } from './components/recitation/RecitationCoachSheet';
import { ShareCardSheet } from './components/ShareCardSheet';
import { ShortcutsModal } from './components/ShortcutsModal';
import { Button, ScrollToTopButton, Shimmer, SurfaceCard, ToastViewport } from './components/ui';
import { TAB_TITLES } from './components/navigation/navConfig';
import { AppProvider, useApp, type LearnSubTab, type WorshipSubTab } from './context/AppContext';
import { ChromeProvider, useChrome } from './context/ChromeContext';
import { RemoteConfigProvider, useRemoteConfig } from './context/RemoteConfigContext';
import { App as CapacitorApp } from '@capacitor/app';
import { getNextTheme, isDarkTheme } from './data/themes';
import { useHotkeys } from './hooks/useReusableLogic';
import { getHijriDate } from './services/hijriCalendar';
import { logScreenView, installGlobalErrorListeners } from './services/firebaseTelemetry';
import {
  syncBrowserTabCountdownTitle,
  syncDesktopTrayCountdownSnapshot,
} from './services/messagingService';
import {
  getRuntimePlatform,
  isNativeCapacitor,
  isTauriDesktop,
  setScreenKeepAwake,
  syncNativeStatusBar,
} from './services/nativePlatform';
import { computeDailyPrayerSchedule, resolveLocationTimeZone } from './services/prayerService';
import { parsePlatformVersionPolicy } from './services/remoteConfigService';
import { pushPrayerScheduleToWatch, subscribeWatchTasbeehUpdates } from './services/watchBridge';
import type { AppTab } from './types/app';
import {
  isAccountDeletionIntentUrl,
  setPendingDeleteAccountIntent,
} from './utils/accountDeletionHelpers';
import {
  buildUrlForAppTab,
  popNavigationHistory,
  pushNavigationHistory,
  resolveLegacyRoute,
  setPendingHubTab,
  setPendingTvPairTarget,
  setPendingWorshipTarget,
  type HubSubTab,
} from './utils/navigationRoutes';
import { parseSalahPrayerKey } from './utils/notificationActionHelpers';

const QuranReader = lazy(() =>
  import('./components/QuranReader').then((m) => ({ default: m.QuranReader })),
);
const HadithLibrary = lazy(() =>
  import('./components/HadithLibrary').then((m) => ({ default: m.HadithLibrary })),
);
const HifzStudio = lazy(() =>
  import('./components/HifzStudio').then((m) => ({ default: m.HifzStudio })),
);
const RecitationTutorView = lazy(() =>
  import('./components/RecitationTutorView').then((m) => ({ default: m.RecitationTutorView })),
);
const WorshipView = lazy(() =>
  import('./components/WorshipView').then((m) => ({ default: m.WorshipView })),
);
const DailyLearningView = lazy(() =>
  import('./components/DailyLearningView').then((m) => ({ default: m.DailyLearningView })),
);
const AIScholarView = lazy(() =>
  import('./components/AIScholarView').then((m) => ({ default: m.AIScholarView })),
);
const HubView = lazy(() =>
  import('./components/HubView').then((m) => ({ default: m.HubView })),
);
const AccountSettingsPage = lazy(() =>
  import('./components/navigation/AccountSettingsPage').then((m) => ({
    default: m.AccountSettingsPage,
  })),
);
const SuperAdminView = lazy(() =>
  import('./components/SuperAdminView').then((m) => ({ default: m.SuperAdminView })),
);

const ViewLoadingFallback: React.FC = () => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-4" aria-busy="true">
    <Shimmer rounded="control" className="h-7 w-44" />
    <Shimmer rounded="inset" className="h-4 w-72 max-w-full" />
    <Shimmer rounded="card" className="h-44 w-full border border-hairline" />
    <Shimmer rounded="card" className="h-32 w-full border border-hairline" />
  </div>
);

const SanctuaryRouter: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    state,
    toasts,
    dismissToast,
    showToast,
    toggleTheme,
    setCommandPaletteOpen,
    shortcutsModalOpen,
    setShortcutsModalOpen,
    targetWorshipSection,
    targetLearnSection,
    targetHubSection,
    incrementDhikr,
    todaySalah,
    toggleSalahPrayer,
  } = useApp();
  const {
    chromeHidden,
    focusMode,
    setFocusMode,
    toggleSidebarCollapsed,
    hasFloatingReaderBar,
    hasBottomDock,
  } = useChrome();
  const { config } = useRemoteConfig();
  const [bypassMaintenance, setBypassMaintenance] = useState(false);
  const [worshipSubSection, setWorshipSubSection] = useState<WorshipSubTab>('prayer');
  const [learnSubSection, setLearnSubSection] = useState<LearnSubTab>('guides');
  const [hubSubSection, setHubSubSection] = useState<HubSubTab>('overview');
  const [hubResetSignal, setHubResetSignal] = useState(0);
  const [backTargetTab, setBackTargetTab] = useState<AppTab>('home');
  const navHistoryRef = useRef<AppTab[]>(['home']);
  const skipNextHistoryPushRef = useRef(false);
  const isPopstateNavRef = useRef(false);
  const didInitRouteRef = useRef(false);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const todaySalahRef = useRef(todaySalah);
  todaySalahRef.current = todaySalah;

  // Prevent browser auto-restoring stale scroll offsets across views
  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  const handleSmartBack = useCallback(() => {
    const { targetTab, nextHistory } = popNavigationHistory(
      navHistoryRef.current,
      activeTabRef.current,
    );
    navHistoryRef.current = nextHistory;
    skipNextHistoryPushRef.current = true;
    setActiveTab(targetTab);
  }, [setActiveTab]);

  const dueHifzCount = useMemo(() => {
    const now = Date.now();
    return state.hifzCards.filter((c) => c.nextReviewAt <= now).length;
  }, [state.hifzCards]);

  // Handle PWA shortcuts, legacy deep links, & push-notification URLs via the pure route adapter
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const pairCode = params.get('pairCode');
    if (pairCode && pairCode.trim()) {
      setPendingTvPairTarget({
        code: pairCode,
        sessionId: params.get('sessionId') ?? undefined,
        env: params.get('env') ?? undefined,
      });
    }
    const markPrayer = parseSalahPrayerKey(params.get('markPrayed'));
    if (markPrayer) {
      if (!todaySalahRef.current.prayers[markPrayer]) {
        toggleSalahPrayer(markPrayer);
      }
      showToast({ title: `${markPrayer.toUpperCase()} marked completed`, variant: 'success' });
    }
    const wantsAccountDeletion = isAccountDeletionIntentUrl(window.location.search);
    if (wantsAccountDeletion) {
      setPendingDeleteAccountIntent();
    }
    const resolved = resolveLegacyRoute(params.get('tab'), params.get('section'));
    const nextResolvedTab = resolved?.tab ?? (wantsAccountDeletion ? 'settings' : null);
    if (resolved) {
      if (resolved.worshipTab) {
        setPendingWorshipTarget({
          tab: resolved.worshipTab,
          prayerMode: resolved.prayerMode,
          dhikrMode: resolved.dhikrMode,
          fastingZakatMode: resolved.fastingZakatMode,
        });
      }
      if (resolved.legacyWorshipSection) {
        setWorshipSubSection(resolved.legacyWorshipSection);
      }
      if (resolved.legacyLearnSection) {
        setLearnSubSection(resolved.legacyLearnSection);
      }
      if (resolved.hubTab) {
        setHubSubSection(resolved.hubTab);
        setPendingHubTab(resolved.hubTab);
      }
    }
    if (nextResolvedTab) {
      navHistoryRef.current = nextResolvedTab === 'home' ? ['home'] : ['home', nextResolvedTab];
      setBackTargetTab('home');
      skipNextHistoryPushRef.current = true;
      setActiveTab(nextResolvedTab);
    }

    if ((nextResolvedTab || markPrayer || pairCode || wantsAccountDeletion) && window.history?.replaceState) {
      const rawSection = params.get('section');
      const activeSection =
        resolved?.hubTab && resolved.hubTab !== 'overview'
          ? resolved.hubTab
          : nextResolvedTab === 'settings' && rawSection && rawSection !== 'overview'
            ? rawSection
            : undefined;
      const targetTabForUrl = nextResolvedTab ?? activeTabRef.current;
      const cleanUrl = buildUrlForAppTab(
        window.location.pathname,
        window.location.search,
        window.location.hash,
        targetTabForUrl,
        activeSection,
      );
      window.history.replaceState(
        { tab: targetTabForUrl, section: activeSection },
        document.title,
        cleanUrl,
      );
    }

    didInitRouteRef.current = true;
  }, [setActiveTab, showToast, toggleSalahPrayer]);

  // Synchronize active tab to browser History & handle browser Back/Forward (popstate)
  useEffect(() => {
    if (typeof window === 'undefined' || !didInitRouteRef.current) return;

    if (!skipNextHistoryPushRef.current) {
      navHistoryRef.current = pushNavigationHistory(navHistoryRef.current, activeTab);
    }
    skipNextHistoryPushRef.current = false;

    const { targetTab } = popNavigationHistory(navHistoryRef.current, activeTab);
    setBackTargetTab(targetTab);

    const canSyncBrowserUrl =
      (window.location.protocol === 'http:' || window.location.protocol === 'https:') &&
      !isNativeCapacitor() &&
      Boolean(window.history?.pushState);

    if (!isPopstateNavRef.current && canSyncBrowserUrl) {
      const currentSettingsSection =
        activeTab === 'settings'
          ? new URLSearchParams(window.location.search).get('section') || undefined
          : undefined;
      const activeSection =
        activeTab === 'hub' && hubSubSection !== 'overview'
          ? hubSubSection
          : currentSettingsSection;
      const nextUrl = buildUrlForAppTab(
        window.location.pathname,
        window.location.search,
        window.location.hash,
        activeTab,
        activeSection,
      );
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextUrl !== currentUrl) {
        window.history.pushState(
          { tab: activeTab, section: activeSection },
          document.title,
          nextUrl,
        );
      }
    }
    isPopstateNavRef.current = false;
  }, [activeTab, hubSubSection]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const resolved = resolveLegacyRoute(params.get('tab'), params.get('section'));
      const nextTab: AppTab = resolved ? resolved.tab : 'home';

      if (resolved) {
        if (resolved.worshipTab) {
          setPendingWorshipTarget({
            tab: resolved.worshipTab,
            prayerMode: resolved.prayerMode,
            dhikrMode: resolved.dhikrMode,
            fastingZakatMode: resolved.fastingZakatMode,
          });
        }
        if (resolved.legacyWorshipSection) setWorshipSubSection(resolved.legacyWorshipSection);
        if (resolved.legacyLearnSection) setLearnSubSection(resolved.legacyLearnSection);
        if (resolved.hubTab) {
          setHubSubSection(resolved.hubTab);
          setPendingHubTab(resolved.hubTab);
          setHubResetSignal((n) => n + 1);
        }
      }

      const history = navHistoryRef.current;
      if (history.length > 1 && history[history.length - 2] === nextTab) {
        navHistoryRef.current = history.slice(0, -1);
      } else {
        navHistoryRef.current = pushNavigationHistory(history, nextTab);
      }

      skipNextHistoryPushRef.current = true;
      isPopstateNavRef.current = true;
      setActiveTab(nextTab);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [setActiveTab]);

  // Handle native Capacitor StatusBar theme sync, Keep-Awake during Quran/Hifz/Recitation, deep links, & back button
  useEffect(() => {
    void syncNativeStatusBar(isDarkTheme(state.preferences.theme));
  }, [state.preferences.theme]);

  useEffect(() => {
    const shouldKeepAwake =
      activeTab === 'quran' ||
      activeTab === 'read' ||
      activeTab === 'hifz' ||
      activeTab === 'recitation';
    void setScreenKeepAwake(shouldKeepAwake);
    return () => {
      if (shouldKeepAwake) {
        void setScreenKeepAwake(false);
      }
    };
  }, [activeTab]);

  useEffect(() => {
    if (!isNativeCapacitor()) return;
    let urlHandle: { remove: () => Promise<void> } | null = null;
    let backHandle: { remove: () => Promise<void> } | null = null;

    void CapacitorApp.addListener('appUrlOpen', (event) => {
      try {
        const parsed = new URL(event.url);
        const pairCode = parsed.searchParams.get('pairCode') || parsed.searchParams.get('code');
        const isPairTvPath =
          parsed.hostname === 'pair-tv' || parsed.pathname.includes('pair-tv');
        if (isPairTvPath && pairCode) {
          setPendingTvPairTarget({
            code: pairCode,
            sessionId: parsed.searchParams.get('sessionId') ?? undefined,
            env: parsed.searchParams.get('env') ?? undefined,
          });
          setPendingHubTab('devices');
          setActiveTab('hub');
          return;
        }
        const markPrayer = parseSalahPrayerKey(parsed.searchParams.get('markPrayed'));
        if (markPrayer) {
          if (!todaySalahRef.current.prayers[markPrayer]) {
            toggleSalahPrayer(markPrayer);
          }
          showToast({ title: `${markPrayer.toUpperCase()} marked completed`, variant: 'success' });
        }
        if (
          isAccountDeletionIntentUrl(parsed.search) ||
          parsed.hostname === 'delete-account' ||
          parsed.pathname.includes('delete-account')
        ) {
          setPendingDeleteAccountIntent();
          setActiveTab('settings');
          return;
        }
        const resolved = resolveLegacyRoute(
          parsed.searchParams.get('tab'),
          parsed.searchParams.get('section'),
        );
        if (!resolved) return;
        if (resolved.worshipTab) {
          setPendingWorshipTarget({
            tab: resolved.worshipTab,
            prayerMode: resolved.prayerMode,
            dhikrMode: resolved.dhikrMode,
            fastingZakatMode: resolved.fastingZakatMode,
          });
        }
        if (resolved.legacyWorshipSection) setWorshipSubSection(resolved.legacyWorshipSection);
        if (resolved.legacyLearnSection) setLearnSubSection(resolved.legacyLearnSection);
        if (resolved.hubTab) setPendingHubTab(resolved.hubTab);
        setActiveTab(resolved.tab);
      } catch {
        // Ignore malformed deep link URLs
      }
    }).then((handle) => {
      urlHandle = handle;
    });

    void CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      if (activeTabRef.current === 'scholar' || activeTabRef.current === 'settings') {
        handleSmartBack();
      } else if (activeTabRef.current !== 'home') {
        setActiveTab('home');
      } else if (canGoBack) {
        window.history.back();
      } else {
        void CapacitorApp.exitApp();
      }
    }).then((handle) => {
      backHandle = handle;
    });

    return () => {
      void urlHandle?.remove();
      void backHandle?.remove();
    };
  }, [handleSmartBack, setActiveTab]);

  useEffect(() => {
    return installGlobalErrorListeners(() => activeTabRef.current);
  }, []);

  // Native Watch Bridge: push active prayer schedule & receive Tasbeeh deltas on Capacitor
  useEffect(() => {
    if (!isNativeCapacitor()) return;
    let cancelled = false;
    let unsubscribe: () => void = () => undefined;

    const now = new Date();
    const tz = resolveLocationTimeZone(state.preferences.location);
    const schedule = computeDailyPrayerSchedule(state.preferences, now);
    const hijri = getHijriDate(now, tz, state.preferences.hijriOffsetDays);
    const sunriseItem = schedule.items.find((p) => p.key === 'sunrise');
    const obligatoryItems = schedule.items.filter(
      (p): p is typeof p & { key: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' } =>
        p.key !== 'sunrise',
    );
    const nextItem =
      obligatoryItems.find((p) => p.time.getTime() > now.getTime()) ?? obligatoryItems[0];

    void pushPrayerScheduleToWatch({
      schemaVersion: 2,
      dateKey: hijri.dateKey,
      cityName: state.preferences.location.name,
      hijriDate: hijri.formatted,
      calculationMethod: state.preferences.prayerMethod,
      asrMadhab: state.preferences.asrMadhab,
      sunrise: sunriseItem?.formattedTime ?? '',
      prayers: obligatoryItems.map((p) => ({
        id: p.key,
        name: p.label,
        arabicName: p.arabicLabel,
        time: p.formattedTime,
        isNext: p.key === nextItem?.key,
      })),
      nextPrayerName: nextItem?.label ?? 'Fajr',
      nextPrayerTime: nextItem?.formattedTime ?? '',
      qiblaBearing: schedule.qiblaDegrees,
      latitude: state.preferences.location.latitude,
      longitude: state.preferences.location.longitude,
      updatedAtMs: Date.now(),
    });

    void subscribeWatchTasbeehUpdates((payload) => {
      if (!cancelled && payload.delta > 0) {
        incrementDhikr(payload.phraseId, payload.delta);
      }
    }).then((unsub) => {
      if (cancelled) {
        unsub();
      } else {
        unsubscribe = unsub;
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [incrementDhikr, state.preferences]);

  // Keep Desktop Tauri tray tooltip and Web/PWA tab countdown synced when preferences change
  // (periodic 60s countdown updates run in startLocalReminderScheduler with Masjid Quiet awareness)
  useEffect(() => {
    if (isTauriDesktop()) {
      syncDesktopTrayCountdownSnapshot(state.preferences);
    } else if (!isNativeCapacitor()) {
      syncBrowserTabCountdownTitle(state.preferences);
    }
  }, [state.preferences]);

  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [activeTab]);

  useEffect(() => {
    logScreenView(activeTab);
  }, [activeTab]);

  useEffect(() => {
    if (targetWorshipSection) {
      setWorshipSubSection(targetWorshipSection.section);
    }
  }, [targetWorshipSection]);

  useEffect(() => {
    if (!targetLearnSection) return;
    if (targetLearnSection.section === 'names') {
      setPendingWorshipTarget({
        tab: 'dhikr',
        dhikrMode: 'names',
        query: targetLearnSection.nameQuery ?? '',
      });
      setWorshipSubSection('tasbeeh');
      setActiveTab('worship');
      return;
    }
    if (targetLearnSection.section === 'khatam') {
      setPendingHubTab('goals');
      setActiveTab('hub');
      return;
    }
    if (targetLearnSection.section === 'insights') {
      setPendingHubTab('stats');
      setActiveTab('hub');
      return;
    }
    if (targetLearnSection.section === 'bookmarks') {
      setPendingHubTab('saved');
      setActiveTab('hub');
      return;
    }
    setLearnSubSection(targetLearnSection.section);
  }, [targetLearnSection, setActiveTab]);

  useEffect(() => {
    if (targetHubSection) {
      setHubSubSection(targetHubSection.section);
      setPendingHubTab(targetHubSection.section);
      setHubResetSignal((n) => n + 1);
    }
  }, [targetHubSection]);

  const hotkeys = useMemo(
    () => [
      // 5 primary pillar shortcuts
      { key: '1', handler: () => setActiveTab('home') },
      { key: '2', handler: () => setActiveTab('quran') },
      { key: '3', handler: () => setActiveTab('hadith') },
      { key: '4', handler: () => setActiveTab('worship') },
      {
        key: '5',
        handler: () => {
          setPendingHubTab('overview');
          setHubResetSignal((n) => n + 1);
          setActiveTab('hub');
        },
      },
      // Direct Hub tool shortcuts
      {
        key: '6',
        handler: () => {
          setLearnSubSection('guides');
          setActiveTab('learn');
        },
      },
      { key: '7', handler: () => setActiveTab('scholar') },
      { key: '8', handler: () => setActiveTab('recitation') },
      { key: '9', handler: () => setActiveTab('hifz') },
      {
        key: '?',
        handler: () => {
          setCommandPaletteOpen(false);
          setShortcutsModalOpen(!shortcutsModalOpen);
        },
      },
      {
        key: '[',
        handler: () => toggleSidebarCollapsed(),
      },
      {
        key: '/',
        handler: () => {
          const searchEl = document.querySelector<HTMLInputElement>(
            '[data-primary-search="true"]',
          );
          if (searchEl && searchEl.offsetParent !== null) {
            searchEl.focus();
            searchEl.select();
          } else {
            setShortcutsModalOpen(false);
            setCommandPaletteOpen(true);
          }
        },
      },
      {
        key: 'f',
        handler: () => {
          if (activeTab === 'quran') {
            setFocusMode(!focusMode);
          }
        },
      },
      {
        key: 't',
        handler: () => {
          const nextDef = getNextTheme(state.preferences.theme);
          toggleTheme();
          showToast({ title: `Theme: ${nextDef.label}`, variant: 'info', durationMs: 2400 });
        },
      },
    ],
    [
      activeTab,
      focusMode,
      setActiveTab,
      setCommandPaletteOpen,
      setFocusMode,
      setShortcutsModalOpen,
      shortcutsModalOpen,
      showToast,
      state.preferences.theme,
      toggleSidebarCollapsed,
      toggleTheme,
    ],
  );

  useHotkeys(hotkeys);

  const handleOpenWorship = (section: WorshipSubTab) => {
    const resolved = resolveLegacyRoute('worship', section);
    if (resolved?.worshipTab) {
      setPendingWorshipTarget({
        tab: resolved.worshipTab,
        prayerMode: resolved.prayerMode,
        dhikrMode: resolved.dhikrMode,
        fastingZakatMode: resolved.fastingZakatMode,
      });
    }
    setWorshipSubSection(section);
    setActiveTab('worship');
  };

  const handleOpenLearn = (section: LearnSubTab) => {
    if (section === 'names') {
      setPendingWorshipTarget({ tab: 'dhikr', dhikrMode: 'names' });
      setWorshipSubSection('tasbeeh');
      setActiveTab('worship');
      return;
    }
    if (section === 'khatam') {
      setPendingHubTab('goals');
      setActiveTab('hub');
      return;
    }
    if (section === 'insights') {
      setPendingHubTab('stats');
      setActiveTab('hub');
      return;
    }
    if (section === 'bookmarks') {
      setPendingHubTab('saved');
      setActiveTab('hub');
      return;
    }
    setLearnSubSection(section);
    setActiveTab('learn');
  };

  const bottomChromeClass =
    hasFloatingReaderBar && hasBottomDock
      ? chromeHidden
        ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+144px)] md:bottom-[136px]'
        : 'bottom-[calc(var(--mobile-nav-h)+env(safe-area-inset-bottom,0px)+144px)] md:bottom-[136px]'
      : hasFloatingReaderBar
        ? chromeHidden
          ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+68px)] md:bottom-[74px]'
          : 'bottom-[calc(var(--mobile-nav-h)+env(safe-area-inset-bottom,0px)+68px)] md:bottom-[74px]'
        : hasBottomDock
          ? chromeHidden
            ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+82px)] md:bottom-[90px]'
            : 'bottom-[calc(var(--mobile-nav-h)+env(safe-area-inset-bottom,0px)+78px)] md:bottom-[90px]'
          : chromeHidden
            ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+16px)] md:bottom-6'
            : 'bottom-[calc(var(--mobile-nav-h)+env(safe-area-inset-bottom,0px)+16px)] md:bottom-6';

  const isFullHeightView = activeTab === 'scholar';

  if (config.maintenanceMode && !bypassMaintenance) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-canvas p-6">
        <SurfaceCard padding="lg" className="max-w-md w-full text-center">
          <p className="text-xs font-medium text-accent">Scheduled Maintenance</p>
          <h1 className="mt-2 type-heading font-semibold text-ink">
            Nimat - Live with Islam
          </h1>
          <p className="mt-1 text-xs font-medium text-ink-muted">
            Learn · Worship · Inspire
          </p>
          <p className="mt-3 text-sm text-ink-muted leading-relaxed">
            {config.maintenanceMessage}
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Button
              variant="primary"
              fullWidth
              onClick={() => {
                setBypassMaintenance(true);
                setActiveTab('quran');
              }}
            >
              Continue Reading Offline
            </Button>
            <Button variant="secondary" fullWidth onClick={() => window.location.reload()}>
              Check Availability
            </Button>
          </div>
        </SurfaceCard>
      </div>
    );
  }

  const showHubPracticeBar = activeTab === 'hifz' || activeTab === 'recitation';
  const showHubStudyBar = activeTab === 'learn';
  const handleBackToHub = () => {
    setPendingHubTab('overview');
    setHubResetSignal((n) => n + 1);
    setActiveTab('hub');
  };

  const pageMaxWidthClass = (() => {
    switch (activeTab) {
      case 'home':
      case 'admin':
        return 'max-w-[1280px]';
      case 'quran':
      case 'read':
      case 'hadith':
        return 'max-w-[1380px]';
      case 'worship':
        return 'max-w-[1160px]';
      case 'hub':
        return 'max-w-[1200px]';
      case 'learn':
      case 'hifz':
      case 'recitation':
      case 'settings':
        return 'max-w-[1120px]';
      default:
        return 'max-w-[1280px]';
    }
  })();

  const platformUpdatePolicy = useMemo(
    () => parsePlatformVersionPolicy(config.platformVersionPolicyJson, getRuntimePlatform()),
    [config.platformVersionPolicyJson],
  );

  const globalOverlays = (
    <>
      <CommandPalette />
      <ShortcutsModal />
      <ShareCardSheet />
      <RecitationCoachSheet />
      <MembershipPlanSheet />
      <CityPickerModal />
      <OfflineIndicator />
      <UpdatePromptBanner policy={platformUpdatePolicy} />
      <PWAUpdatePrompt />
      <ToastViewport
        toasts={toasts}
        onDismiss={dismissToast}
        bottomClass={
          isFullHeightView ? 'bottom-[calc(env(safe-area-inset-bottom)+88px)] md:bottom-[92px]' : bottomChromeClass
        }
      />
    </>
  );

  return (
    <NavigationShell
      fullHeight={isFullHeightView}
      hideMobileNav={isFullHeightView}
      maxWidthClass={pageMaxWidthClass}
    >
      <div
        key={activeTab}
        className={isFullHeightView ? 'flex-1 min-h-0 flex flex-col overflow-hidden' : undefined}
      >
        {showHubPracticeBar && (
          <HubPracticeBar
            active={activeTab === 'recitation' ? 'tutor' : 'hifz'}
            dueHifzCount={dueHifzCount}
            onBackToHub={handleBackToHub}
            onSelect={(sub) => setActiveTab(sub === 'tutor' ? 'recitation' : 'hifz')}
          />
        )}
        {showHubStudyBar && (
          <HubStudyBar
            active={
              learnSubSection === 'lessons' || learnSubSection === 'topics'
                ? learnSubSection
                : 'guides'
            }
            onBackToHub={handleBackToHub}
            onSelect={(sub) => {
              if (sub === 'scholar') {
                setActiveTab('scholar');
              } else {
                setLearnSubSection(sub);
                setActiveTab('learn');
              }
            }}
          />
        )}
        <Suspense fallback={<ViewLoadingFallback />}>
          {activeTab === 'home' && (
            <HomeDashboard
              onOpenWorshipSection={handleOpenWorship}
              onOpenLearnSection={handleOpenLearn}
            />
          )}
          {(activeTab === 'quran' || activeTab === 'read') && <QuranReader />}
          {activeTab === 'hadith' && <HadithLibrary />}
          {activeTab === 'hifz' && <HifzStudio />}
          {activeTab === 'recitation' && <RecitationTutorView />}
          {activeTab === 'worship' && <WorshipView initialSection={worshipSubSection} />}
          {activeTab === 'learn' && <DailyLearningView initialSection={learnSubSection} />}
          {activeTab === 'scholar' && (
            <AIScholarView
              backLabel={TAB_TITLES[backTargetTab]}
              onBack={handleSmartBack}
            />
          )}
          {activeTab === 'hub' && (
            <HubView
              initialSection={hubSubSection}
              resetSignal={hubResetSignal}
              onSectionChange={(newSection) => {
                setHubSubSection(newSection);
              }}
            />
          )}
          {activeTab === 'settings' && (
            <AccountSettingsPage
              backLabel={TAB_TITLES[backTargetTab]}
              onBack={handleSmartBack}
            />
          )}
          {activeTab === 'admin' && <SuperAdminView />}
        </Suspense>
      </div>

      {globalOverlays}
      {!isFullHeightView && <ScrollToTopButton bottomOffsetClass={bottomChromeClass} />}
    </NavigationShell>
  );
};

export default function App() {
  return (
    <LazyMotion features={domMax}>
      <MotionConfig reducedMotion="user">
        <ErrorBoundary>
          <RemoteConfigProvider>
            <AppProvider>
              <ChromeProvider>
                <SanctuaryRouter />
              </ChromeProvider>
            </AppProvider>
          </RemoteConfigProvider>
        </ErrorBoundary>
      </MotionConfig>
    </LazyMotion>
  );
}
