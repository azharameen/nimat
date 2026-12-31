import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ModalProvider, useModals } from './ModalContext';
import { NavigationProvider, useNavigation } from './NavigationContext';
import { ToastProvider, useToasts, type ShowToastOptions } from './ToastContext';
import { useAppPreferencesSlice } from './useAppPreferencesSlice';
import { useAppStudyLibrarySlice } from './useAppStudyLibrarySlice';
import { useAppWorshipAndProgressSlice } from './useAppWorshipAndProgressSlice';
import {
  auth,
  consumeAuthRedirectResult,
  deleteCurrentUserAccountData,
  diagnoseFirebaseAuthError,
  isFirestoreDegraded,
  signInWithGoogle,
  signOutUser,
  wakeFirestoreNetwork,
  type DeleteAccountOptions,
  type DeleteAccountResult,
} from '../services/firebase';
import {
  initializeFirebaseTelemetry,
  logAppEvent,
  reportAuthEvent,
  setTelemetryOptOut,
  setTelemetryUser,
} from '../services/firebaseTelemetry';
import {
  reconcileExpiredMasjidRingerSnapshot,
  registerNotificationActionListeners,
  revokePushTokenOnSignOut,
  startLocalReminderScheduler,
  syncActivePushSession,
  syncDesktopTrayCountdownSnapshot,
  syncScheduledLocalNotifications,
} from '../services/messagingService';
import {
  resolveLegacyRoute,
  setPendingHubTab,
  setPendingWorshipTarget,
  type HubSubTab,
} from '../utils/navigationRoutes';
import { loadMasjidVault, setManualMasjidQuietTimer } from '../services/masjidQuietService';
import { clearLocalHealthVault } from '../services/localHealthVault';
import { clearLocalUserAppState } from '../services/localStateStorage';
import { isNativeCapacitor, setGlobalHapticsEnabled } from '../services/nativePlatform';
import { calculateZakat, loadZakatVault } from '../services/zakatCalculator';
import { App as CapacitorApp } from '@capacitor/app';
import {
  getCloudPaginationState,
  getTodayDateKey,
  loadAndMergeCloudState,
  loadDhikrStatsWindowCloud,
  loadLocalState,
  loadMoreBookmarksCloud,
  loadMoreHifzCardsCloud,
  loadMoreNotesCloud,
  pruneDhikrByDate,
  resetSyncRepositoryCache,
  saveLocalState,
  syncProfileToCloud,
  upsertDhikrStatCloud,
  type CloudPaginationState,
} from '../services/syncRepository';
import { isWithinMaghribToFajr } from '../services/prayerService';
import { THEME_MAP, isDarkTheme } from '../data/themes';
import type { ReviewQuality } from '../services/sm2';
import {
  fetchTodayAiUsage,
  fetchUserEntitlement,
  getAdminPreviewAsFree,
  getUtcDateKey,
  isVerifiedSuperAdminUser,
  setAdminPreviewAsFreeStorage,
} from '../services/entitlementService';
import type {
  AiDailyUsageRecord,
  AppTab,
  BookmarkFolder,
  BookmarkItem,
  CityLocation,
  DailyDhikrStat,
  DailySalahRecord,
  FastingCategory,
  LocalAppState,
  PinnedVerse,
  QadaKey,
  QuranBrowseMode,
  RecitationCorrection,
  RecitationPracticeTarget,
  RecitationQuotaStatus,
  SalahPrayerKey,
  ScholarMessage,
  ShareableScripture,
  ThemeMode,
  ToastItem,
  UserEntitlementRecord,
  UserPreferences,
} from '../types/app';

const SCHOLAR_SESSION_KEY = 'noor_al_huda_scholar_thread_v1';

function loadSessionScholarMessages(): ScholarMessage[] {
  try {
    const raw = sessionStorage.getItem(SCHOLAR_SESSION_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ScholarMessage[]).slice(-40) : [];
  } catch {
    return [];
  }
}

export type { ShowToastOptions };

export type WorshipSubTab = 'prayer' | 'qibla' | 'tasbeeh' | 'fasting' | 'zakat' | 'calendar';
export type LearnSubTab =
  | 'lessons'
  | 'topics'
  | 'guides'
  | 'insights'
  | 'names'
  | 'khatam'
  | 'bookmarks';

interface ScholarDeepLink {
  prompt: string;
  context: string;
  label: string;
  nonce: number;
}

export interface AppActionsContextValue {
  setActiveTab: (tab: AppTab) => void;
  syncServerAiUsage: (usage?: Partial<AiDailyUsageRecord> | null) => void;
  setAdminPreviewAsFree: (enabled: boolean) => void;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (
    options?: DeleteAccountOptions & { clearLocalData?: boolean },
  ) => Promise<DeleteAccountResult>;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  recordReadingActivity: (surahNumber: number, ayahNumber: number, versesIncrement?: number) => void;
  recordPagesRead: (pagesIncrement?: number) => void;
  recordReadingMinutes: (minutesIncrement?: number) => void;
  openSurahAtAyah: (surahNumber: number, ayahNumber?: number) => void;
  openQuranJuz: (juzNumber: number) => void;
  openQuranPage: (pageNumber: number) => void;
  openHadithBook: (bookId: string, searchQuery?: string) => void;
  openWorshipSection: (section: WorshipSubTab) => void;
  openLearnSection: (section: LearnSubTab, nameQuery?: string) => void;
  openHubSection: (section: HubSubTab) => void;
  openShareCard: (item: ShareableScripture) => void;
  closeShareCard: () => void;
  openRecitationCoach: (target: RecitationPracticeTarget) => void;
  closeRecitationCoach: () => void;
  setMembershipModalOpen: (open: boolean) => void;
  openMembershipModal: (focusFeatureId?: string | null) => void;
  recordRecitationUsage: () => void;
  recordScholarUsage: () => void;
  recordRecitationVoiceUsage: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  openLocationPicker: (reason?: string | null) => void;
  closeLocationPicker: () => void;
  detectGpsLocation: (options?: { openPickerOnFallback?: boolean }) => void;
  selectCityLocation: (city: CityLocation) => void;
  toggleBookmark: (item: Omit<BookmarkItem, 'createdAt'>) => void;
  togglePinVerse: (verse: Omit<PinnedVerse, 'pinnedAt'>) => void;
  clearPinnedVerses: () => void;
  createBookmarkFolder: (name: string) => BookmarkFolder | null;
  renameBookmarkFolder: (folderId: string, name: string) => void;
  deleteBookmarkFolder: (folderId: string) => void;
  assignBookmarkToFolder: (bookmarkId: string, folderId: string | null) => void;
  reorderBookmarkFolders: (orderedFolderIds: string[]) => void;
  addToHifz: (item: {
    id: string;
    type: 'quran' | 'hadith';
    referenceKey: string;
    title: string;
    arabic: string;
    textTajweed?: string;
    translation: string;
    audioUrl?: string;
    surahNumber?: number;
    ayahNumber?: number;
  }) => void;
  rateHifzCard: (cardId: string, quality: ReviewQuality) => void;
  removeHifzCard: (cardId: string) => void;
  saveReflectionNote: (referenceKey: string, title: string, content: string) => void;
  removeReflectionNote: (noteId: string) => void;
  toggleJuzComplete: (juzNumber: number) => void;
  toggleMasteredName: (nameNumber: number) => void;
  incrementDhikr: (presetId: string, amount?: number) => void;
  resetPresetDhikr: (presetId: string) => void;
  toggleAdhkarComplete: (adhkarId: string) => void;
  toggleSalahPrayer: (prayer: SalahPrayerKey, dateKey?: string) => void;
  adjustSunnahCount: (delta: number, dateKey?: string) => void;
  toggleFastingDay: (dateKey: string, category: FastingCategory, note?: string) => void;
  adjustQadaCount: (key: QadaKey, value: number, mode?: 'delta' | 'set') => void;
  toggleJumuahItem: (itemId: string, weekKey: string) => void;
  logRecitationMistakes: (
    target: RecitationPracticeTarget,
    corrections: RecitationCorrection[],
  ) => void;
  removeRecitationMistake: (id: string) => void;
  useGraceDayForToday: () => void;
  setScholarMessages: React.Dispatch<React.SetStateAction<ScholarMessage[]>>;
  clearScholarMessages: () => void;
  askScholarWithContext: (prompt: string, context: string, label: string) => void;
  clearScholarDeepLink: () => void;
  showToast: (input: string | ShowToastOptions) => void;
  dismissToast: (id: number) => void;
  loadMoreBookmarks: () => Promise<void>;
  loadMoreHifzCards: () => Promise<void>;
  loadMoreNotes: () => Promise<void>;
  ensureDhikr30DayWindow: () => Promise<void>;
}

export interface AppPreferencesContextValue {
  preferences: UserPreferences;
  effectiveTheme: ThemeMode;
  isAutoNightActive: boolean;
  autoNightUntilLabel: string | null;
}

export interface AppContextValue extends AppActionsContextValue {
  activeTab: AppTab;
  state: LocalAppState;
  user: User | null;
  authReady: boolean;
  isSuperAdmin: boolean;
  userEntitlement: UserEntitlementRecord | null;
  todayAiUsage: AiDailyUsageRecord;
  adminPreviewAsFree: boolean;
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';
  syncError: string | null;
  effectiveTheme: ThemeMode;
  isAutoNightActive: boolean;
  autoNightUntilLabel: string | null;
  targetQuranBrowse: { mode: QuranBrowseMode; ayahNumber?: number; nonce: number };
  targetHadithBook: { bookId: string; searchQuery?: string; nonce: number } | null;
  targetWorshipSection: { section: WorshipSubTab; nonce: number } | null;
  targetLearnSection: { section: LearnSubTab; nameQuery?: string; nonce: number } | null;
  targetHubSection: { section: HubSubTab; nonce: number } | null;
  activeShare: ShareableScripture | null;
  activeRecitationTarget: RecitationPracticeTarget | null;
  membershipModalOpen: boolean;
  membershipModalFocusFeatureId: string | null;
  getRecitationQuotaStatus: (freeDailyQuota: number) => RecitationQuotaStatus;
  commandPaletteOpen: boolean;
  shortcutsModalOpen: boolean;
  locationModalOpen: boolean;
  locationPickerReason: string | null;
  locationLocating: boolean;
  locationPermissionState: PermissionState | 'unknown';
  locationStatusNote: string | null;
  isBookmarked: (referenceKey: string) => boolean;
  isVersePinned: (verseKey: string) => boolean;
  todayDhikr: DailyDhikrStat;
  todaySalah: DailySalahRecord;
  scholarMessages: ScholarMessage[];
  scholarDeepLink: ScholarDeepLink | null;
  toasts: ToastItem[];
  cloudPagination: CloudPaginationState;
  loadingMoreBookmarks: boolean;
  loadingMoreHifz: boolean;
  loadingMoreNotes: boolean;
  loadingDhikr30: boolean;
}

const AppActionsContext = createContext<AppActionsContextValue | null>(null);
const AppPreferencesContext = createContext<AppPreferencesContextValue | null>(null);
const AppContext = createContext<AppContextValue | null>(null);

function formatSyncErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (raw.startsWith('{') && raw.includes('"error"')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed.error) return parsed.error;
    } catch {
      // fall through
    }
  }
  return raw || 'Cloud sync paused; saved locally.';
}

const AppProviderInner: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialLocalRef = useRef<LocalAppState | null>(null);
  if (!initialLocalRef.current) {
    initialLocalRef.current = loadLocalState();
  }

  const { activeTab, setActiveTab } = useNavigation();
  const { toasts, showToast, dismissToast } = useToasts();
  const [state, setState] = useState<LocalAppState>(() => initialLocalRef.current!);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userEntitlement, setUserEntitlement] = useState<UserEntitlementRecord | null>(null);
  const [todayAiUsage, setTodayAiUsage] = useState<AiDailyUsageRecord>(() => ({
    dateKey: getUtcDateKey(),
    recitationCount: 0,
    voiceCount: 0,
    scholarCount: 0,
  }));
  const [adminPreviewAsFree, setAdminPreviewAsFreeState] = useState<boolean>(() =>
    getAdminPreviewAsFree(),
  );
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [targetQuranBrowse, setTargetQuranBrowse] = useState<{
    mode: QuranBrowseMode;
    ayahNumber?: number;
    nonce: number;
  }>(() => ({
    mode: { kind: 'surah', surahNumber: initialLocalRef.current!.progress.lastSurahNumber || 1 },
    ayahNumber: initialLocalRef.current!.progress.lastAyahNumber || 1,
    nonce: 0,
  }));
  const [targetHadithBook, setTargetHadithBook] = useState<{
    bookId: string;
    searchQuery?: string;
    nonce: number;
  } | null>(null);
  const [targetWorshipSection, setTargetWorshipSection] = useState<{
    section: WorshipSubTab;
    nonce: number;
  } | null>(null);
  const [targetLearnSection, setTargetLearnSection] = useState<{
    section: LearnSubTab;
    nameQuery?: string;
    nonce: number;
  } | null>(null);
  const [targetHubSection, setTargetHubSection] = useState<{
    section: HubSubTab;
    nonce: number;
  } | null>(null);
  const {
    membershipModalOpen,
    setMembershipModalOpen,
    membershipModalFocusFeatureId,
    setMembershipModalFocusFeatureId,
    commandPaletteOpen,
    setCommandPaletteOpen,
    shortcutsModalOpen,
    setShortcutsModalOpen,
    locationModalOpen,
    setLocationModalOpen,
    activeShare,
    setActiveShare,
    activeRecitationTarget,
    setActiveRecitationTarget,
  } = useModals();
  const [locationPermissionState, setLocationPermissionState] = useState<PermissionState | 'unknown'>(
    'unknown',
  );
  const [scholarDeepLink, setScholarDeepLink] = useState<ScholarDeepLink | null>(null);
  const [scholarMessages, setScholarMessages] = useState<ScholarMessage[]>(loadSessionScholarMessages);
  const [autoNightTick, setAutoNightTick] = useState<number>(() => Date.now());
  const [cloudPagination, setCloudPagination] = useState<CloudPaginationState>({
    bookmarksHasMore: false,
    hifzHasMore: false,
    notesHasMore: false,
    dhikr30Loaded: false,
  });
  const [loadingMoreBookmarks, setLoadingMoreBookmarks] = useState(false);
  const [loadingMoreHifz, setLoadingMoreHifz] = useState(false);
  const [loadingMoreNotes, setLoadingMoreNotes] = useState(false);
  const [loadingDhikr30, setLoadingDhikr30] = useState(false);

  const loadingMoreBookmarksRef = useRef(false);
  const loadingMoreHifzRef = useRef(false);
  const loadingMoreNotesRef = useRef(false);
  const loadingDhikr30Ref = useRef(false);
  const dhikr30LoadedRef = useRef(false);
  dhikr30LoadedRef.current = cloudPagination.dhikr30Loaded;

  const profileSyncTimerRef = useRef<number | null>(null);
  const dhikrSyncTimerRef = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (!state.preferences.autoNightMode) return;
    setAutoNightTick(Date.now());
    const id = window.setInterval(() => setAutoNightTick(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, [state.preferences.autoNightMode]);

  const autoNightWindow = useMemo(() => {
    if (!state.preferences.autoNightMode) {
      return { isNight: false, untilLabel: '' };
    }
    return isWithinMaghribToFajr(state.preferences, new Date(autoNightTick));
  }, [
    autoNightTick,
    state.preferences.autoNightMode,
    state.preferences.location,
    state.preferences.prayerMethod,
    state.preferences.asrMadhab,
    state.preferences.prayerOffsets,
  ]);

  const isAutoNightActive =
    Boolean(state.preferences.autoNightMode) &&
    autoNightWindow.isNight &&
    !isDarkTheme(state.preferences.theme);

  const effectiveTheme: ThemeMode = isAutoNightActive ? 'dark' : state.preferences.theme;
  const autoNightUntilLabel = state.preferences.autoNightMode ? autoNightWindow.untilLabel : null;

  const cancelPendingSyncTimers = useCallback(() => {
    if (profileSyncTimerRef.current !== null) {
      window.clearTimeout(profileSyncTimerRef.current);
      profileSyncTimerRef.current = null;
    }
    if (dhikrSyncTimerRef.current !== null) {
      window.clearTimeout(dhikrSyncTimerRef.current);
      dhikrSyncTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cancelPendingSyncTimers();
    };
  }, [cancelPendingSyncTimers]);

  // Sync effective data-theme, Tailwind .dark polarity, .elder-comfort, and browser theme-color bar
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = effectiveTheme;
    if (isDarkTheme(effectiveTheme)) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.classList.toggle('elder-comfort', Boolean(state.preferences.elderComfort));
    const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.content = THEME_MAP[effectiveTheme]?.metaColor ?? THEME_MAP.mushaf.metaColor;
    }
  }, [effectiveTheme, state.preferences.elderComfort]);

  // Persist local state whenever it changes
  useEffect(() => {
    saveLocalState(state);
  }, [state]);

  // Persist AI Scholar conversation thread across tab switches & reloads in sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem(SCHOLAR_SESSION_KEY, JSON.stringify(scholarMessages.slice(-40)));
    } catch {
      // Ignore storage restrictions
    }
  }, [scholarMessages]);

  // Initialize Firebase Telemetry and sync global haptics preference
  useEffect(() => {
    setTelemetryOptOut(stateRef.current.preferences.telemetryOptOut);
    setGlobalHapticsEnabled(stateRef.current.preferences.hapticsEnabled !== false);
    void initializeFirebaseTelemetry();
  }, []);

  useEffect(() => {
    setGlobalHapticsEnabled(state.preferences.hapticsEnabled !== false);
  }, [state.preferences.hapticsEnabled]);

  // Keep Firebase Telemetry opt-out flag synchronized with synced preferences
  useEffect(() => {
    setTelemetryOptOut(state.preferences.telemetryOptOut);
  }, [state.preferences.telemetryOptOut]);

  // Subscribe to Firebase Auth & run Guest-to-Cloud Merge
  useEffect(() => {
    let active = true;
    void consumeAuthRedirectResult();
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;
      setUser(firebaseUser);
      setAuthReady(true);
      setTelemetryUser(firebaseUser ? { uid: firebaseUser.uid } : null);

      if (!firebaseUser) {
        cancelPendingSyncTimers();
        resetSyncRepositoryCache();
        setCloudPagination({
          bookmarksHasMore: false,
          hifzHasMore: false,
          notesHasMore: false,
          dhikr30Loaded: false,
        });
        setSyncStatus('local');
        setSyncError(null);
        return;
      }

      setSyncStatus('syncing');
      setSyncError(null);
      let isPendingSignIn = false;
      try {
        isPendingSignIn = window.sessionStorage.getItem('noor_pending_signin_toast') === '1';
      } catch {
        isPendingSignIn = false;
      }

      try {
        const merged = await loadAndMergeCloudState(firebaseUser.uid, stateRef.current);
        if (!active) return;
        setState(merged);
        setCloudPagination(getCloudPaginationState(firebaseUser.uid));
        setSyncStatus('synced');
        if (isPendingSignIn) {
          try {
            window.sessionStorage.removeItem('noor_pending_signin_toast');
          } catch {
            // ignore storage restrictions
          }
          const summaryParts: string[] = [];
          if (merged.bookmarks.length > 0) {
            summaryParts.push(
              `${merged.bookmarks.length} bookmark${merged.bookmarks.length === 1 ? '' : 's'}`,
            );
          }
          if (merged.hifzCards.length > 0) {
            summaryParts.push(
              `${merged.hifzCards.length} Hifz card${merged.hifzCards.length === 1 ? '' : 's'}`,
            );
          }
          if (merged.notes.length > 0) {
            summaryParts.push(
              `${merged.notes.length} note${merged.notes.length === 1 ? '' : 's'}`,
            );
          }
          if (merged.progress.currentStreak > 0) {
            summaryParts.push(`${merged.progress.currentStreak}d streak`);
          }
          showToast({
            title: 'Signed in & synced to your account',
            description:
              summaryParts.length > 0
                ? summaryParts.join(' · ')
                : 'Your bookmarks, Hifz deck, notes, and reading streaks stay backed up across devices.',
            variant: 'success',
            durationMs: 5200,
          });
        }
      } catch (err) {
        if (!active) return;
        setSyncStatus('error');
        setSyncError(formatSyncErrorMessage(err));
        if (isPendingSignIn) {
          try {
            window.sessionStorage.removeItem('noor_pending_signin_toast');
          } catch {
            // ignore
          }
          showToast({
            title: 'Signed in with Google',
            description: 'Saved on this device while cloud sync retries.',
            variant: 'warning',
            durationMs: 5000,
          });
        }
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, [cancelPendingSyncTimers, showToast]);

  // Automatically recover cloud sync when connectivity returns after an offline/paused sync state
  useEffect(() => {
    if (typeof window === 'undefined' || !user || syncStatus !== 'error') return;
    let active = true;
    const handleOnline = () => {
      if (!active || !auth.currentUser || isFirestoreDegraded()) return;
      const uid = auth.currentUser.uid;
      setSyncStatus('syncing');
      setSyncError(null);
      void wakeFirestoreNetwork()
        .then(() => loadAndMergeCloudState(uid, stateRef.current))
        .then((merged) => {
          if (!active) return;
          setState(merged);
          setCloudPagination(getCloudPaginationState(uid));
          setSyncStatus('synced');
        })
        .catch((err) => {
          if (!active) return;
          setSyncStatus('error');
          setSyncError(formatSyncErrorMessage(err));
        });
    };
    window.addEventListener('online', handleOnline);
    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
    };
  }, [user, syncStatus]);

  const isSuperAdmin = useMemo(() => isVerifiedSuperAdminUser(user), [user]);

  const setAdminPreviewAsFree = useCallback((enabled: boolean) => {
    setAdminPreviewAsFreeStorage(enabled);
    setAdminPreviewAsFreeState(enabled);
  }, []);

  // Reset admin preview flag if user signs out or isn't Super Admin
  useEffect(() => {
    if (authReady && !isSuperAdmin && adminPreviewAsFree) {
      setAdminPreviewAsFree(false);
    }
  }, [authReady, isSuperAdmin, adminPreviewAsFree, setAdminPreviewAsFree]);

  // Fetch authoritative Firestore entitlement and UTC AI daily usage without persistent watch streams
  const activeUserUid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !activeUserUid) {
      setUserEntitlement(null);
      setTodayAiUsage({
        dateKey: getUtcDateKey(),
        recitationCount: 0,
        voiceCount: 0,
        scholarCount: 0,
      });
      return;
    }

    let active = true;
    const refreshAccountAccess = () => {
      if (!active || isFirestoreDegraded()) return;
      void fetchUserEntitlement(activeUserUid).then((record) => {
        if (active) {
          setUserEntitlement(record);
        }
      });
      void fetchTodayAiUsage(activeUserUid).then((usage) => {
        if (!active) return;
        setTodayAiUsage((prev) => {
          if (prev.dateKey === usage.dateKey) {
            return {
              dateKey: usage.dateKey,
              recitationCount: Math.max(prev.recitationCount, usage.recitationCount),
              voiceCount: Math.max(prev.voiceCount, usage.voiceCount),
              scholarCount: Math.max(prev.scholarCount, usage.scholarCount),
            };
          }
          return usage;
        });
      });
    };

    refreshAccountAccess();

    if (typeof window === 'undefined') {
      return () => {
        active = false;
      };
    }

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        refreshAccountAccess();
      }
    };

    window.addEventListener('focus', refreshAccountAccess);
    window.addEventListener('online', refreshAccountAccess);
    window.addEventListener('noor:remote-config-updated', refreshAccountAccess);
    window.addEventListener('noor:entitlements-updated', refreshAccountAccess);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      active = false;
      window.removeEventListener('focus', refreshAccountAccess);
      window.removeEventListener('online', refreshAccountAccess);
      window.removeEventListener('noor:remote-config-updated', refreshAccountAccess);
      window.removeEventListener('noor:entitlements-updated', refreshAccountAccess);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [authReady, activeUserUid]);

  const syncServerAiUsage = useCallback((usage?: Partial<AiDailyUsageRecord> | null) => {
    if (!usage) return;
    const todayKey = typeof usage.dateKey === 'string' && usage.dateKey ? usage.dateKey : getUtcDateKey();
    setTodayAiUsage((prev) => {
      const sameDay = prev.dateKey === todayKey;
      return {
        dateKey: todayKey,
        recitationCount: Math.max(
          sameDay ? prev.recitationCount : 0,
          Math.max(0, Math.round(Number(usage.recitationCount) || 0)),
        ),
        voiceCount: Math.max(
          sameDay ? prev.voiceCount : 0,
          Math.max(0, Math.round(Number(usage.voiceCount) || 0)),
        ),
        scholarCount: Math.max(
          sameDay ? prev.scholarCount : 0,
          Math.max(0, Math.round(Number(usage.scholarCount) || 0)),
        ),
      };
    });
  }, []);

  const runCloudMutation = useCallback((op: () => Promise<void>) => {
    if (!auth.currentUser) return;
    setSyncStatus('syncing');
    setSyncError(null);
    void op()
      .then(() => {
        if (auth.currentUser) {
          setSyncStatus('synced');
        }
      })
      .catch((err) => {
        if (auth.currentUser) {
          setSyncStatus('error');
          setSyncError(formatSyncErrorMessage(err));
        }
      });
  }, []);

  const scheduleProfileCloudSync = useCallback(
    (nextPrefs: UserPreferences, nextProgress: LocalAppState['progress']) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      if (profileSyncTimerRef.current !== null) {
        window.clearTimeout(profileSyncTimerRef.current);
      }
      setSyncStatus('syncing');
      setSyncError(null);
      profileSyncTimerRef.current = window.setTimeout(() => {
        profileSyncTimerRef.current = null;
        if (auth.currentUser?.uid !== uid) return;
        runCloudMutation(() => syncProfileToCloud(uid, nextPrefs, nextProgress));
      }, 1200);
    },
    [runCloudMutation],
  );

  const scheduleDhikrCloudSync = useCallback(
    (stat: DailyDhikrStat) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      if (dhikrSyncTimerRef.current !== null) {
        window.clearTimeout(dhikrSyncTimerRef.current);
      }
      dhikrSyncTimerRef.current = window.setTimeout(() => {
        dhikrSyncTimerRef.current = null;
        if (auth.currentUser?.uid !== uid) return;
        runCloudMutation(() => upsertDhikrStatCloud(uid, stat));
      }, 1400);
    },
    [runCloudMutation],
  );

  const signIn = useCallback(async () => {
    try {
      try {
        window.sessionStorage.setItem('noor_pending_signin_toast', '1');
      } catch {
        // ignore storage restrictions
      }
      await signInWithGoogle();
      reportAuthEvent('success');
    } catch (err) {
      try {
        window.sessionStorage.removeItem('noor_pending_signin_toast');
      } catch {
        // ignore
      }
      const summary = await diagnoseFirebaseAuthError(err);
      if (summary.cancelled) {
        reportAuthEvent('cancelled', { code: summary.code });
      } else {
        reportAuthEvent('error', {
          code: summary.code,
          message: summary.description || summary.title,
        });
        console.warn('[Firebase Auth Sign-In]:', summary.code);
        showToast({
          title: summary.title,
          description: summary.description,
          variant: 'error',
          durationMs: 8500,
        });
      }
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    cancelPendingSyncTimers();
    const uidBeforeSignOut = auth.currentUser?.uid;
    try {
      await revokePushTokenOnSignOut(uidBeforeSignOut ?? null);
    } catch {
      // Non-fatal cleanup
    }
    resetSyncRepositoryCache();
    setCloudPagination({
      bookmarksHasMore: false,
      hifzHasMore: false,
      notesHasMore: false,
      dhikr30Loaded: false,
    });
    await signOutUser();
    setSyncStatus('local');
    setSyncError(null);
    showToast('Signed out. Your offline local library remains saved on this device.');
  }, [cancelPendingSyncTimers, showToast]);

  const {
    locationPickerReason,
    locationLocating,
    locationStatusNote,
    updatePreferences,
    setTheme,
    toggleTheme,
    openLocationPicker,
    closeLocationPicker,
    selectCityLocation,
    detectGpsLocation,
  } = useAppPreferencesSlice({
    stateRef,
    setState,
    setLocationModalOpen,
    setLocationPermissionState,
    scheduleProfileCloudSync,
    showToast,
  });

  const openSurahAtAyah = useCallback(
    (surahNumber: number, ayahNumber = 1) => {
      const nonce = Date.now();
      setTargetQuranBrowse({ mode: { kind: 'surah', surahNumber }, ayahNumber, nonce });
      setActiveTab('quran');
      logAppEvent('quran_surah_opened', { surah: surahNumber });
    },
    [setActiveTab],
  );

  const openQuranJuz = useCallback(
    (juzNumber: number) => {
      const safeJuz = Math.max(1, Math.min(30, Math.round(juzNumber)));
      setTargetQuranBrowse({ mode: { kind: 'juz', juzNumber: safeJuz }, nonce: Date.now() });
      setActiveTab('quran');
    },
    [setActiveTab],
  );

  const openQuranPage = useCallback(
    (pageNumber: number) => {
      const safePage = Math.max(1, Math.min(604, Math.round(pageNumber)));
      setTargetQuranBrowse({ mode: { kind: 'page', pageNumber: safePage }, nonce: Date.now() });
      setActiveTab('quran');
    },
    [setActiveTab],
  );

  const openHadithBook = useCallback(
    (bookId: string, searchQuery?: string) => {
      setTargetHadithBook({ bookId, searchQuery, nonce: Date.now() });
      setActiveTab('hadith');
    },
    [setActiveTab],
  );

  const openWorshipSection = useCallback(
    (section: WorshipSubTab) => {
      setTargetWorshipSection({ section, nonce: Date.now() });
      setActiveTab('worship');
    },
    [setActiveTab],
  );

  const openLearnSection = useCallback(
    (section: LearnSubTab, nameQuery?: string) => {
      setTargetLearnSection({ section, nameQuery, nonce: Date.now() });
      setActiveTab('learn');
    },
    [setActiveTab],
  );

  const openHubSection = useCallback(
    (section: HubSubTab) => {
      if (section === 'reminders') {
        if (typeof window !== 'undefined') {
          try {
            const url = new URL(window.location.href);
            url.searchParams.set('tab', 'settings');
            url.searchParams.set('section', 'reminders');
            window.history?.pushState(
              { ...window.history.state, tab: 'settings', section: 'reminders' },
              document.title,
              url.toString(),
            );
            window.dispatchEvent(new PopStateEvent('popstate'));
          } catch {
            // Fall through safely in constrained environments
          }
        }
        setActiveTab('settings');
        return;
      }
      setPendingHubTab(section);
      setTargetHubSection({ section, nonce: Date.now() });
      setActiveTab('hub');
    },
    [setActiveTab],
  );

  const openShareCard = useCallback(
    (item: ShareableScripture) => {
      setActiveShare(item);
    },
    [setActiveShare],
  );

  const closeShareCard = useCallback(() => {
    setActiveShare(null);
  }, [setActiveShare]);

  const openRecitationCoach = useCallback(
    (target: RecitationPracticeTarget) => {
      setActiveRecitationTarget(target);
      logAppEvent('recitation_coach_opened', { kind: target.kind, ref: target.referenceKey });
    },
    [setActiveRecitationTarget],
  );

  const closeRecitationCoach = useCallback(() => {
    setActiveRecitationTarget(null);
  }, [setActiveRecitationTarget]);

  const openMembershipModal = useCallback(
    (focusFeatureId: string | null = null) => {
      setMembershipModalFocusFeatureId(focusFeatureId);
      setMembershipModalOpen(true);
    },
    [setMembershipModalFocusFeatureId, setMembershipModalOpen],
  );

  const handleSetMembershipModalOpen = useCallback(
    (open: boolean) => {
      if (!open) {
        setMembershipModalFocusFeatureId(null);
      }
      setMembershipModalOpen(open);
    },
    [setMembershipModalFocusFeatureId, setMembershipModalOpen],
  );

  const getRecitationQuotaStatus = useCallback(
    (freeDailyQuota: number): RecitationQuotaStatus => {
      const todayUtc = getUtcDateKey();
      const usedToday =
        todayAiUsage.dateKey === todayUtc ? todayAiUsage.recitationCount : 0;
      const hasAdminGrant = Boolean(
        userEntitlement &&
          userEntitlement.tier === 'plus' &&
          userEntitlement.status === 'active' &&
          (!userEntitlement.expiresAt || userEntitlement.expiresAt > Date.now()),
      );
      const hasPlus =
        (!adminPreviewAsFree && isSuperAdmin) || (!adminPreviewAsFree && hasAdminGrant);
      const tier = hasPlus ? 'premium' : 'free';
      const safeLimit = Math.max(0, Math.round(freeDailyQuota));
      const isUnlimited = hasPlus || safeLimit >= 999;
      const remaining = isUnlimited ? 999 : Math.max(0, safeLimit - usedToday);
      return {
        usedToday,
        dailyLimit: safeLimit,
        remaining,
        isUnlimited,
        canRecite: Boolean(user) && (isUnlimited || remaining > 0),
        tier,
      };
    },
    [todayAiUsage, userEntitlement, adminPreviewAsFree, isSuperAdmin, user],
  );

  const {
    isBookmarked,
    toggleBookmark,
    isVersePinned,
    togglePinVerse,
    clearPinnedVerses,
    createBookmarkFolder,
    renameBookmarkFolder,
    deleteBookmarkFolder,
    assignBookmarkToFolder,
    reorderBookmarkFolders,
    addToHifz,
    rateHifzCard,
    removeHifzCard,
    saveReflectionNote,
    removeReflectionNote,
  } = useAppStudyLibrarySlice({
    state,
    stateRef,
    setState,
    updatePreferences,
    runCloudMutation,
    showToast,
  });

  const {
    recordReadingActivity,
    recordPagesRead,
    recordReadingMinutes,
    recordRecitationUsage,
    recordScholarUsage,
    recordRecitationVoiceUsage,
    toggleJuzComplete,
    toggleMasteredName,
    incrementDhikr,
    resetPresetDhikr,
    toggleAdhkarComplete,
    toggleSalahPrayer,
    adjustSunnahCount,
    toggleFastingDay,
    adjustQadaCount,
    toggleJumuahItem,
    logRecitationMistakes,
    removeRecitationMistake,
    useGraceDayForToday,
  } = useAppWorshipAndProgressSlice({
    stateRef,
    setState,
    scheduleProfileCloudSync,
    scheduleDhikrCloudSync,
    showToast,
  });

  // Re-attach foreground FCM listener on boot & persist FCM token upon verified sign-in
  useEffect(() => {
    if (!authReady || !state.preferences.notificationsEnabled) return;
    void syncActivePushSession({
      uid: user?.uid ?? null,
      emailVerified: Boolean(user?.emailVerified),
      preferences: stateRef.current.preferences,
      onForegroundPush: (title, body) => {
        showToast({ title, description: body, variant: 'info', durationMs: 6500 });
      },
    });
  }, [
    authReady,
    user?.uid,
    user?.emailVerified,
    state.preferences.notificationsEnabled,
    state.preferences.prayerReminderMinutes,
    state.preferences.hifzReminderEnabled,
    showToast,
  ]);

  // Mount cross-platform alert scheduler, notification action buttons, & Desktop Masjid quiet shortcut
  useEffect(() => {
    const markSalahIfUnlogged = (prayerKey: SalahPrayerKey) => {
      const dateKey = getTodayDateKey();
      const alreadyDone = Boolean(
        stateRef.current.progress.dailySalahLogs?.[dateKey]?.prayers?.[prayerKey],
      );
      if (!alreadyDone) {
        toggleSalahPrayer(prayerKey, dateKey);
      }
      showToast({ title: `${prayerKey.toUpperCase()} marked completed`, variant: 'success' });
    };

    const stopScheduler = startLocalReminderScheduler({
      getState: () => stateRef.current,
      getZakatDueNow: () => calculateZakat(loadZakatVault().assets).zakatDue > 0,
      onReminderToast: (title, description, prayerKey) => {
        showToast({
          title,
          description,
          variant: 'info',
          durationMs: 6500,
          ...(prayerKey
            ? {
                action: {
                  label: 'Mark Prayed',
                  onClick: () => markSalahIfUnlogged(prayerKey),
                },
              }
            : {}),
        });
      },
    });

    let cleanupActions: (() => void) | null = null;
    void registerNotificationActionListeners({
      onMarkSalahPrayed: markSalahIfUnlogged,
      onNavigateTarget: (target) => {
        const resolved = resolveLegacyRoute(target.tab, target.section);
        if (!resolved) {
          openWorshipSection('prayer');
          return;
        }
        if (resolved.worshipTab) {
          setPendingWorshipTarget({
            tab: resolved.worshipTab,
            prayerMode: resolved.prayerMode,
            dhikrMode: resolved.dhikrMode,
            fastingZakatMode: resolved.fastingZakatMode,
          });
          openWorshipSection(resolved.legacyWorshipSection ?? 'prayer');
          return;
        }
        if (resolved.hubTab) {
          setPendingHubTab(resolved.hubTab);
        }
        if (resolved.legacyLearnSection) {
          openLearnSection(resolved.legacyLearnSection);
          return;
        }
        setActiveTab(resolved.tab);
      },
    }).then((fn) => {
      cleanupActions = fn;
    });

    const onDesktopMasjidToggle = () => {
      const currentlyManual = loadMasjidVault().manualQuietUntilMs > Date.now();
      const nextVault = setManualMasjidQuietTimer(currentlyManual ? null : 45);
      const active = nextVault.manualQuietUntilMs > Date.now();
      const nextPrefs = active
        ? { ...stateRef.current.preferences, masjidQuietEnabled: true }
        : stateRef.current.preferences;
      if (active) {
        updatePreferences({ masjidQuietEnabled: true });
      }
      syncDesktopTrayCountdownSnapshot(nextPrefs, active);
      showToast({
        title: active ? 'Masjid Quiet Mode On (45m)' : 'Masjid Quiet Cleared',
        description: active
          ? 'Prayer chime and Vocal Adhan muted from desktop tray.'
          : 'Normal prayer audio alerts resumed.',
        variant: 'info',
      });
    };
    window.addEventListener('nimat-masjid-quiet-toggle', onDesktopMasjidToggle);

    return () => {
      stopScheduler();
      cleanupActions?.();
      window.removeEventListener('nimat-masjid-quiet-toggle', onDesktopMasjidToggle);
    };
  }, [openLearnSection, openWorshipSection, setActiveTab, showToast, toggleSalahPrayer, updatePreferences]);

  // Synchronize 7-day rolling native local notifications whenever alert preferences, Hifz, or Qada change
  useEffect(() => {
    if (!isNativeCapacitor()) return;
    const zakatDueNow = calculateZakat(loadZakatVault().assets).zakatDue > 0;
    const timer = window.setTimeout(() => {
      void syncScheduledLocalNotifications({ state: stateRef.current, zakatDueNow });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [
    state.preferences.notificationsEnabled,
    state.preferences.prayerReminderMinutes,
    state.preferences.prayerSoundMode,
    state.preferences.prayerChimeEnabled,
    state.preferences.fardDndBypassEnabled,
    state.preferences.fardSilentVibrateOnly,
    state.preferences.perPrayerAlerts,
    state.preferences.fardDutiesAlerts,
    state.preferences.reminderCategories,
    state.preferences.masjidQuietEnabled,
    state.preferences.location,
    state.preferences.prayerMethod,
    state.preferences.asrMadhab,
    state.preferences.prayerOffsets,
    state.preferences.hijriOffsetDays,
    state.preferences.hifzReminderEnabled,
    state.preferences.customIslamicEvents,
    state.preferences.disabledEventReminders,
    state.hifzCards.length,
    state.progress.qadaCounts,
  ]);

  // Re-sync native rolling schedule when returning to foreground so 7-day window never goes stale
  useEffect(() => {
    if (!isNativeCapacitor()) return;
    let appStateHandle: { remove: () => Promise<void> } | null = null;
    void CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        const zakatDueNow = calculateZakat(loadZakatVault().assets).zakatDue > 0;
        void reconcileExpiredMasjidRingerSnapshot(stateRef.current.preferences);
        void syncScheduledLocalNotifications({ state: stateRef.current, zakatDueNow });
      }
    }).then((handle) => {
      appStateHandle = handle;
    });
    return () => {
      void appStateHandle?.remove();
    };
  }, []);

  const askScholarWithContext = useCallback(
    (prompt: string, context: string, label: string) => {
      setScholarDeepLink({ prompt, context, label, nonce: Date.now() });
      setActiveTab('scholar');
    },
    [setActiveTab],
  );

  const clearScholarDeepLink = useCallback(() => {
    setScholarDeepLink(null);
  }, []);

  const clearScholarMessages = useCallback(() => {
    setScholarMessages([]);
    try {
      sessionStorage.removeItem(SCHOLAR_SESSION_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const deleteAccount = useCallback(
    async (
      options?: DeleteAccountOptions & { clearLocalData?: boolean },
    ): Promise<DeleteAccountResult> => {
      cancelPendingSyncTimers();
      const uidBeforeDelete = auth.currentUser?.uid;
      const result = await deleteCurrentUserAccountData({ forceReauth: options?.forceReauth });
      if (!result.ok) {
        return result;
      }

      try {
        await revokePushTokenOnSignOut(null);
      } catch {
        // Non-fatal local push cleanup
      }

      resetSyncRepositoryCache(uidBeforeDelete);
      setCloudPagination({
        bookmarksHasMore: false,
        hifzHasMore: false,
        notesHasMore: false,
        dhikr30Loaded: false,
      });
      setSyncStatus('local');
      setSyncError(null);

      if (options?.clearLocalData) {
        const freshState = clearLocalUserAppState();
        clearLocalHealthVault();
        clearScholarMessages();
        stateRef.current = freshState;
        setState(freshState);
      }

      return result;
    },
    [cancelPendingSyncTimers, clearScholarMessages],
  );

  const loadMoreBookmarks = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || loadingMoreBookmarksRef.current) return;
    loadingMoreBookmarksRef.current = true;
    setLoadingMoreBookmarks(true);
    try {
      const { items } = await loadMoreBookmarksCloud(uid);
      if (items.length > 0) {
        const prev = stateRef.current;
        const map = new Map(prev.bookmarks.map((b) => [b.id, b]));
        for (const item of items) {
          if (!map.has(item.id)) map.set(item.id, item);
        }
        const nextState: LocalAppState = {
          ...prev,
          bookmarks: Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt),
          updatedAt: Date.now(),
        };
        stateRef.current = nextState;
        setState(nextState);
      }
      setCloudPagination(getCloudPaginationState(uid));
    } catch (err) {
      showToast({
        title: 'Could not load older bookmarks',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'warning',
      });
    } finally {
      loadingMoreBookmarksRef.current = false;
      setLoadingMoreBookmarks(false);
    }
  }, [showToast]);

  const loadMoreHifzCards = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || loadingMoreHifzRef.current) return;
    loadingMoreHifzRef.current = true;
    setLoadingMoreHifz(true);
    try {
      const { items } = await loadMoreHifzCardsCloud(uid);
      if (items.length > 0) {
        const prev = stateRef.current;
        const map = new Map(prev.hifzCards.map((c) => [c.id, c]));
        for (const item of items) {
          const existing = map.get(item.id);
          if (!existing || item.repetitions >= existing.repetitions) {
            map.set(item.id, existing?.textTajweed ? { ...item, textTajweed: existing.textTajweed } : item);
          }
        }
        const nextState: LocalAppState = {
          ...prev,
          hifzCards: Array.from(map.values()).sort((a, b) => a.nextReviewAt - b.nextReviewAt),
          updatedAt: Date.now(),
        };
        stateRef.current = nextState;
        setState(nextState);
      }
      setCloudPagination(getCloudPaginationState(uid));
    } catch (err) {
      showToast({
        title: 'Could not load more Hifz cards',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'warning',
      });
    } finally {
      loadingMoreHifzRef.current = false;
      setLoadingMoreHifz(false);
    }
  }, [showToast]);

  const loadMoreNotes = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || loadingMoreNotesRef.current) return;
    loadingMoreNotesRef.current = true;
    setLoadingMoreNotes(true);
    try {
      const { items } = await loadMoreNotesCloud(uid);
      if (items.length > 0) {
        const prev = stateRef.current;
        const map = new Map(prev.notes.map((n) => [n.id, n]));
        for (const item of items) {
          if (!map.has(item.id)) map.set(item.id, item);
        }
        const nextState: LocalAppState = {
          ...prev,
          notes: Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt),
          updatedAt: Date.now(),
        };
        stateRef.current = nextState;
        setState(nextState);
      }
      setCloudPagination(getCloudPaginationState(uid));
    } catch (err) {
      showToast({
        title: 'Could not load older notes',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'warning',
      });
    } finally {
      loadingMoreNotesRef.current = false;
      setLoadingMoreNotes(false);
    }
  }, [showToast]);

  const ensureDhikr30DayWindow = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || loadingDhikr30Ref.current || dhikr30LoadedRef.current) return;
    loadingDhikr30Ref.current = true;
    setLoadingDhikr30(true);
    try {
      const fetched = await loadDhikrStatsWindowCloud(uid, 30);
      if (Object.keys(fetched).length > 0) {
        const prev = stateRef.current;
        const mergedDhikr: Record<string, DailyDhikrStat> = { ...prev.dhikrByDate };
        for (const [dk, cloudDay] of Object.entries(fetched)) {
          const localDay = mergedDhikr[dk];
          mergedDhikr[dk] = {
            dateKey: dk,
            totalCount: Math.max(cloudDay.totalCount, localDay?.totalCount ?? 0),
            countsByPreset: {
              ...(localDay?.countsByPreset ?? {}),
              ...cloudDay.countsByPreset,
            },
            completedAdhkarIds: Array.from(
              new Set([...(localDay?.completedAdhkarIds ?? []), ...cloudDay.completedAdhkarIds]),
            ),
          };
        }
        const nextState: LocalAppState = {
          ...prev,
          dhikrByDate: pruneDhikrByDate(mergedDhikr),
          updatedAt: Date.now(),
        };
        stateRef.current = nextState;
        setState(nextState);
      }
      setCloudPagination(getCloudPaginationState(uid));
    } catch {
      // Non-fatal; local dhikr window remains displayed
    } finally {
      loadingDhikr30Ref.current = false;
      setLoadingDhikr30(false);
    }
  }, []);

  const todayKey = getTodayDateKey();
  const todayDhikr = useMemo<DailyDhikrStat>(
    () =>
      state.dhikrByDate[todayKey] ?? {
        dateKey: todayKey,
        totalCount: 0,
        countsByPreset: {},
        completedAdhkarIds: [],
      },
    [state.dhikrByDate, todayKey],
  );

  const todaySalah = useMemo<DailySalahRecord>(
    () =>
      state.progress.dailySalahLogs?.[todayKey] ?? {
        dateKey: todayKey,
        prayers: { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false },
        sunnahCount: 0,
      },
    [state.progress.dailySalahLogs, todayKey],
  );

  const actionsValue = useMemo<AppActionsContextValue>(
    () => ({
      setActiveTab,
      syncServerAiUsage,
      setAdminPreviewAsFree,
      signIn,
      signOut,
      deleteAccount,
      updatePreferences,
      setTheme,
      toggleTheme,
      recordReadingActivity,
      recordPagesRead,
      recordReadingMinutes,
      openSurahAtAyah,
      openQuranJuz,
      openQuranPage,
      openHadithBook,
      openWorshipSection,
      openLearnSection,
      openHubSection,
      openShareCard,
      closeShareCard,
      openRecitationCoach,
      closeRecitationCoach,
      setMembershipModalOpen: handleSetMembershipModalOpen,
      openMembershipModal,
      recordRecitationUsage,
      recordScholarUsage,
      recordRecitationVoiceUsage,
      setCommandPaletteOpen,
      setShortcutsModalOpen,
      openLocationPicker,
      closeLocationPicker,
      detectGpsLocation,
      selectCityLocation,
      toggleBookmark,
      togglePinVerse,
      clearPinnedVerses,
      createBookmarkFolder,
      renameBookmarkFolder,
      deleteBookmarkFolder,
      assignBookmarkToFolder,
      reorderBookmarkFolders,
      addToHifz,
      rateHifzCard,
      removeHifzCard,
      saveReflectionNote,
      removeReflectionNote,
      toggleJuzComplete,
      toggleMasteredName,
      incrementDhikr,
      resetPresetDhikr,
      toggleAdhkarComplete,
      toggleSalahPrayer,
      adjustSunnahCount,
      toggleFastingDay,
      adjustQadaCount,
      toggleJumuahItem,
      logRecitationMistakes,
      removeRecitationMistake,
      useGraceDayForToday,
      setScholarMessages,
      clearScholarMessages,
      askScholarWithContext,
      clearScholarDeepLink,
      showToast,
      dismissToast,
      loadMoreBookmarks,
      loadMoreHifzCards,
      loadMoreNotes,
      ensureDhikr30DayWindow,
    }),
    [
      setActiveTab,
      syncServerAiUsage,
      setAdminPreviewAsFree,
      signIn,
      signOut,
      deleteAccount,
      updatePreferences,
      setTheme,
      toggleTheme,
      recordReadingActivity,
      recordPagesRead,
      recordReadingMinutes,
      openSurahAtAyah,
      openQuranJuz,
      openQuranPage,
      openHadithBook,
      openWorshipSection,
      openLearnSection,
      openHubSection,
      openShareCard,
      closeShareCard,
      openRecitationCoach,
      closeRecitationCoach,
      handleSetMembershipModalOpen,
      openMembershipModal,
      recordRecitationUsage,
      recordScholarUsage,
      recordRecitationVoiceUsage,
      setCommandPaletteOpen,
      setShortcutsModalOpen,
      openLocationPicker,
      closeLocationPicker,
      detectGpsLocation,
      selectCityLocation,
      toggleBookmark,
      togglePinVerse,
      clearPinnedVerses,
      createBookmarkFolder,
      renameBookmarkFolder,
      deleteBookmarkFolder,
      assignBookmarkToFolder,
      reorderBookmarkFolders,
      addToHifz,
      rateHifzCard,
      removeHifzCard,
      saveReflectionNote,
      removeReflectionNote,
      toggleJuzComplete,
      toggleMasteredName,
      incrementDhikr,
      resetPresetDhikr,
      toggleAdhkarComplete,
      toggleSalahPrayer,
      adjustSunnahCount,
      toggleFastingDay,
      adjustQadaCount,
      toggleJumuahItem,
      logRecitationMistakes,
      removeRecitationMistake,
      useGraceDayForToday,
      clearScholarMessages,
      askScholarWithContext,
      clearScholarDeepLink,
      showToast,
      dismissToast,
      loadMoreBookmarks,
      loadMoreHifzCards,
      loadMoreNotes,
      ensureDhikr30DayWindow,
    ],
  );

  const preferencesValue = useMemo<AppPreferencesContextValue>(
    () => ({
      preferences: state.preferences,
      effectiveTheme,
      isAutoNightActive,
      autoNightUntilLabel,
    }),
    [state.preferences, effectiveTheme, isAutoNightActive, autoNightUntilLabel],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      ...actionsValue,
      activeTab,
      state,
      user,
      authReady,
      isSuperAdmin,
      userEntitlement,
      todayAiUsage,
      adminPreviewAsFree,
      syncStatus,
      syncError,
      effectiveTheme,
      isAutoNightActive,
      autoNightUntilLabel,
      targetQuranBrowse,
      targetHadithBook,
      targetWorshipSection,
      targetLearnSection,
      targetHubSection,
      activeShare,
      activeRecitationTarget,
      membershipModalOpen,
      membershipModalFocusFeatureId,
      getRecitationQuotaStatus,
      commandPaletteOpen,
      shortcutsModalOpen,
      locationModalOpen,
      locationPickerReason,
      locationLocating,
      locationPermissionState,
      locationStatusNote,
      isBookmarked,
      isVersePinned,
      todayDhikr,
      todaySalah,
      scholarMessages,
      scholarDeepLink,
      toasts,
      cloudPagination,
      loadingMoreBookmarks,
      loadingMoreHifz,
      loadingMoreNotes,
      loadingDhikr30,
    }),
    [
      actionsValue,
      activeTab,
      state,
      user,
      authReady,
      isSuperAdmin,
      userEntitlement,
      todayAiUsage,
      adminPreviewAsFree,
      syncStatus,
      syncError,
      effectiveTheme,
      isAutoNightActive,
      autoNightUntilLabel,
      targetQuranBrowse,
      targetHadithBook,
      targetWorshipSection,
      targetLearnSection,
      targetHubSection,
      activeShare,
      activeRecitationTarget,
      membershipModalOpen,
      membershipModalFocusFeatureId,
      getRecitationQuotaStatus,
      commandPaletteOpen,
      shortcutsModalOpen,
      locationModalOpen,
      locationPickerReason,
      locationLocating,
      locationPermissionState,
      locationStatusNote,
      isBookmarked,
      isVersePinned,
      todayDhikr,
      todaySalah,
      scholarMessages,
      scholarDeepLink,
      toasts,
      cloudPagination,
      loadingMoreBookmarks,
      loadingMoreHifz,
      loadingMoreNotes,
      loadingDhikr30,
    ],
  );

  return (
    <AppActionsContext.Provider value={actionsValue}>
      <AppPreferencesContext.Provider value={preferencesValue}>
        <AppContext.Provider value={value}>{children}</AppContext.Provider>
      </AppPreferencesContext.Provider>
    </AppActionsContext.Provider>
  );
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ToastProvider>
    <NavigationProvider>
      <ModalProvider>
        <AppProviderInner>{children}</AppProviderInner>
      </ModalProvider>
    </NavigationProvider>
  </ToastProvider>
);

export function useAppActions(): AppActionsContextValue {
  const ctx = useContext(AppActionsContext);
  if (!ctx) throw new Error('useAppActions must be used inside AppProvider');
  return ctx;
}

export function useAppPreferences(): AppPreferencesContextValue {
  const ctx = useContext(AppPreferencesContext);
  if (!ctx) throw new Error('useAppPreferences must be used inside AppProvider');
  return ctx;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export { useModals, useNavigation, useToasts };
