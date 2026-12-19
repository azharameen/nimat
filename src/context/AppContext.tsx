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
import {
  auth,
  consumeAuthRedirectResult,
  diagnoseFirebaseAuthError,
  isFirestoreDegraded,
  signInWithGoogle,
  signOutUser,
  wakeFirestoreNetwork,
} from '../services/firebase';
import {
  initializeFirebaseTelemetry,
  logAppEvent,
  setTelemetryOptOut,
} from '../services/firebaseTelemetry';
import {
  disableNotificationsAndPush,
  startLocalReminderScheduler,
  syncPushPreferencesIfActive,
} from '../services/messagingService';
import {
  deleteBookmarkCloud,
  deleteHifzCardCloud,
  deleteNoteCloud,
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
  toSafeFirestoreId,
  upsertBookmarkCloud,
  upsertDhikrStatCloud,
  upsertHifzCardCloud,
  upsertNoteCloud,
  type CloudPaginationState,
} from '../services/syncRepository';
import {
  formatTimeZoneShort,
  getBrowserTimeZone,
  isWithinMaghribToFajr,
} from '../services/prayerService';
import { THEME_CYCLE_ORDER, THEME_MAP, isDarkTheme } from '../data/themes';
import { createInitialHifzCard, reviewHifzCard, type ReviewQuality } from '../services/sm2';
import {
  getAdminPreviewAsFree,
  getUtcDateKey,
  isVerifiedSuperAdminUser,
  setAdminPreviewAsFreeStorage,
  subscribeTodayAiUsage,
  subscribeUserEntitlement,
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
  FastingEntry,
  HifzCard,
  LocalAppState,
  PinnedVerse,
  QadaCounts,
  QadaKey,
  QuranBrowseMode,
  RecitationCorrection,
  RecitationMistakeEntry,
  RecitationPracticeTarget,
  RecitationQuotaStatus,
  ReflectionNote,
  SalahPrayerKey,
  ScholarMessage,
  ShareableScripture,
  ThemeMode,
  ToastAction,
  ToastItem,
  ToastVariant,
  UserEntitlementRecord,
  UserPreferences,
} from '../types/app';
import { DEFAULT_QADA_COUNTS, sanitizeFastingLog, sanitizeQadaCounts } from '../services/syncRepository';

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

export interface ShowToastOptions {
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
  action?: ToastAction;
}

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

interface AppContextValue {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  state: LocalAppState;
  user: User | null;
  authReady: boolean;
  isSuperAdmin: boolean;
  userEntitlement: UserEntitlementRecord | null;
  todayAiUsage: AiDailyUsageRecord;
  syncServerAiUsage: (usage?: Partial<AiDailyUsageRecord> | null) => void;
  adminPreviewAsFree: boolean;
  setAdminPreviewAsFree: (enabled: boolean) => void;
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';
  syncError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  effectiveTheme: ThemeMode;
  isAutoNightActive: boolean;
  autoNightUntilLabel: string | null;
  recordReadingActivity: (surahNumber: number, ayahNumber: number, versesIncrement?: number) => void;
  recordPagesRead: (pagesIncrement?: number) => void;
  recordReadingMinutes: (minutesIncrement?: number) => void;
  openSurahAtAyah: (surahNumber: number, ayahNumber?: number) => void;
  openQuranJuz: (juzNumber: number) => void;
  openQuranPage: (pageNumber: number) => void;
  targetQuranBrowse: { mode: QuranBrowseMode; ayahNumber?: number; nonce: number };
  openHadithBook: (bookId: string) => void;
  targetHadithBook: { bookId: string; nonce: number } | null;
  openWorshipSection: (section: WorshipSubTab) => void;
  targetWorshipSection: { section: WorshipSubTab; nonce: number } | null;
  openLearnSection: (section: LearnSubTab, nameQuery?: string) => void;
  targetLearnSection: { section: LearnSubTab; nameQuery?: string; nonce: number } | null;
  activeShare: ShareableScripture | null;
  openShareCard: (item: ShareableScripture) => void;
  closeShareCard: () => void;
  activeRecitationTarget: RecitationPracticeTarget | null;
  openRecitationCoach: (target: RecitationPracticeTarget) => void;
  closeRecitationCoach: () => void;
  membershipModalOpen: boolean;
  membershipModalFocusFeatureId: string | null;
  setMembershipModalOpen: (open: boolean) => void;
  openMembershipModal: (focusFeatureId?: string | null) => void;
  recordRecitationUsage: () => void;
  recordScholarUsage: () => void;
  recordRecitationVoiceUsage: () => void;
  getRecitationQuotaStatus: (freeDailyQuota: number) => RecitationQuotaStatus;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  shortcutsModalOpen: boolean;
  setShortcutsModalOpen: (open: boolean) => void;
  locationModalOpen: boolean;
  locationPickerReason: string | null;
  openLocationPicker: (reason?: string | null) => void;
  closeLocationPicker: () => void;
  locationLocating: boolean;
  locationPermissionState: PermissionState | 'unknown';
  locationStatusNote: string | null;
  detectGpsLocation: (options?: { openPickerOnFallback?: boolean }) => void;
  selectCityLocation: (city: CityLocation) => void;
  toggleBookmark: (item: Omit<BookmarkItem, 'createdAt'>) => void;
  isBookmarked: (referenceKey: string) => boolean;
  togglePinVerse: (verse: Omit<PinnedVerse, 'pinnedAt'>) => void;
  isVersePinned: (verseKey: string) => boolean;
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
  todayDhikr: DailyDhikrStat;
  toggleSalahPrayer: (prayer: SalahPrayerKey, dateKey?: string) => void;
  adjustSunnahCount: (delta: number, dateKey?: string) => void;
  todaySalah: DailySalahRecord;
  toggleFastingDay: (dateKey: string, category: FastingCategory, note?: string) => void;
  adjustQadaCount: (key: QadaKey, value: number, mode?: 'delta' | 'set') => void;
  toggleJumuahItem: (itemId: string, weekKey: string) => void;
  logRecitationMistakes: (
    target: RecitationPracticeTarget,
    corrections: RecitationCorrection[],
  ) => void;
  removeRecitationMistake: (id: string) => void;
  useGraceDayForToday: () => void;
  scholarMessages: ScholarMessage[];
  setScholarMessages: React.Dispatch<React.SetStateAction<ScholarMessage[]>>;
  clearScholarMessages: () => void;
  askScholarWithContext: (prompt: string, context: string, label: string) => void;
  scholarDeepLink: ScholarDeepLink | null;
  clearScholarDeepLink: () => void;
  toasts: ToastItem[];
  showToast: (input: string | ShowToastOptions) => void;
  dismissToast: (id: number) => void;
  cloudPagination: CloudPaginationState;
  loadingMoreBookmarks: boolean;
  loadingMoreHifz: boolean;
  loadingMoreNotes: boolean;
  loadingDhikr30: boolean;
  loadMoreBookmarks: () => Promise<void>;
  loadMoreHifzCards: () => Promise<void>;
  loadMoreNotes: () => Promise<void>;
  ensureDhikr30DayWindow: () => Promise<void>;
}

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

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialLocalRef = useRef<LocalAppState | null>(null);
  if (!initialLocalRef.current) {
    initialLocalRef.current = loadLocalState();
  }

  const [activeTab, setActiveTab] = useState<AppTab>('home');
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
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [targetQuranBrowse, setTargetQuranBrowse] = useState<{
    mode: QuranBrowseMode;
    ayahNumber?: number;
    nonce: number;
  }>(() => ({
    mode: { kind: 'surah', surahNumber: initialLocalRef.current!.progress.lastSurahNumber || 1 },
    ayahNumber: initialLocalRef.current!.progress.lastAyahNumber || 1,
    nonce: 0,
  }));
  const [targetHadithBook, setTargetHadithBook] = useState<{ bookId: string; nonce: number } | null>(
    null,
  );
  const [targetWorshipSection, setTargetWorshipSection] = useState<{
    section: WorshipSubTab;
    nonce: number;
  } | null>(null);
  const [targetLearnSection, setTargetLearnSection] = useState<{
    section: LearnSubTab;
    nameQuery?: string;
    nonce: number;
  } | null>(null);
  const [activeShare, setActiveShare] = useState<ShareableScripture | null>(null);
  const [activeRecitationTarget, setActiveRecitationTarget] =
    useState<RecitationPracticeTarget | null>(null);
  const [membershipModalOpen, setMembershipModalOpen] = useState(false);
  const [membershipModalFocusFeatureId, setMembershipModalFocusFeatureId] = useState<string | null>(
    null,
  );
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [locationPickerReason, setLocationPickerReason] = useState<string | null>(null);
  const [locationLocating, setLocationLocating] = useState(false);
  const [locationPermissionState, setLocationPermissionState] = useState<PermissionState | 'unknown'>(
    'unknown',
  );
  const [locationStatusNote, setLocationStatusNote] = useState<string | null>(null);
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

  const profileSyncTimerRef = useRef<number | null>(null);
  const dhikrSyncTimerRef = useRef<number | null>(null);
  const toastSeqRef = useRef(0);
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

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((input: string | ShowToastOptions) => {
    const id = Date.now() + ++toastSeqRef.current;
    const normalized: ToastItem =
      typeof input === 'string'
        ? {
            id,
            title: input,
            variant: 'info',
            durationMs: 3400,
          }
        : {
            id,
            title: input.title,
            description: input.description,
            variant: input.variant ?? 'info',
            durationMs: input.durationMs ?? (input.action ? 5200 : 3400),
            action: input.action,
          };
    setToasts((prev) => [...prev.slice(-2), normalized]);
  }, []);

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

  // Initialize Firebase Telemetry, Performance, App Check, and local prayer/Hifz reminders
  useEffect(() => {
    setTelemetryOptOut(stateRef.current.preferences.telemetryOptOut);
    void initializeFirebaseTelemetry();

    return startLocalReminderScheduler({
      getPreferences: () => stateRef.current.preferences,
      getDueHifzCount: () =>
        stateRef.current.hifzCards.filter((c) => c.nextReviewAt <= Date.now()).length,
      onReminderToast: (title, description) => {
        showToast({ title, description, variant: 'info', durationMs: 6000 });
      },
    });
  }, [showToast]);

  // Keep Firebase Telemetry opt-out flag synchronized with synced preferences
  useEffect(() => {
    setTelemetryOptOut(state.preferences.telemetryOptOut);
  }, [state.preferences.telemetryOptOut]);

  // Passively observe browser geolocation permission state without triggering a prompt
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    let active = true;
    let statusRef: PermissionStatus | null = null;
    const syncState = () => {
      if (!active || !statusRef) return;
      setLocationPermissionState(statusRef.state);
      if (statusRef.state === 'granted') {
        setLocationStatusNote(null);
      }
    };
    void navigator.permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        if (!active) return;
        statusRef = status;
        setLocationPermissionState(status.state);
        status.addEventListener('change', syncState);
      })
      .catch(() => {
        // Ignore when Permissions API is unavailable
      });
    return () => {
      active = false;
      statusRef?.removeEventListener('change', syncState);
    };
  }, []);

  // Subscribe to Firebase Auth & run Guest-to-Cloud Merge
  useEffect(() => {
    let active = true;
    void consumeAuthRedirectResult();
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;
      setUser(firebaseUser);
      setAuthReady(true);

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

  // Subscribe to authoritative Firestore entitlement and UTC AI daily usage when signed in
  useEffect(() => {
    if (!authReady || !user) {
      setUserEntitlement(null);
      setTodayAiUsage({
        dateKey: getUtcDateKey(),
        recitationCount: 0,
        voiceCount: 0,
        scholarCount: 0,
      });
      return;
    }

    const unsubEntitlement = subscribeUserEntitlement(user.uid, (record) => {
      setUserEntitlement(record);
    });
    const unsubUsage = subscribeTodayAiUsage(user.uid, (usage) => {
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

    return () => {
      unsubEntitlement();
      unsubUsage();
    };
  }, [authReady, user]);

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
    } catch (err) {
      try {
        window.sessionStorage.removeItem('noor_pending_signin_toast');
      } catch {
        // ignore
      }
      const summary = await diagnoseFirebaseAuthError(err);
      if (!summary.cancelled) {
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
      await disableNotificationsAndPush(uidBeforeSignOut ?? null);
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

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      const prev = stateRef.current;
      const nextPrefs: UserPreferences = {
        ...prev.preferences,
        ...patch,
        prayerOffsets: patch.prayerOffsets
          ? { ...prev.preferences.prayerOffsets, ...patch.prayerOffsets }
          : prev.preferences.prayerOffsets,
      };
      const nextState: LocalAppState = {
        ...prev,
        preferences: nextPrefs,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      if (typeof patch.telemetryOptOut === 'boolean') {
        setTelemetryOptOut(patch.telemetryOptOut);
      }
      if (
        patch.prayerReminderMinutes !== undefined ||
        patch.hifzReminderEnabled !== undefined
      ) {
        void syncPushPreferencesIfActive(auth.currentUser?.uid ?? null, nextPrefs);
      }
      scheduleProfileCloudSync(nextPrefs, prev.progress);
    },
    [scheduleProfileCloudSync],
  );

  const setTheme = useCallback(
    (theme: ThemeMode) => {
      updatePreferences({ theme });
    },
    [updatePreferences],
  );

  const openLocationPicker = useCallback((reason: string | null = null) => {
    setLocationPickerReason(reason);
    setLocationModalOpen(true);
  }, []);

  const closeLocationPicker = useCallback(() => {
    setLocationModalOpen(false);
    setLocationPickerReason(null);
  }, []);

  const selectCityLocation = useCallback(
    (city: CityLocation) => {
      updatePreferences({
        location: city,
        prayerMethod: city.recommendedMethod,
        locationConfirmed: true,
      });
      setLocationStatusNote(null);
      setLocationPickerReason(null);
      setLocationModalOpen(false);
      showToast(
        `Prayer times & Qibla updated for ${city.name} (${formatTimeZoneShort(city.timeZone)})`,
      );
    },
    [showToast, updatePreferences],
  );

  const detectGpsLocation = useCallback(
    (options?: { openPickerOnFallback?: boolean }) => {
      const openPickerOnFallback = options?.openPickerOnFallback ?? true;

      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        const msg =
          'Geolocation is unavailable on this browser. Please select one of the cities below.';
        setLocationStatusNote(msg);
        showToast(msg);
        if (openPickerOnFallback) {
          openLocationPicker(msg);
        }
        return;
      }

      if (
        typeof window !== 'undefined' &&
        !window.isSecureContext &&
        !['localhost', '127.0.0.1'].includes(window.location.hostname)
      ) {
        const msg =
          'GPS requires a secure HTTPS connection. Please select one of the cities below.';
        setLocationStatusNote(msg);
        showToast(msg);
        if (openPickerOnFallback) {
          openLocationPicker(msg);
        }
        return;
      }

      setLocationLocating(true);
      setLocationStatusNote(null);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(4));
          const lng = Number(pos.coords.longitude.toFixed(4));
          const browserTz = getBrowserTimeZone();
          updatePreferences({
            location: {
              name: 'Current Location',
              country: `${lat}°, ${lng}°`,
              latitude: lat,
              longitude: lng,
              recommendedMethod: stateRef.current.preferences.prayerMethod,
              ...(browserTz ? { timeZone: browserTz } : {}),
            },
            locationConfirmed: true,
          });
          setLocationLocating(false);
          setLocationPermissionState('granted');
          setLocationStatusNote(null);
          setLocationPickerReason(null);
          setLocationModalOpen(false);
          showToast('Exact GPS coordinates updated for Prayer & Qibla.');
        },
        (err) => {
          setLocationLocating(false);
          let msg =
            'Unable to detect your location. Please select one of the cities below.';
          if (err.code === err.PERMISSION_DENIED) {
            setLocationPermissionState('denied');
            msg =
              'GPS access was not allowed. Please select one of the cities below for accurate prayer times and Qibla.';
          } else if (err.code === err.POSITION_UNAVAILABLE) {
            msg =
              'GPS signal is unavailable right now. Please select one of the cities below.';
          } else if (err.code === err.TIMEOUT) {
            msg =
              'GPS lookup timed out. Please select one of the cities below.';
          }
          setLocationStatusNote(msg);
          showToast(msg);
          if (openPickerOnFallback) {
            openLocationPicker(msg);
          }
        },
        { enableHighAccuracy: true, timeout: 9000 },
      );
    },
    [openLocationPicker, showToast, updatePreferences],
  );

  const toggleTheme = useCallback(() => {
    const current = stateRef.current.preferences.theme;
    const idx = THEME_CYCLE_ORDER.indexOf(current);
    const next = THEME_CYCLE_ORDER[(idx + 1) % THEME_CYCLE_ORDER.length];
    updatePreferences({ theme: next });
  }, [updatePreferences]);

  const recordReadingActivity = useCallback(
    (surahNumber: number, ayahNumber: number, versesIncrement = 0) => {
      const prev = stateRef.current;
      const today = getTodayDateKey();
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yesterday = getTodayDateKey(yesterdayDate);
      const twoDaysAgoDate = new Date();
      twoDaysAgoDate.setDate(twoDaysAgoDate.getDate() - 2);
      const twoDaysAgo = getTodayDateKey(twoDaysAgoDate);

      const p = prev.progress;
      const merciful = prev.preferences.mercifulConsistencyEnabled !== false;
      const existingGrace = p.graceDates ?? [];
      let nextGraceDates = existingGrace;
      let currentStreak = p.currentStreak;
      let todayVersesRead = p.todayVersesRead;
      let todayPagesRead = p.todayPagesRead || 0;
      let todayMinutesRead = p.todayMinutesRead || 0;

      if (p.lastReadDate === today) {
        todayVersesRead += versesIncrement;
      } else if (p.lastReadDate === yesterday || existingGrace.includes(yesterday)) {
        currentStreak = Math.max(1, p.currentStreak + 1);
        todayVersesRead = versesIncrement;
        todayPagesRead = 0;
        todayMinutesRead = 0;
      } else if (merciful && p.lastReadDate === twoDaysAgo) {
        // Merciful 1-day rest grace protects consistency rather than punishing a missed day
        currentStreak = Math.max(1, p.currentStreak + 1);
        nextGraceDates = Array.from(new Set([...existingGrace, yesterday])).sort().slice(-14);
        todayVersesRead = versesIncrement;
        todayPagesRead = 0;
        todayMinutesRead = 0;
      } else {
        currentStreak = 1;
        todayVersesRead = versesIncrement;
        todayPagesRead = 0;
        todayMinutesRead = 0;
      }

      const longestStreak = Math.max(p.longestStreak, currentStreak);
      const recentReadDates = Array.from(new Set([...p.recentReadDates, today])).sort().slice(-14);
      const hasanatDelta = Math.max(0, Math.round(versesIncrement)) * 280;

      const nextProgress = {
        ...p,
        currentStreak,
        longestStreak,
        lastReadDate: today,
        todayVersesRead,
        todayPagesRead,
        todayMinutesRead,
        recentReadDates,
        graceDates: nextGraceDates,
        totalHasanatEstimate: (p.totalHasanatEstimate ?? 0) + hasanatDelta,
        lastSurahNumber: surahNumber,
        lastAyahNumber: ayahNumber,
      };

      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync],
  );

  const recordPagesRead = useCallback(
    (pagesIncrement = 1) => {
      if (pagesIncrement <= 0) return;
      const prev = stateRef.current;
      const today = getTodayDateKey();
      const p = prev.progress;
      const isSameDay = p.lastReadDate === today;
      const nextProgress = {
        ...p,
        lastReadDate: today,
        todayPagesRead: (isSameDay ? p.todayPagesRead || 0 : 0) + pagesIncrement,
        todayVersesRead: isSameDay ? p.todayVersesRead : 0,
        todayMinutesRead: isSameDay ? p.todayMinutesRead || 0 : 0,
        recentReadDates: Array.from(new Set([...p.recentReadDates, today])).sort().slice(-14),
      };
      const nextState: LocalAppState = { ...prev, progress: nextProgress, updatedAt: Date.now() };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync],
  );

  const recordReadingMinutes = useCallback(
    (minutesIncrement = 1) => {
      if (minutesIncrement <= 0) return;
      const prev = stateRef.current;
      const today = getTodayDateKey();
      const p = prev.progress;
      const isSameDay = p.lastReadDate === today;
      const nextProgress = {
        ...p,
        lastReadDate: today,
        todayMinutesRead: (isSameDay ? p.todayMinutesRead || 0 : 0) + minutesIncrement,
        todayVersesRead: isSameDay ? p.todayVersesRead : 0,
        todayPagesRead: isSameDay ? p.todayPagesRead || 0 : 0,
        recentReadDates: Array.from(new Set([...p.recentReadDates, today])).sort().slice(-14),
      };
      const nextState: LocalAppState = { ...prev, progress: nextProgress, updatedAt: Date.now() };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync],
  );

  const openSurahAtAyah = useCallback((surahNumber: number, ayahNumber = 1) => {
    const nonce = Date.now();
    setTargetQuranBrowse({ mode: { kind: 'surah', surahNumber }, ayahNumber, nonce });
    setActiveTab('quran');
    logAppEvent('quran_surah_opened', { surah: surahNumber });
  }, []);

  const openQuranJuz = useCallback((juzNumber: number) => {
    const safeJuz = Math.max(1, Math.min(30, Math.round(juzNumber)));
    setTargetQuranBrowse({ mode: { kind: 'juz', juzNumber: safeJuz }, nonce: Date.now() });
    setActiveTab('quran');
  }, []);

  const openQuranPage = useCallback((pageNumber: number) => {
    const safePage = Math.max(1, Math.min(604, Math.round(pageNumber)));
    setTargetQuranBrowse({ mode: { kind: 'page', pageNumber: safePage }, nonce: Date.now() });
    setActiveTab('quran');
  }, []);

  const openHadithBook = useCallback((bookId: string) => {
    setTargetHadithBook({ bookId, nonce: Date.now() });
    setActiveTab('hadith');
  }, []);

  const openWorshipSection = useCallback((section: WorshipSubTab) => {
    setTargetWorshipSection({ section, nonce: Date.now() });
    setActiveTab('worship');
  }, []);

  const openLearnSection = useCallback((section: LearnSubTab, nameQuery?: string) => {
    setTargetLearnSection({ section, nameQuery, nonce: Date.now() });
    setActiveTab('learn');
  }, []);

  const openShareCard = useCallback((item: ShareableScripture) => {
    setActiveShare(item);
  }, []);

  const closeShareCard = useCallback(() => {
    setActiveShare(null);
  }, []);

  const openRecitationCoach = useCallback((target: RecitationPracticeTarget) => {
    setActiveRecitationTarget(target);
    logAppEvent('recitation_coach_opened', { kind: target.kind, ref: target.referenceKey });
  }, []);

  const closeRecitationCoach = useCallback(() => {
    setActiveRecitationTarget(null);
  }, []);

  const openMembershipModal = useCallback((focusFeatureId: string | null = null) => {
    setMembershipModalFocusFeatureId(focusFeatureId);
    setMembershipModalOpen(true);
  }, []);

  const handleSetMembershipModalOpen = useCallback((open: boolean) => {
    if (!open) {
      setMembershipModalFocusFeatureId(null);
    }
    setMembershipModalOpen(open);
  }, []);

  const recordRecitationUsage = useCallback(() => {
    const prev = stateRef.current;
    const today = getTodayDateKey();
    const isSameDay = prev.progress.lastAiRecitationDate === today;
    const nextCount = (isSameDay ? prev.progress.aiRecitationCount || 0 : 0) + 1;
    const nextProgress = {
      ...prev.progress,
      aiRecitationCount: nextCount,
      lastAiRecitationDate: today,
    };
    const nextState: LocalAppState = {
      ...prev,
      progress: nextProgress,
      updatedAt: Date.now(),
    };
    stateRef.current = nextState;
    setState(nextState);
    scheduleProfileCloudSync(prev.preferences, nextProgress);
  }, [scheduleProfileCloudSync]);

  const recordScholarUsage = useCallback(() => {
    const prev = stateRef.current;
    const today = getTodayDateKey();
    const isSameDay = prev.progress.lastAiScholarDate === today;
    const nextCount = (isSameDay ? prev.progress.aiScholarCount || 0 : 0) + 1;
    const nextProgress = {
      ...prev.progress,
      aiScholarCount: nextCount,
      lastAiScholarDate: today,
    };
    const nextState: LocalAppState = {
      ...prev,
      progress: nextProgress,
      updatedAt: Date.now(),
    };
    stateRef.current = nextState;
    setState(nextState);
    scheduleProfileCloudSync(prev.preferences, nextProgress);
  }, [scheduleProfileCloudSync]);

  const recordRecitationVoiceUsage = useCallback(() => {
    const prev = stateRef.current;
    const today = getTodayDateKey();
    const isSameDay = prev.progress.lastAiRecitationVoiceDate === today;
    const nextCount = (isSameDay ? prev.progress.aiRecitationVoiceCount || 0 : 0) + 1;
    const nextProgress = {
      ...prev.progress,
      aiRecitationVoiceCount: nextCount,
      lastAiRecitationVoiceDate: today,
    };
    const nextState: LocalAppState = {
      ...prev,
      progress: nextProgress,
      updatedAt: Date.now(),
    };
    stateRef.current = nextState;
    setState(nextState);
    scheduleProfileCloudSync(prev.preferences, nextProgress);
  }, [scheduleProfileCloudSync]);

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

  const isBookmarked = useCallback(
    (referenceKey: string) => state.bookmarks.some((b) => b.referenceKey === referenceKey),
    [state.bookmarks],
  );

  const toggleBookmark = useCallback(
    (item: Omit<BookmarkItem, 'createdAt'>) => {
      const safeId = toSafeFirestoreId(item.id);
      const prev = stateRef.current;
      const exists = prev.bookmarks.find(
        (b) => b.id === safeId || b.referenceKey === item.referenceKey,
      );

      if (exists) {
        const removedSnapshot = exists;
        const nextState: LocalAppState = {
          ...prev,
          bookmarks: prev.bookmarks.filter((b) => b.id !== exists.id),
          updatedAt: Date.now(),
        };
        stateRef.current = nextState;
        setState(nextState);
        showToast({
          title: 'Removed bookmark',
          description: removedSnapshot.title,
          variant: 'warning',
          action: {
            label: 'Undo',
            onClick: () => {
              const cur = stateRef.current;
              if (cur.bookmarks.some((b) => b.id === removedSnapshot.id)) return;
              const restored: LocalAppState = {
                ...cur,
                bookmarks: [removedSnapshot, ...cur.bookmarks],
                updatedAt: Date.now(),
              };
              stateRef.current = restored;
              setState(restored);
              const uidRestore = auth.currentUser?.uid;
              if (uidRestore) {
                runCloudMutation(() => upsertBookmarkCloud(uidRestore, removedSnapshot));
              }
            },
          },
        });
        const uid = auth.currentUser?.uid;
        if (uid) {
          runCloudMutation(() => deleteBookmarkCloud(uid, exists.id));
        }
      } else {
        const created: BookmarkItem = { ...item, id: safeId, createdAt: Date.now() };
        const nextState: LocalAppState = {
          ...prev,
          bookmarks: [created, ...prev.bookmarks],
          updatedAt: Date.now(),
        };
        stateRef.current = nextState;
        setState(nextState);
        showToast({
          title: 'Saved to bookmarks',
          description: item.title,
          variant: 'success',
        });
        const uid = auth.currentUser?.uid;
        if (uid) {
          runCloudMutation(() => upsertBookmarkCloud(uid, created));
        }
      }
    },
    [runCloudMutation, showToast],
  );

  const isVersePinned = useCallback(
    (verseKey: string) => state.preferences.pinnedVerses.some((p) => p.verseKey === verseKey),
    [state.preferences.pinnedVerses],
  );

  const togglePinVerse = useCallback(
    (verse: Omit<PinnedVerse, 'pinnedAt'>) => {
      const current = stateRef.current.preferences.pinnedVerses;
      const exists = current.some((p) => p.verseKey === verse.verseKey);
      if (exists) {
        updatePreferences({
          pinnedVerses: current.filter((p) => p.verseKey !== verse.verseKey),
        });
        showToast(`Unpinned ${verse.surahName} (${verse.verseKey})`);
      } else {
        if (current.length >= 12) {
          showToast({
            title: 'Pin tray full (12 verses max)',
            description: 'Remove an older pinned verse before pinning another.',
            variant: 'warning',
          });
          return;
        }
        const pinned: PinnedVerse = { ...verse, pinnedAt: Date.now() };
        updatePreferences({ pinnedVerses: [pinned, ...current] });
        showToast({
          title: `Pinned ${verse.surahName} (${verse.verseKey})`,
          description: 'Open Pinned tray to compare verses side by side.',
          variant: 'success',
        });
      }
    },
    [showToast, updatePreferences],
  );

  const clearPinnedVerses = useCallback(() => {
    updatePreferences({ pinnedVerses: [] });
    showToast('Cleared pinned verses');
  }, [showToast, updatePreferences]);

  const createBookmarkFolder = useCallback(
    (rawName: string): BookmarkFolder | null => {
      const name = rawName.trim().slice(0, 48);
      if (!name) return null;
      const current = stateRef.current.preferences.bookmarkFolders;
      if (current.length >= 16) {
        showToast({
          title: 'Folder limit reached (16 folders)',
          variant: 'warning',
        });
        return null;
      }
      const existing = current.find((f) => f.name.toLowerCase() === name.toLowerCase());
      if (existing) return existing;
      const folder: BookmarkFolder = {
        id: toSafeFirestoreId(`fld_${Date.now()}_${name.toLowerCase()}`).slice(0, 48),
        name,
        bookmarkIds: [],
      };
      updatePreferences({ bookmarkFolders: [...current, folder] });
      showToast({ title: `Created folder "${name}"`, variant: 'success' });
      return folder;
    },
    [showToast, updatePreferences],
  );

  const renameBookmarkFolder = useCallback(
    (folderId: string, rawName: string) => {
      const name = rawName.trim().slice(0, 48);
      if (!name) return;
      const current = stateRef.current.preferences.bookmarkFolders;
      updatePreferences({
        bookmarkFolders: current.map((f) => (f.id === folderId ? { ...f, name } : f)),
      });
    },
    [updatePreferences],
  );

  const deleteBookmarkFolder = useCallback(
    (folderId: string) => {
      const current = stateRef.current.preferences.bookmarkFolders;
      const target = current.find((f) => f.id === folderId);
      updatePreferences({
        bookmarkFolders: current.filter((f) => f.id !== folderId),
      });
      if (target) {
        showToast(`Removed folder "${target.name}" (bookmarks kept in All)`);
      }
    },
    [showToast, updatePreferences],
  );

  const assignBookmarkToFolder = useCallback(
    (bookmarkId: string, folderId: string | null) => {
      const current = stateRef.current.preferences.bookmarkFolders;
      const next = current.map((f) => {
        const cleaned = f.bookmarkIds.filter((id) => id !== bookmarkId);
        if (folderId && f.id === folderId) {
          return { ...f, bookmarkIds: [bookmarkId, ...cleaned].slice(0, 200) };
        }
        return { ...f, bookmarkIds: cleaned };
      });
      updatePreferences({ bookmarkFolders: next });
    },
    [updatePreferences],
  );

  const reorderBookmarkFolders = useCallback(
    (orderedFolderIds: string[]) => {
      const current = stateRef.current.preferences.bookmarkFolders;
      if (current.length <= 1) return;
      const byId = new Map(current.map((f) => [f.id, f]));
      const next: BookmarkFolder[] = [];
      for (const id of orderedFolderIds) {
        const folder = byId.get(id);
        if (folder) {
          next.push(folder);
          byId.delete(id);
        }
      }
      for (const leftover of byId.values()) {
        next.push(leftover);
      }
      updatePreferences({ bookmarkFolders: next });
    },
    [updatePreferences],
  );

  const addToHifz = useCallback(
    (item: {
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
    }) => {
      const safeId = toSafeFirestoreId(item.id);
      const prev = stateRef.current;
      const already = prev.hifzCards.some(
        (c) => c.id === safeId || c.referenceKey === item.referenceKey,
      );
      if (already) {
        showToast(`${item.title} is already in Hifz Studio`);
        return;
      }
      const card = createInitialHifzCard({ ...item, id: safeId });
      const nextState: LocalAppState = {
        ...prev,
        hifzCards: [card, ...prev.hifzCards],
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      showToast(`Added ${item.title} to Hifz Studio`);
      const uid = auth.currentUser?.uid;
      if (uid) {
        runCloudMutation(() => upsertHifzCardCloud(uid, card));
      }
    },
    [runCloudMutation, showToast],
  );

  const rateHifzCard = useCallback(
    (cardId: string, quality: ReviewQuality) => {
      const prev = stateRef.current;
      const target = prev.hifzCards.find((c) => c.id === cardId);
      if (!target) return;

      const updatedCard = reviewHifzCard(target, quality);
      const nextCards = prev.hifzCards.map((c) => (c.id === cardId ? updatedCard : c));
      const nextState: LocalAppState = {
        ...prev,
        hifzCards: nextCards,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      logAppEvent('hifz_card_reviewed', { quality });

      const uid = auth.currentUser?.uid;
      if (uid) {
        runCloudMutation(() => upsertHifzCardCloud(uid, updatedCard));
      }
    },
    [runCloudMutation],
  );

  const removeHifzCard = useCallback(
    (cardId: string) => {
      const prev = stateRef.current;
      const removed = prev.hifzCards.find((c) => c.id === cardId);
      const nextState: LocalAppState = {
        ...prev,
        hifzCards: prev.hifzCards.filter((c) => c.id !== cardId),
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      showToast({
        title: 'Removed from Hifz Studio',
        description: removed?.title,
        variant: 'warning',
        action: removed
          ? {
              label: 'Undo',
              onClick: () => {
                const cur = stateRef.current;
                if (cur.hifzCards.some((c) => c.id === removed.id)) return;
                const restored: LocalAppState = {
                  ...cur,
                  hifzCards: [removed, ...cur.hifzCards],
                  updatedAt: Date.now(),
                };
                stateRef.current = restored;
                setState(restored);
                const uidRestore = auth.currentUser?.uid;
                if (uidRestore) {
                  runCloudMutation(() => upsertHifzCardCloud(uidRestore, removed));
                }
              },
            }
          : undefined,
      });
      const uid = auth.currentUser?.uid;
      if (uid) {
        runCloudMutation(() => deleteHifzCardCloud(uid, cardId));
      }
    },
    [runCloudMutation, showToast],
  );

  const saveReflectionNote = useCallback(
    (referenceKey: string, title: string, content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const safeId = toSafeFirestoreId(`note_${referenceKey}`);
      const now = Date.now();
      const prev = stateRef.current;
      const existing = prev.notes.find((n) => n.id === safeId);
      const mergedNote: ReflectionNote = {
        id: safeId,
        referenceKey,
        title,
        content: trimmed.slice(0, 4000),
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      const nextState: LocalAppState = {
        ...prev,
        notes: [mergedNote, ...prev.notes.filter((n) => n.id !== safeId)],
        updatedAt: now,
      };
      stateRef.current = nextState;
      setState(nextState);
      showToast({
        title: 'Reflection note saved',
        description: title,
        variant: 'success',
      });
      const uid = auth.currentUser?.uid;
      if (uid) {
        runCloudMutation(() => upsertNoteCloud(uid, mergedNote));
      }
    },
    [runCloudMutation, showToast],
  );

  const removeReflectionNote = useCallback(
    (noteId: string) => {
      const prev = stateRef.current;
      const removed = prev.notes.find((n) => n.id === noteId);
      const nextState: LocalAppState = {
        ...prev,
        notes: prev.notes.filter((n) => n.id !== noteId),
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      showToast({
        title: 'Reflection note deleted',
        description: removed?.title,
        variant: 'warning',
        action: removed
          ? {
              label: 'Undo',
              onClick: () => {
                const cur = stateRef.current;
                if (cur.notes.some((n) => n.id === removed.id)) return;
                const restored: LocalAppState = {
                  ...cur,
                  notes: [removed, ...cur.notes],
                  updatedAt: Date.now(),
                };
                stateRef.current = restored;
                setState(restored);
                const uidRestore = auth.currentUser?.uid;
                if (uidRestore) {
                  runCloudMutation(() => upsertNoteCloud(uidRestore, removed));
                }
              },
            }
          : undefined,
      });
      const uid = auth.currentUser?.uid;
      if (uid) {
        runCloudMutation(() => deleteNoteCloud(uid, noteId));
      }
    },
    [runCloudMutation, showToast],
  );

  const toggleJuzComplete = useCallback(
    (juzNumber: number) => {
      const prev = stateRef.current;
      const set = new Set(prev.progress.completedJuz);
      if (set.has(juzNumber)) set.delete(juzNumber);
      else set.add(juzNumber);
      const nextProgress = {
        ...prev.progress,
        completedJuz: Array.from(set).sort((a, b) => a - b),
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync],
  );

  const toggleMasteredName = useCallback(
    (nameNumber: number) => {
      const prev = stateRef.current;
      const set = new Set(prev.progress.masteredNameIds);
      if (set.has(nameNumber)) set.delete(nameNumber);
      else set.add(nameNumber);
      const nextProgress = {
        ...prev.progress,
        masteredNameIds: Array.from(set).sort((a, b) => a - b),
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync],
  );

  const incrementDhikr = useCallback(
    (presetId: string, amount = 1) => {
      const todayKey = getTodayDateKey();
      const prev = stateRef.current;
      const existing: DailyDhikrStat = prev.dhikrByDate[todayKey] ?? {
        dateKey: todayKey,
        totalCount: 0,
        countsByPreset: {},
        completedAdhkarIds: [],
      };
      const nextStat: DailyDhikrStat = {
        ...existing,
        totalCount: existing.totalCount + amount,
        countsByPreset: {
          ...existing.countsByPreset,
          [presetId]: (existing.countsByPreset[presetId] ?? 0) + amount,
        },
      };
      const nextState: LocalAppState = {
        ...prev,
        dhikrByDate: { ...prev.dhikrByDate, [todayKey]: nextStat },
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleDhikrCloudSync(nextStat);
    },
    [scheduleDhikrCloudSync],
  );

  const resetPresetDhikr = useCallback(
    (presetId: string) => {
      const todayKey = getTodayDateKey();
      const prev = stateRef.current;
      const existing: DailyDhikrStat = prev.dhikrByDate[todayKey] ?? {
        dateKey: todayKey,
        totalCount: 0,
        countsByPreset: {},
        completedAdhkarIds: [],
      };
      const nextStat: DailyDhikrStat = {
        ...existing,
        countsByPreset: { ...existing.countsByPreset, [presetId]: 0 },
      };
      const nextState: LocalAppState = {
        ...prev,
        dhikrByDate: { ...prev.dhikrByDate, [todayKey]: nextStat },
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleDhikrCloudSync(nextStat);
    },
    [scheduleDhikrCloudSync],
  );

  const toggleAdhkarComplete = useCallback(
    (adhkarId: string) => {
      const todayKey = getTodayDateKey();
      const prev = stateRef.current;
      const existing: DailyDhikrStat = prev.dhikrByDate[todayKey] ?? {
        dateKey: todayKey,
        totalCount: 0,
        countsByPreset: {},
        completedAdhkarIds: [],
      };
      const set = new Set(existing.completedAdhkarIds);
      if (set.has(adhkarId)) set.delete(adhkarId);
      else set.add(adhkarId);
      const nextStat: DailyDhikrStat = {
        ...existing,
        completedAdhkarIds: Array.from(set),
      };
      const nextState: LocalAppState = {
        ...prev,
        dhikrByDate: { ...prev.dhikrByDate, [todayKey]: nextStat },
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleDhikrCloudSync(nextStat);
    },
    [scheduleDhikrCloudSync],
  );

  const toggleSalahPrayer = useCallback(
    (prayer: SalahPrayerKey, dateKey: string = getTodayDateKey()) => {
      const prev = stateRef.current;
      const logs = prev.progress.dailySalahLogs ?? {};
      const existing: DailySalahRecord = logs[dateKey] ?? {
        dateKey,
        prayers: { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false },
        sunnahCount: 0,
      };
      const updatedRecord: DailySalahRecord = {
        ...existing,
        prayers: {
          ...existing.prayers,
          [prayer]: !existing.prayers[prayer],
        },
      };
      const mergedEntries = Object.entries({ ...logs, [dateKey]: updatedRecord })
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-14);
      const nextProgress = {
        ...prev.progress,
        dailySalahLogs: Object.fromEntries(mergedEntries),
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync],
  );

  const adjustSunnahCount = useCallback(
    (delta: number, dateKey: string = getTodayDateKey()) => {
      const prev = stateRef.current;
      const logs = prev.progress.dailySalahLogs ?? {};
      const existing: DailySalahRecord = logs[dateKey] ?? {
        dateKey,
        prayers: { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false },
        sunnahCount: 0,
      };
      const updatedRecord: DailySalahRecord = {
        ...existing,
        sunnahCount: Math.max(0, Math.min(30, existing.sunnahCount + delta)),
      };
      const mergedEntries = Object.entries({ ...logs, [dateKey]: updatedRecord })
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-14);
      const nextProgress = {
        ...prev.progress,
        dailySalahLogs: Object.fromEntries(mergedEntries),
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync],
  );

  const toggleFastingDay = useCallback(
    (dateKey: string, category: FastingCategory, note?: string) => {
      if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateKey)) return;
      const prev = stateRef.current;
      const currentLog = prev.progress.fastingLog ?? {};
      const existing = currentLog[dateKey];
      const nextLog: Record<string, FastingEntry> = { ...currentLog };
      if (existing && existing.category === category && !note) {
        delete nextLog[dateKey];
      } else {
        const trimmedNote = note?.trim().slice(0, 120);
        nextLog[dateKey] = trimmedNote
          ? { dateKey, category, note: trimmedNote }
          : { dateKey, category };
      }
      const nextProgress = {
        ...prev.progress,
        fastingLog: sanitizeFastingLog(nextLog),
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync],
  );

  const adjustQadaCount = useCallback(
    (key: QadaKey, value: number, mode: 'delta' | 'set' = 'delta') => {
      const prev = stateRef.current;
      const currentCounts: QadaCounts = {
        ...DEFAULT_QADA_COUNTS,
        ...(prev.progress.qadaCounts ?? {}),
      };
      const rawNext = mode === 'set' ? value : currentCounts[key] + value;
      const nextCounts = sanitizeQadaCounts({
        ...currentCounts,
        [key]: Math.max(0, Math.min(50000, Math.round(rawNext))),
      });
      const nextProgress = {
        ...prev.progress,
        qadaCounts: nextCounts,
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync],
  );

  const toggleJumuahItem = useCallback(
    (itemId: string, weekKey: string) => {
      if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(weekKey)) return;
      const prev = stateRef.current;
      const existing = prev.progress.jumuahCheck;
      const activeIds = existing && existing.weekKey === weekKey ? existing.completedIds : [];
      const set = new Set(activeIds);
      if (set.has(itemId)) set.delete(itemId);
      else set.add(itemId);
      const nextProgress = {
        ...prev.progress,
        jumuahCheck: {
          weekKey,
          completedIds: Array.from(set).slice(0, 16),
        },
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync],
  );

  const logRecitationMistakes = useCallback(
    (target: RecitationPracticeTarget, corrections: RecitationCorrection[]) => {
      if (!corrections || corrections.length === 0) return;
      const prev = stateRef.current;
      const current = prev.progress.recitationMistakeLog ?? [];
      const now = Date.now();
      const incoming: RecitationMistakeEntry[] = corrections.slice(0, 6).map((c, idx) => ({
        id: `m_${toSafeFirestoreId(target.referenceKey)}_${now}_${idx}`.slice(0, 72),
        referenceKey: target.referenceKey.slice(0, 40),
        referenceLabel: target.referenceLabel.slice(0, 120),
        kind: target.kind,
        word: c.word.trim().slice(0, 120),
        category: (c.category || 'tajweed').slice(0, 32),
        tip: (c.tip || c.issue || '').slice(0, 260),
        createdAt: now,
      }));
      // Deduplicate by referenceKey + word, keeping newest
      const deduped = [...incoming];
      for (const old of current) {
        if (
          !deduped.some(
            (n) => n.referenceKey === old.referenceKey && n.word === old.word,
          )
        ) {
          deduped.push(old);
        }
      }
      const nextProgress = {
        ...prev.progress,
        recitationMistakeLog: deduped.slice(0, 30),
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync],
  );

  const removeRecitationMistake = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      const nextProgress = {
        ...prev.progress,
        recitationMistakeLog: (prev.progress.recitationMistakeLog ?? []).filter((m) => m.id !== id),
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync],
  );

  const useGraceDayForToday = useCallback(() => {
    const prev = stateRef.current;
    const today = getTodayDateKey();
    const graceDates = Array.from(new Set([...(prev.progress.graceDates ?? []), today]))
      .sort()
      .slice(-14);
    const nextProgress = {
      ...prev.progress,
      graceDates,
    };
    const nextState: LocalAppState = {
      ...prev,
      progress: nextProgress,
      updatedAt: Date.now(),
    };
    stateRef.current = nextState;
    setState(nextState);
    scheduleProfileCloudSync(prev.preferences, nextProgress);
    showToast({
      title: 'Merciful rest day marked',
      description: 'Your reading consistency stays intact while you rest.',
      variant: 'success',
    });
  }, [scheduleProfileCloudSync, showToast]);

  const askScholarWithContext = useCallback((prompt: string, context: string, label: string) => {
    setScholarDeepLink({ prompt, context, label, nonce: Date.now() });
    setActiveTab('scholar');
  }, []);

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

  const loadMoreBookmarks = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || loadingMoreBookmarks) return;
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
      setLoadingMoreBookmarks(false);
    }
  }, [loadingMoreBookmarks, showToast]);

  const loadMoreHifzCards = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || loadingMoreHifz) return;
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
      setLoadingMoreHifz(false);
    }
  }, [loadingMoreHifz, showToast]);

  const loadMoreNotes = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || loadingMoreNotes) return;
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
      setLoadingMoreNotes(false);
    }
  }, [loadingMoreNotes, showToast]);

  const ensureDhikr30DayWindow = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || loadingDhikr30 || cloudPagination.dhikr30Loaded) return;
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
      setLoadingDhikr30(false);
    }
  }, [cloudPagination.dhikr30Loaded, loadingDhikr30]);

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

  const value = useMemo<AppContextValue>(
    () => ({
      activeTab,
      setActiveTab,
      state,
      user,
      authReady,
      isSuperAdmin,
      userEntitlement,
      todayAiUsage,
      syncServerAiUsage,
      adminPreviewAsFree,
      setAdminPreviewAsFree,
      syncStatus,
      syncError,
      signIn,
      signOut,
      updatePreferences,
      setTheme,
      toggleTheme,
      effectiveTheme,
      isAutoNightActive,
      autoNightUntilLabel,
      recordReadingActivity,
      recordPagesRead,
      recordReadingMinutes,
      openSurahAtAyah,
      openQuranJuz,
      openQuranPage,
      targetQuranBrowse,
      openHadithBook,
      targetHadithBook,
      openWorshipSection,
      targetWorshipSection,
      openLearnSection,
      targetLearnSection,
      activeShare,
      openShareCard,
      closeShareCard,
      activeRecitationTarget,
      openRecitationCoach,
      closeRecitationCoach,
      membershipModalOpen,
      membershipModalFocusFeatureId,
      setMembershipModalOpen: handleSetMembershipModalOpen,
      openMembershipModal,
      recordRecitationUsage,
      recordScholarUsage,
      recordRecitationVoiceUsage,
      getRecitationQuotaStatus,
      commandPaletteOpen,
      setCommandPaletteOpen,
      shortcutsModalOpen,
      setShortcutsModalOpen,
      locationModalOpen,
      locationPickerReason,
      openLocationPicker,
      closeLocationPicker,
      locationLocating,
      locationPermissionState,
      locationStatusNote,
      detectGpsLocation,
      selectCityLocation,
      toggleBookmark,
      isBookmarked,
      togglePinVerse,
      isVersePinned,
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
      todayDhikr,
      toggleSalahPrayer,
      adjustSunnahCount,
      todaySalah,
      toggleFastingDay,
      adjustQadaCount,
      toggleJumuahItem,
      logRecitationMistakes,
      removeRecitationMistake,
      useGraceDayForToday,
      scholarMessages,
      setScholarMessages,
      clearScholarMessages,
      askScholarWithContext,
      scholarDeepLink,
      clearScholarDeepLink,
      toasts,
      showToast,
      dismissToast,
      cloudPagination,
      loadingMoreBookmarks,
      loadingMoreHifz,
      loadingMoreNotes,
      loadingDhikr30,
      loadMoreBookmarks,
      loadMoreHifzCards,
      loadMoreNotes,
      ensureDhikr30DayWindow,
    }),
    [
      activeTab,
      state,
      user,
      authReady,
      isSuperAdmin,
      userEntitlement,
      todayAiUsage,
      syncServerAiUsage,
      adminPreviewAsFree,
      setAdminPreviewAsFree,
      syncStatus,
      syncError,
      signIn,
      signOut,
      updatePreferences,
      setTheme,
      toggleTheme,
      effectiveTheme,
      isAutoNightActive,
      autoNightUntilLabel,
      recordReadingActivity,
      recordPagesRead,
      recordReadingMinutes,
      openSurahAtAyah,
      openQuranJuz,
      openQuranPage,
      targetQuranBrowse,
      openHadithBook,
      targetHadithBook,
      openWorshipSection,
      targetWorshipSection,
      openLearnSection,
      targetLearnSection,
      activeShare,
      openShareCard,
      closeShareCard,
      activeRecitationTarget,
      openRecitationCoach,
      closeRecitationCoach,
      membershipModalOpen,
      membershipModalFocusFeatureId,
      handleSetMembershipModalOpen,
      openMembershipModal,
      recordRecitationUsage,
      recordScholarUsage,
      recordRecitationVoiceUsage,
      getRecitationQuotaStatus,
      commandPaletteOpen,
      shortcutsModalOpen,
      locationModalOpen,
      locationPickerReason,
      openLocationPicker,
      closeLocationPicker,
      locationLocating,
      locationPermissionState,
      locationStatusNote,
      detectGpsLocation,
      selectCityLocation,
      toggleBookmark,
      isBookmarked,
      togglePinVerse,
      isVersePinned,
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
      todayDhikr,
      toggleSalahPrayer,
      adjustSunnahCount,
      todaySalah,
      toggleFastingDay,
      adjustQadaCount,
      toggleJumuahItem,
      logRecitationMistakes,
      removeRecitationMistake,
      useGraceDayForToday,
      scholarMessages,
      clearScholarMessages,
      askScholarWithContext,
      scholarDeepLink,
      clearScholarDeepLink,
      toasts,
      showToast,
      dismissToast,
      cloudPagination,
      loadingMoreBookmarks,
      loadingMoreHifz,
      loadingMoreNotes,
      loadingDhikr30,
      loadMoreBookmarks,
      loadMoreHifzCards,
      loadMoreNotes,
      ensureDhikr30DayWindow,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
