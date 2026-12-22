import {
  mergeDhikrDeviceStats,
  mergeHifzCardDeterministic,
  mergeReflectionNoteDeterministic,
} from '../utils/syncConflictMerge';
import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Timestamp,
} from 'firebase/firestore';
import { APP_VERSION } from '../utils/appVersion';
import {
  getDefaultCapabilitiesForTier,
  getDefaultSyncCategoriesForTier,
} from '../utils/watchSyncAdapter';
import { getRuntimePlatform } from './nativePlatform';
import { GLOBAL_CITIES } from '../data/islamicKnowledge';
import { BUNDLED_SURAHS } from '../data/surahs';
import { DEFAULT_THEME_ID, VALID_THEMES } from '../data/themes';
import {
  MAX_CUSTOM_ISLAMIC_EVENTS,
  MAX_DISABLED_EVENT_REMINDERS,
  mergeCustomIslamicEvents,
  sanitizeCustomIslamicEvents,
  sanitizeDisabledEventReminders,
} from '../utils/islamicEventSanitizers';

export {
  MAX_CUSTOM_ISLAMIC_EVENTS,
  MAX_DISABLED_EVENT_REMINDERS,
  mergeCustomIslamicEvents,
  sanitizeCustomIslamicEvents,
  sanitizeDisabledEventReminders,
};
import type {
  BillingCycle,
  BookmarkFolder,
  BookmarkItem,
  CityLocation,
  DailyDhikrStat,
  DailyGoalUnit,
  DailySalahRecord,
  DeviceCapability,
  FastingCategory,
  LinkedDeviceRecord,
  PlatformTier,
  SyncCategoryKey,
  SyncConnectionState,
  SyncTransport,
  FastingEntry,
  HifzCard,
  JumuahChecklistState,
  LocalAppState,
  MembershipStatus,
  MembershipTier,
  PinnedVerse,
  PrayerMethodKey,
  QadaCounts,
  QadaKey,
  ReadingLayout,
  ReadingProgress,
  ReadingScript,
  RecitationFeedbackLanguage,
  RecitationMistakeEntry,
  RecitationPace,
  RecitationVoiceName,
  ReflectionNote,
  SalahPrayerKey,
  ThemeMode,
  UserPreferences,
} from '../types/app';

const VALID_SCRIPTS: ReadonlySet<string> = new Set<ReadingScript>(['uthmani', 'tajweed', 'indopak']);
const VALID_LAYOUTS: ReadonlySet<string> = new Set<ReadingLayout>([
  'verseByVerse',
  'wordByWord',
  'mushaf',
]);
const VALID_GOAL_UNITS: ReadonlySet<string> = new Set<DailyGoalUnit>(['verses', 'pages', 'minutes']);
const VALID_MEMBERSHIP_TIERS: ReadonlySet<string> = new Set<MembershipTier>(['free', 'premium']);
const VALID_MEMBERSHIP_STATUSES: ReadonlySet<string> = new Set<MembershipStatus>([
  'free',
  'trial',
  'preview',
  'plus',
]);
const VALID_BILLING_CYCLES: ReadonlySet<string> = new Set<BillingCycle>(['monthly', 'annual']);
const VALID_RECITATION_VOICES: ReadonlySet<string> = new Set<RecitationVoiceName>([
  'Kore',
  'Charon',
  'Zephyr',
  'Puck',
  'Fenrir',
]);
const VALID_RECITATION_LANGS: ReadonlySet<string> = new Set<RecitationFeedbackLanguage>([
  'english',
  'arabic',
  'bilingual',
]);
const VALID_RECITATION_PACES: ReadonlySet<string> = new Set<RecitationPace>([
  'tahqiq',
  'tadwir',
  'hadr',
]);
const SALAH_PRAYER_KEYS: ReadonlyArray<SalahPrayerKey> = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];

function sanitizeTheme(value: unknown, fallback: ThemeMode = DEFAULT_THEME_ID): ThemeMode {
  return typeof value === 'string' && VALID_THEMES.has(value) ? (value as ThemeMode) : fallback;
}

function sanitizeScript(value: unknown, fallback: ReadingScript = 'uthmani'): ReadingScript {
  return typeof value === 'string' && VALID_SCRIPTS.has(value) ? (value as ReadingScript) : fallback;
}

function sanitizeLayout(value: unknown, fallback: ReadingLayout = 'verseByVerse'): ReadingLayout {
  return typeof value === 'string' && VALID_LAYOUTS.has(value) ? (value as ReadingLayout) : fallback;
}

function sanitizeGoalUnit(value: unknown, fallback: DailyGoalUnit = 'verses'): DailyGoalUnit {
  return typeof value === 'string' && VALID_GOAL_UNITS.has(value) ? (value as DailyGoalUnit) : fallback;
}

function sanitizeMembershipTier(value: unknown, fallback: MembershipTier = 'free'): MembershipTier {
  return typeof value === 'string' && VALID_MEMBERSHIP_TIERS.has(value)
    ? (value as MembershipTier)
    : fallback;
}

function sanitizeMembershipStatus(
  value: unknown,
  fallbackTier: MembershipTier = 'free',
): MembershipStatus {
  if (typeof value === 'string' && VALID_MEMBERSHIP_STATUSES.has(value)) {
    return value as MembershipStatus;
  }
  return fallbackTier === 'premium' ? 'preview' : 'free';
}

function sanitizeBillingCycle(value: unknown, fallback: BillingCycle = 'annual'): BillingCycle {
  return typeof value === 'string' && VALID_BILLING_CYCLES.has(value)
    ? (value as BillingCycle)
    : fallback;
}

function sanitizeTimestampMs(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : fallback;
}

function sanitizeRecitationVoice(
  value: unknown,
  fallback: RecitationVoiceName = 'Kore',
): RecitationVoiceName {
  return typeof value === 'string' && VALID_RECITATION_VOICES.has(value)
    ? (value as RecitationVoiceName)
    : fallback;
}

function sanitizeRecitationLanguage(
  value: unknown,
  fallback: RecitationFeedbackLanguage = 'english',
): RecitationFeedbackLanguage {
  return typeof value === 'string' && VALID_RECITATION_LANGS.has(value)
    ? (value as RecitationFeedbackLanguage)
    : fallback;
}

function sanitizeRecitationPace(
  value: unknown,
  fallback: RecitationPace = 'tadwir',
): RecitationPace {
  return typeof value === 'string' && VALID_RECITATION_PACES.has(value)
    ? (value as RecitationPace)
    : fallback;
}

function sanitizeDailySalahLogs(value: unknown): Record<string, DailySalahRecord> {
  if (!value || typeof value !== 'object') return {};
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([k]) => /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(k))
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14);

  const out: Record<string, DailySalahRecord> = {};
  for (const [dateKey, raw] of entries) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<DailySalahRecord>;
    const rawPrayers = (item.prayers ?? {}) as Partial<Record<SalahPrayerKey, unknown>>;
    const prayers: Record<SalahPrayerKey, boolean> = {
      fajr: Boolean(rawPrayers.fajr),
      dhuhr: Boolean(rawPrayers.dhuhr),
      asr: Boolean(rawPrayers.asr),
      maghrib: Boolean(rawPrayers.maghrib),
      isha: Boolean(rawPrayers.isha),
    };
    const sunnahCount = Math.max(0, Math.min(30, Math.round(Number(item.sunnahCount) || 0)));
    out[dateKey] = { dateKey, prayers, sunnahCount };
  }
  return out;
}

function sanitizeRecitationMistakeLog(value: unknown): RecitationMistakeEntry[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: RecitationMistakeEntry[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<RecitationMistakeEntry>;
    const id = typeof item.id === 'string' ? item.id.slice(0, 80) : '';
    const word = typeof item.word === 'string' ? item.word.trim().slice(0, 120) : '';
    if (!id || !word || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      referenceKey: String(item.referenceKey ?? '').slice(0, 40),
      referenceLabel: String(item.referenceLabel ?? '').slice(0, 120),
      kind: item.kind === 'hadith' ? 'hadith' : 'quran',
      word,
      category: String(item.category ?? 'tajweed').slice(0, 32),
      tip: String(item.tip ?? '').slice(0, 260),
      createdAt: sanitizeTimestampMs(item.createdAt, Date.now()),
    });
    if (out.length >= 30) break;
  }
  return out;
}

function sanitizeGraceDates(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(value.filter((d): d is string => typeof d === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d))),
  )
    .sort()
    .slice(-14);
}

const VALID_FASTING_CATEGORIES: ReadonlySet<string> = new Set<FastingCategory>([
  'ramadan',
  'mon_thu',
  'white_days',
  'qada',
  'voluntary',
]);

const QADA_KEYS: ReadonlyArray<QadaKey> = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'fasts'];

export const DEFAULT_QADA_COUNTS: QadaCounts = {
  fajr: 0,
  dhuhr: 0,
  asr: 0,
  maghrib: 0,
  isha: 0,
  fasts: 0,
};

export function sanitizeHijriOffsetDays(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-2, Math.min(2, Math.round(n)));
}

export function sanitizeFastingLog(value: unknown): Record<string, FastingEntry> {
  if (!value || typeof value !== 'object') return {};
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([k]) => /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(k))
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-60);

  const out: Record<string, FastingEntry> = {};
  for (const [dateKey, raw] of entries) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<FastingEntry>;
    const cat =
      typeof item.category === 'string' && VALID_FASTING_CATEGORIES.has(item.category)
        ? (item.category as FastingCategory)
        : 'voluntary';
    const note = typeof item.note === 'string' ? item.note.trim().slice(0, 120) : undefined;
    out[dateKey] = note ? { dateKey, category: cat, note } : { dateKey, category: cat };
  }
  return out;
}

export function sanitizeQadaCounts(value: unknown): QadaCounts {
  if (!value || typeof value !== 'object') return { ...DEFAULT_QADA_COUNTS };
  const raw = value as Partial<Record<QadaKey, unknown>>;
  const out: QadaCounts = { ...DEFAULT_QADA_COUNTS };
  for (const key of QADA_KEYS) {
    const n = Number(raw[key]);
    out[key] = Number.isFinite(n) ? Math.max(0, Math.min(50000, Math.round(n))) : 0;
  }
  return out;
}

export function sanitizeJumuahCheck(value: unknown): JumuahChecklistState | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as Partial<JumuahChecklistState>;
  const weekKey =
    typeof raw.weekKey === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(raw.weekKey)
      ? raw.weekKey
      : '';
  if (!weekKey) return undefined;
  const completedIds = Array.isArray(raw.completedIds)
    ? Array.from(
        new Set(
          raw.completedIds
            .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
            .map((x) => x.trim().slice(0, 48)),
        ),
      ).slice(0, 16)
    : [];
  return { weekKey, completedIds };
}

function sanitizeTranslationIds(value: unknown): number[] {
  if (!Array.isArray(value)) return [20];
  const valid = Array.from(
    new Set(value.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0 && n < 2000)),
  ).slice(0, 3);
  return valid.length > 0 ? valid : [20];
}

function sanitizeBookmarkFolders(value: unknown): BookmarkFolder[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: BookmarkFolder[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<BookmarkFolder>;
    const id = typeof item.id === 'string' ? item.id.slice(0, 64) : '';
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 48) : '';
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    const bookmarkIds = Array.isArray(item.bookmarkIds)
      ? Array.from(new Set(item.bookmarkIds.filter((x): x is string => typeof x === 'string'))).slice(0, 200)
      : [];
    out.push({ id, name, bookmarkIds });
    if (out.length >= 16) break;
  }
  return out;
}

function sanitizePinnedVerses(value: unknown): PinnedVerse[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: PinnedVerse[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<PinnedVerse>;
    const verseKey = typeof item.verseKey === 'string' ? item.verseKey.slice(0, 16) : '';
    if (!verseKey || seen.has(verseKey)) continue;
    seen.add(verseKey);
    out.push({
      verseKey,
      surahNumber: Number.isInteger(item.surahNumber) ? Number(item.surahNumber) : 1,
      ayahNumber: Number.isInteger(item.ayahNumber) ? Number(item.ayahNumber) : 1,
      surahName: String(item.surahName ?? '').slice(0, 60),
      arabic: String(item.arabic ?? '').slice(0, 1000),
      translation: String(item.translation ?? '').slice(0, 1000),
      pinnedAt: Number(item.pinnedAt) || Date.now(),
    });
    if (out.length >= 12) break;
  }
  return out;
}
import {
  auth,
  db,
  handleFirestoreError,
  isFirestoreDegraded,
  isInternalAssertionFirestoreError,
  isOfflineOrUnavailableFirestoreError,
  markFirestoreDegraded,
  OperationType,
  wakeFirestoreNetwork,
} from './firebase';
import { createInitialHifzCard } from './sm2';

const LOCAL_STORAGE_KEY = 'noor_al_huda_state_v1';
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function toSafeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return SAFE_ID_REGEX.test(cleaned) && cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

const VALID_PRAYER_METHODS: ReadonlySet<string> = new Set<PrayerMethodKey>([
  'MuslimWorldLeague',
  'NorthAmerica',
  'UmmAlQura',
  'Egyptian',
  'Karachi',
  'MoonsightingCommittee',
  'Singapore',
  'Turkey',
  'Tehran',
]);

function sanitizeLocation(rawLoc: unknown, fallback: CityLocation): CityLocation {
  if (!rawLoc || typeof rawLoc !== 'object') return fallback;
  const candidate = rawLoc as Partial<CityLocation>;
  if (
    typeof candidate.name !== 'string' ||
    !Number.isFinite(candidate.latitude) ||
    !Number.isFinite(candidate.longitude)
  ) {
    return fallback;
  }

  const cleanName = candidate.name.trim().slice(0, 80) || fallback.name;
  const cleanCountry =
    typeof candidate.country === 'string' && candidate.country.trim()
      ? candidate.country.trim().slice(0, 80)
      : fallback.country;

  const explicitTz =
    typeof candidate.timeZone === 'string' && candidate.timeZone.trim()
      ? candidate.timeZone.trim().slice(0, 64)
      : undefined;

  const matchedCity =
    cleanName === 'Current Location'
      ? undefined
      : GLOBAL_CITIES.find(
          (c) =>
            c.name.toLowerCase() === cleanName.toLowerCase() &&
            c.country.toLowerCase() === cleanCountry.toLowerCase(),
        ) ??
        GLOBAL_CITIES.find((c) => c.name.toLowerCase() === cleanName.toLowerCase());

  const resolvedTz = explicitTz ?? matchedCity?.timeZone;
  const recommendedMethod =
    typeof candidate.recommendedMethod === 'string' &&
    VALID_PRAYER_METHODS.has(candidate.recommendedMethod)
      ? (candidate.recommendedMethod as PrayerMethodKey)
      : matchedCity?.recommendedMethod ?? fallback.recommendedMethod;

  return {
    name: cleanName,
    country: cleanCountry,
    latitude: Math.max(-89.9, Math.min(89.9, Number(candidate.latitude))),
    longitude: Math.max(-180, Math.min(180, Number(candidate.longitude))),
    recommendedMethod,
    ...(resolvedTz ? { timeZone: resolvedTz } : {}),
  };
}

export function getTodayDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultState(): LocalAppState {
  const today = getTodayDateKey();
  const fatiha1 = BUNDLED_SURAHS[1][0];
  const ikhlas1 = BUNDLED_SURAHS[112][0];

  const defaultPreferences: UserPreferences = {
    theme: DEFAULT_THEME_ID,
    script: 'uthmani',
    layout: 'verseByVerse',
    arabicFontSize: 30,
    translationFontSize: 16,
    translationIds: [20],
    showTranslation: true,
    showTranslationInMushaf: false,
    showTransliteration: false,
    autoScrollAudio: true,
    wordAudioOnTap: true,
    preferredTafsirId: 169,
    reciter: 'ar.alafasy',
    playbackSpeed: 1,
    prayerMethod: 'MuslimWorldLeague',
    asrMadhab: 'shafi',
    prayerOffsets: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
    location: GLOBAL_CITIES[0], // Makkah default until user detects GPS or selects city
    locationConfirmed: false,
    dailyGoalUnit: 'verses',
    dailyGoalTarget: 10,
    khatamTargetDays: 30,
    bookmarkFolders: [],
    pinnedVerses: [],
    telemetryOptOut: false,
    notificationsEnabled: false,
    prayerReminderMinutes: 10,
    hifzReminderEnabled: true,
    membershipTier: 'free',
    membershipStatus: 'free',
    membershipBillingCycle: 'annual',
    membershipTrialStartedAt: 0,
    membershipTrialEndsAt: 0,
    recitationVoiceEnabled: true,
    recitationCaptionsEnabled: true,
    recitationVoiceName: 'Kore',
    recitationFeedbackLanguage: 'english',
    recitationPace: 'tadwir',
    prayerChimeEnabled: false,
    mercifulConsistencyEnabled: true,
    hijriOffsetDays: 0,
    autoNightMode: false,
    elderComfort: false,
    customIslamicEvents: [],
    disabledEventReminders: [],
  };

  const defaultProgress: ReadingProgress = {
    currentStreak: 1,
    longestStreak: 1,
    lastReadDate: today,
    todayVersesRead: 0,
    todayPagesRead: 0,
    todayMinutesRead: 0,
    recentReadDates: [today],
    lastSurahNumber: 1,
    lastAyahNumber: 1,
    completedJuz: [],
    masteredNameIds: [1, 2],
    aiRecitationCount: 0,
    lastAiRecitationDate: '',
    aiScholarCount: 0,
    lastAiScholarDate: '',
    aiRecitationVoiceCount: 0,
    lastAiRecitationVoiceDate: '',
    dailySalahLogs: {},
    recitationMistakeLog: [],
    graceDates: [],
    totalHasanatEstimate: 0,
    fastingLog: {},
    qadaCounts: { ...DEFAULT_QADA_COUNTS },
  };

  const starterHifz: HifzCard[] = [
    createInitialHifzCard({
      id: 'quran_1_1',
      type: 'quran',
      referenceKey: '1:1',
      title: 'Surah Al-Fatihah · Ayah 1',
      arabic: fatiha1.textUthmani,
      translation: fatiha1.translation,
      audioUrl: fatiha1.audioUrl,
      surahNumber: 1,
      ayahNumber: 1,
    }),
    createInitialHifzCard({
      id: 'quran_112_1',
      type: 'quran',
      referenceKey: '112:1',
      title: 'Surah Al-Ikhlas · Ayah 1',
      arabic: ikhlas1.textUthmani,
      translation: ikhlas1.translation,
      audioUrl: ikhlas1.audioUrl,
      surahNumber: 112,
      ayahNumber: 1,
    }),
    createInitialHifzCard({
      id: 'hadith_bukhari_1',
      type: 'hadith',
      referenceKey: 'bukhari:1',
      title: 'Sahih al-Bukhari · #1',
      arabic: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',
      translation: 'Actions are judged only by intentions, and every person shall have only that which they intended.',
    }),
  ];

  return {
    preferences: defaultPreferences,
    progress: defaultProgress,
    bookmarks: [],
    hifzCards: starterHifz,
    notes: [],
    dhikrByDate: {
      [today]: {
        dateKey: today,
        totalCount: 0,
        countsByPreset: {},
        completedAdhkarIds: [],
      },
    },
    updatedAt: Date.now(),
  };
}

export function loadLocalState(): LocalAppState {
  const defaults = createDefaultState();
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<LocalAppState>;
    const safeLocation = sanitizeLocation(
      parsed.preferences?.location,
      defaults.preferences.location,
    );
    const safeLocationConfirmed =
      typeof parsed.preferences?.locationConfirmed === 'boolean'
        ? parsed.preferences.locationConfirmed
        : Boolean(parsed.preferences?.location?.name && parsed.preferences.location.name !== 'Makkah');

    const rawFontSize = Number(parsed.preferences?.arabicFontSize);
    const safeFontSize = Number.isFinite(rawFontSize)
      ? Math.max(24, Math.min(46, Math.round(rawFontSize)))
      : defaults.preferences.arabicFontSize;

    const rawSurah = Number(parsed.progress?.lastSurahNumber);
    const safeSurah = Number.isInteger(rawSurah) && rawSurah >= 1 && rawSurah <= 114 ? rawSurah : 1;
    const rawAyah = Number(parsed.progress?.lastAyahNumber);
    const safeAyah = Number.isInteger(rawAyah) && rawAyah >= 1 ? rawAyah : 1;

    const rawTransFontSize = Number(parsed.preferences?.translationFontSize);
    const safeTransFontSize = Number.isFinite(rawTransFontSize)
      ? Math.max(14, Math.min(22, Math.round(rawTransFontSize)))
      : defaults.preferences.translationFontSize;

    const legacyDailyGoal = (parsed.preferences as Record<string, unknown> | undefined)?.dailyVerseGoal;
    const rawGoalTarget = Number(parsed.preferences?.dailyGoalTarget ?? legacyDailyGoal);
    const safeGoalTarget = Number.isFinite(rawGoalTarget)
      ? Math.max(1, Math.min(200, Math.round(rawGoalTarget)))
      : defaults.preferences.dailyGoalTarget;

    const rawPrefsCopy = { ...(parsed.preferences ?? {}) } as Record<string, unknown>;
    delete rawPrefsCopy.dailyVerseGoal;

    return {
      preferences: {
        ...defaults.preferences,
        ...(rawPrefsCopy as Partial<UserPreferences>),
        theme: sanitizeTheme(parsed.preferences?.theme, defaults.preferences.theme),
        script: sanitizeScript(parsed.preferences?.script, defaults.preferences.script),
        layout: sanitizeLayout(parsed.preferences?.layout, defaults.preferences.layout),
        arabicFontSize: safeFontSize,
        translationFontSize: safeTransFontSize,
        translationIds: sanitizeTranslationIds(parsed.preferences?.translationIds),
        showTransliteration: Boolean(parsed.preferences?.showTransliteration),
        autoScrollAudio: parsed.preferences?.autoScrollAudio !== false,
        wordAudioOnTap: parsed.preferences?.wordAudioOnTap !== false,
        preferredTafsirId: Number.isInteger(parsed.preferences?.preferredTafsirId)
          ? Number(parsed.preferences?.preferredTafsirId)
          : 169,
        dailyGoalUnit: sanitizeGoalUnit(parsed.preferences?.dailyGoalUnit, 'verses'),
        dailyGoalTarget: safeGoalTarget,
        bookmarkFolders: sanitizeBookmarkFolders(parsed.preferences?.bookmarkFolders),
        pinnedVerses: sanitizePinnedVerses(parsed.preferences?.pinnedVerses),
        telemetryOptOut: Boolean(parsed.preferences?.telemetryOptOut),
        notificationsEnabled: Boolean(parsed.preferences?.notificationsEnabled),
        prayerReminderMinutes:
          parsed.preferences?.prayerReminderMinutes === 0 ||
          parsed.preferences?.prayerReminderMinutes === 15
            ? parsed.preferences.prayerReminderMinutes
            : 10,
        hifzReminderEnabled: parsed.preferences?.hifzReminderEnabled !== false,
        membershipTier: sanitizeMembershipTier(parsed.preferences?.membershipTier, 'free'),
        membershipStatus: sanitizeMembershipStatus(
          parsed.preferences?.membershipStatus,
          sanitizeMembershipTier(parsed.preferences?.membershipTier, 'free'),
        ),
        membershipBillingCycle: sanitizeBillingCycle(
          parsed.preferences?.membershipBillingCycle,
          'annual',
        ),
        membershipTrialStartedAt: sanitizeTimestampMs(
          parsed.preferences?.membershipTrialStartedAt,
          0,
        ),
        membershipTrialEndsAt: sanitizeTimestampMs(parsed.preferences?.membershipTrialEndsAt, 0),
        recitationVoiceEnabled: parsed.preferences?.recitationVoiceEnabled !== false,
        recitationCaptionsEnabled: parsed.preferences?.recitationCaptionsEnabled !== false,
        recitationVoiceName: sanitizeRecitationVoice(
          parsed.preferences?.recitationVoiceName,
          'Kore',
        ),
        recitationFeedbackLanguage: sanitizeRecitationLanguage(
          parsed.preferences?.recitationFeedbackLanguage,
          'english',
        ),
        recitationPace: sanitizeRecitationPace(parsed.preferences?.recitationPace, 'tadwir'),
        prayerChimeEnabled: Boolean(parsed.preferences?.prayerChimeEnabled),
        mercifulConsistencyEnabled:
          parsed.preferences?.mercifulConsistencyEnabled !== false,
        hijriOffsetDays: sanitizeHijriOffsetDays(parsed.preferences?.hijriOffsetDays),
        autoNightMode: Boolean(parsed.preferences?.autoNightMode),
        elderComfort: Boolean(parsed.preferences?.elderComfort),
        customIslamicEvents: sanitizeCustomIslamicEvents(parsed.preferences?.customIslamicEvents),
        disabledEventReminders: sanitizeDisabledEventReminders(
          parsed.preferences?.disabledEventReminders,
        ),
        prayerOffsets: {
          ...defaults.preferences.prayerOffsets,
          ...(parsed.preferences?.prayerOffsets ?? {}),
        },
        location: safeLocation,
        locationConfirmed: safeLocationConfirmed,
      },
      progress: {
        ...defaults.progress,
        ...(parsed.progress ?? {}),
        todayPagesRead: Math.max(0, Number(parsed.progress?.todayPagesRead) || 0),
        todayMinutesRead: Math.max(0, Number(parsed.progress?.todayMinutesRead) || 0),
        lastSurahNumber: safeSurah,
        lastAyahNumber: safeAyah,
        completedJuz: Array.isArray(parsed.progress?.completedJuz)
          ? parsed.progress.completedJuz.filter((n) => Number.isInteger(n) && n >= 1 && n <= 30).slice(0, 30)
          : [],
        masteredNameIds: Array.isArray(parsed.progress?.masteredNameIds)
          ? parsed.progress.masteredNameIds.filter((n) => Number.isInteger(n) && n >= 1 && n <= 99).slice(0, 99)
          : [1, 2],
        recentReadDates: Array.isArray(parsed.progress?.recentReadDates)
          ? parsed.progress.recentReadDates.slice(-14)
          : defaults.progress.recentReadDates,
        aiRecitationCount: Math.max(0, Math.round(Number(parsed.progress?.aiRecitationCount) || 0)),
        lastAiRecitationDate:
          typeof parsed.progress?.lastAiRecitationDate === 'string'
            ? parsed.progress.lastAiRecitationDate.slice(0, 16)
            : '',
        aiScholarCount: Math.max(0, Math.round(Number(parsed.progress?.aiScholarCount) || 0)),
        lastAiScholarDate:
          typeof parsed.progress?.lastAiScholarDate === 'string'
            ? parsed.progress.lastAiScholarDate.slice(0, 16)
            : '',
        aiRecitationVoiceCount: Math.max(
          0,
          Math.round(Number(parsed.progress?.aiRecitationVoiceCount) || 0),
        ),
        lastAiRecitationVoiceDate:
          typeof parsed.progress?.lastAiRecitationVoiceDate === 'string'
            ? parsed.progress.lastAiRecitationVoiceDate.slice(0, 16)
            : '',
        dailySalahLogs: sanitizeDailySalahLogs(parsed.progress?.dailySalahLogs),
        recitationMistakeLog: sanitizeRecitationMistakeLog(parsed.progress?.recitationMistakeLog),
        graceDates: sanitizeGraceDates(parsed.progress?.graceDates),
        totalHasanatEstimate: Math.max(
          0,
          Math.round(Number(parsed.progress?.totalHasanatEstimate) || 0),
        ),
        fastingLog: sanitizeFastingLog(parsed.progress?.fastingLog),
        qadaCounts: sanitizeQadaCounts(parsed.progress?.qadaCounts),
        jumuahCheck: sanitizeJumuahCheck(parsed.progress?.jumuahCheck),
      },
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      hifzCards: Array.isArray(parsed.hifzCards) ? parsed.hifzCards : defaults.hifzCards,
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      dhikrByDate: pruneDhikrByDate(parsed.dhikrByDate ?? defaults.dhikrByDate),
      updatedAt: parsed.updatedAt ?? Date.now(),
    };
  } catch {
    return defaults;
  }
}

export function saveLocalState(state: LocalAppState): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted modes
  }
}

// Sanitize payloads strictly to firebase-blueprint.json boundaries before writing
function clampStr(val: string | undefined | null, max: number): string {
  return (val ?? '').toString().trim().slice(0, max);
}

export const BOOKMARKS_PAGE_SIZE = 25;
export const HIFZ_PAGE_SIZE = 30;
export const NOTES_PAGE_SIZE = 25;
export const DHIKR_INITIAL_DAYS = 7;
export const DHIKR_MAX_LOCAL_DAYS = 35;
const MAX_BATCH_OPS = 400;

export interface CloudPaginationState {
  bookmarksHasMore: boolean;
  hifzHasMore: boolean;
  notesHasMore: boolean;
  dhikr30Loaded: boolean;
}

const knownProfileCreatedUids = new Set<string>();
const lastSyncedProfileSigByUid = new Map<string, string>();

const knownCloudBookmarkIdsByUid = new Map<string, Set<string>>();
const bookmarksExhaustedByUid = new Map<string, boolean>();
const bookmarksCursorByUid = new Map<string, QueryDocumentSnapshot<DocumentData> | null>();

const knownCloudHifzIdsByUid = new Map<string, Set<string>>();
const hifzExhaustedByUid = new Map<string, boolean>();
const hifzCursorByUid = new Map<string, QueryDocumentSnapshot<DocumentData> | null>();

const knownCloudNoteIdsByUid = new Map<string, Set<string>>();
const notesExhaustedByUid = new Map<string, boolean>();
const notesCursorByUid = new Map<string, QueryDocumentSnapshot<DocumentData> | null>();

const dhikr30LoadedUids = new Set<string>();

function getOrCreateIdSet(map: Map<string, Set<string>>, uid: string): Set<string> {
  let set = map.get(uid);
  if (!set) {
    set = new Set<string>();
    map.set(uid, set);
  }
  return set;
}

function isNotFoundFirestoreError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'not-found'
  );
}

export function resetSyncRepositoryCache(uid?: string): void {
  if (!uid) {
    knownProfileCreatedUids.clear();
    lastSyncedProfileSigByUid.clear();
    knownCloudBookmarkIdsByUid.clear();
    bookmarksExhaustedByUid.clear();
    bookmarksCursorByUid.clear();
    knownCloudHifzIdsByUid.clear();
    hifzExhaustedByUid.clear();
    hifzCursorByUid.clear();
    knownCloudNoteIdsByUid.clear();
    notesExhaustedByUid.clear();
    notesCursorByUid.clear();
    dhikr30LoadedUids.clear();
    return;
  }
  knownProfileCreatedUids.delete(uid);
  lastSyncedProfileSigByUid.delete(uid);
  knownCloudBookmarkIdsByUid.delete(uid);
  bookmarksExhaustedByUid.delete(uid);
  bookmarksCursorByUid.delete(uid);
  knownCloudHifzIdsByUid.delete(uid);
  hifzExhaustedByUid.delete(uid);
  hifzCursorByUid.delete(uid);
  knownCloudNoteIdsByUid.delete(uid);
  notesExhaustedByUid.delete(uid);
  notesCursorByUid.delete(uid);
  dhikr30LoadedUids.delete(uid);
}

export function getCloudPaginationState(uid: string | null | undefined): CloudPaginationState {
  if (!uid) {
    return {
      bookmarksHasMore: false,
      hifzHasMore: false,
      notesHasMore: false,
      dhikr30Loaded: false,
    };
  }
  return {
    bookmarksHasMore:
      bookmarksExhaustedByUid.get(uid) === false && Boolean(bookmarksCursorByUid.get(uid)),
    hifzHasMore: hifzExhaustedByUid.get(uid) === false && Boolean(hifzCursorByUid.get(uid)),
    notesHasMore: notesExhaustedByUid.get(uid) === false && Boolean(notesCursorByUid.get(uid)),
    dhikr30Loaded: dhikr30LoadedUids.has(uid),
  };
}

export function pruneDhikrByDate(
  dhikrByDate: Record<string, DailyDhikrStat> | undefined | null,
  maxDays: number = DHIKR_MAX_LOCAL_DAYS,
): Record<string, DailyDhikrStat> {
  if (!dhikrByDate || typeof dhikrByDate !== 'object') return {};
  const todayKey = getTodayDateKey();
  const validKeys = Object.keys(dhikrByDate)
    .filter((k) => /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(k))
    .sort((a, b) => b.localeCompare(a));

  const keptKeys = new Set<string>(validKeys.slice(0, Math.max(1, maxDays)));
  if (dhikrByDate[todayKey]) {
    keptKeys.add(todayKey);
  }

  const out: Record<string, DailyDhikrStat> = {};
  for (const key of keptKeys) {
    const raw = dhikrByDate[key];
    if (!raw || typeof raw !== 'object') continue;
    const safeCounts: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw.countsByPreset ?? {}).slice(0, 30)) {
      const num = Number(v);
      if (Number.isFinite(num) && num >= 0) {
        safeCounts[k.slice(0, 64)] = Math.min(1_000_000, Math.round(num));
      }
    }
    out[key] = {
      dateKey: key,
      totalCount: Math.min(1_000_000, Math.max(0, Math.round(Number(raw.totalCount) || 0))),
      countsByPreset: safeCounts,
      completedAdhkarIds: Array.isArray(raw.completedAdhkarIds)
        ? Array.from(new Set(raw.completedAdhkarIds.filter((x): x is string => typeof x === 'string'))).slice(0, 100)
        : [],
    };
  }
  return out;
}

function buildCleanProfileData(
  preferences: UserPreferences,
  progress: ReadingProgress,
): {
  cleanPreferences: UserPreferences;
  cleanProgress: ReadingProgress;
  profileFields: Record<string, unknown>;
  signature: string;
} {
  const currentUser = auth.currentUser;
  const prefsWithoutLegacy = { ...(preferences as unknown as Record<string, unknown>) };
  delete prefsWithoutLegacy.dailyVerseGoal;

  const cleanPreferences: UserPreferences = {
    ...(prefsWithoutLegacy as unknown as UserPreferences),
    theme: sanitizeTheme(preferences.theme, DEFAULT_THEME_ID),
    layout: sanitizeLayout(preferences.layout, 'verseByVerse'),
    translationIds: sanitizeTranslationIds(preferences.translationIds),
    bookmarkFolders: sanitizeBookmarkFolders(preferences.bookmarkFolders),
    pinnedVerses: sanitizePinnedVerses(preferences.pinnedVerses),
    telemetryOptOut: Boolean(preferences.telemetryOptOut),
    notificationsEnabled: Boolean(preferences.notificationsEnabled),
    prayerReminderMinutes:
      preferences.prayerReminderMinutes === 0 || preferences.prayerReminderMinutes === 15
        ? preferences.prayerReminderMinutes
        : 10,
    hifzReminderEnabled: preferences.hifzReminderEnabled !== false,
    membershipTier: sanitizeMembershipTier(preferences.membershipTier, 'free'),
    membershipStatus: sanitizeMembershipStatus(
      preferences.membershipStatus,
      sanitizeMembershipTier(preferences.membershipTier, 'free'),
    ),
    membershipBillingCycle: sanitizeBillingCycle(preferences.membershipBillingCycle, 'annual'),
    membershipTrialStartedAt: sanitizeTimestampMs(preferences.membershipTrialStartedAt, 0),
    membershipTrialEndsAt: sanitizeTimestampMs(preferences.membershipTrialEndsAt, 0),
    recitationVoiceEnabled: preferences.recitationVoiceEnabled !== false,
    recitationCaptionsEnabled: preferences.recitationCaptionsEnabled !== false,
    recitationVoiceName: sanitizeRecitationVoice(preferences.recitationVoiceName, 'Kore'),
    recitationFeedbackLanguage: sanitizeRecitationLanguage(
      preferences.recitationFeedbackLanguage,
      'english',
    ),
    recitationPace: sanitizeRecitationPace(preferences.recitationPace, 'tadwir'),
    prayerChimeEnabled: Boolean(preferences.prayerChimeEnabled),
    mercifulConsistencyEnabled: preferences.mercifulConsistencyEnabled !== false,
    hijriOffsetDays: sanitizeHijriOffsetDays(preferences.hijriOffsetDays),
    autoNightMode: Boolean(preferences.autoNightMode),
    elderComfort: Boolean(preferences.elderComfort),
    customIslamicEvents: sanitizeCustomIslamicEvents(preferences.customIslamicEvents),
    disabledEventReminders: sanitizeDisabledEventReminders(preferences.disabledEventReminders),
    location: sanitizeLocation(preferences.location, GLOBAL_CITIES[0]),
    locationConfirmed: Boolean(preferences.locationConfirmed),
  };

  const cleanJumuah = sanitizeJumuahCheck(progress.jumuahCheck);
  const cleanProgress: ReadingProgress = {
    ...progress,
    todayPagesRead: Math.max(0, Math.round(progress.todayPagesRead || 0)),
    todayMinutesRead: Math.max(0, Math.round(progress.todayMinutesRead || 0)),
    completedJuz: Array.from(new Set(progress.completedJuz)).slice(0, 30),
    masteredNameIds: Array.from(new Set(progress.masteredNameIds)).slice(0, 99),
    recentReadDates: progress.recentReadDates.slice(-14),
    aiRecitationCount: Math.max(0, Math.round(progress.aiRecitationCount || 0)),
    lastAiRecitationDate: clampStr(progress.lastAiRecitationDate, 16),
    aiScholarCount: Math.max(0, Math.round(progress.aiScholarCount || 0)),
    lastAiScholarDate: clampStr(progress.lastAiScholarDate, 16),
    aiRecitationVoiceCount: Math.max(0, Math.round(progress.aiRecitationVoiceCount || 0)),
    lastAiRecitationVoiceDate: clampStr(progress.lastAiRecitationVoiceDate, 16),
    dailySalahLogs: sanitizeDailySalahLogs(progress.dailySalahLogs),
    recitationMistakeLog: sanitizeRecitationMistakeLog(progress.recitationMistakeLog),
    graceDates: sanitizeGraceDates(progress.graceDates),
    totalHasanatEstimate: Math.max(0, Math.round(progress.totalHasanatEstimate || 0)),
    fastingLog: sanitizeFastingLog(progress.fastingLog),
    qadaCounts: sanitizeQadaCounts(progress.qadaCounts),
    ...(cleanJumuah ? { jumuahCheck: cleanJumuah } : {}),
  };
  if (!cleanJumuah) {
    delete cleanProgress.jumuahCheck;
  }

  const profileFields: Record<string, unknown> = {
    displayName: clampStr(currentUser?.displayName || 'Seeker', 120),
    photoURL: clampStr(currentUser?.photoURL || '', 500),
    preferences: cleanPreferences,
    progress: cleanProgress,
  };
  if (currentUser?.email) {
    profileFields.email = clampStr(currentUser.email, 200);
  }

  return {
    cleanPreferences,
    cleanProgress,
    profileFields,
    signature: JSON.stringify(profileFields),
  };
}

function buildBookmarkPayload(uid: string, safeId: string, bookmark: BookmarkItem): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: safeId,
    ownerId: uid,
    type: bookmark.type,
    referenceKey: clampStr(bookmark.referenceKey, 64),
    title: clampStr(bookmark.title, 180),
    arabicSnippet: clampStr(bookmark.arabicSnippet, 2000),
    englishSnippet: clampStr(bookmark.englishSnippet, 2000),
    createdAt: serverTimestamp(),
  };
  if (typeof bookmark.surahNumber === 'number') payload.surahNumber = bookmark.surahNumber;
  if (typeof bookmark.ayahNumber === 'number') payload.ayahNumber = bookmark.ayahNumber;
  if (bookmark.bookId) payload.bookId = clampStr(bookmark.bookId, 64);
  return payload;
}

function buildHifzUpdateFields(card: HifzCard): Record<string, unknown> {
  return {
    type: card.type,
    referenceKey: clampStr(card.referenceKey, 64),
    title: clampStr(card.title, 180),
    arabic: clampStr(card.arabic, 4000),
    translation: clampStr(card.translation, 4000),
    audioUrl: clampStr(card.audioUrl ?? '', 500),
    easeFactor: Number(card.easeFactor) || 2.5,
    intervalDays: Number(card.intervalDays) || 0,
    repetitions: Number(card.repetitions) || 0,
    nextReviewAt: Number(card.nextReviewAt) || Date.now(),
    masteryPercent: Math.max(0, Math.min(100, Math.round(card.masteryPercent || 0))),
    ...(typeof card.lastReviewedAt === 'number' && Number.isFinite(card.lastReviewedAt)
      ? { lastReviewedAt: Math.max(0, Math.round(card.lastReviewedAt)) }
      : {}),
  };
}

function buildNoteUpdateFields(note: ReflectionNote): Record<string, unknown> {
  return {
    referenceKey: clampStr(note.referenceKey, 64),
    title: clampStr(note.title, 180),
    content: clampStr(note.content, 4000),
  };
}

function buildDhikrDocPayload(uid: string, stat: DailyDhikrStat): Record<string, unknown> {
  const safeCounts: Record<string, number> = {};
  for (const [k, v] of Object.entries(stat.countsByPreset ?? {}).slice(0, 30)) {
    const num = Number(v);
    if (Number.isFinite(num) && num >= 0) {
      safeCounts[k.slice(0, 64)] = Math.min(1_000_000, Math.round(num));
    }
  }
  return {
    dateKey: stat.dateKey,
    ownerId: uid,
    totalCount: Math.min(1_000_000, Math.max(0, Math.round(stat.totalCount || 0))),
    countsByPreset: safeCounts,
    completedAdhkarIds: Array.from(new Set(stat.completedAdhkarIds)).slice(0, 100),
    ...(stat.countsByDeviceAndPreset
      ? { countsByDeviceAndPreset: stat.countsByDeviceAndPreset }
      : {}),
    ...(stat.resetEpochs ? { resetEpochs: stat.resetEpochs } : {}),
    updatedAt: serverTimestamp(),
  };
}

async function commitBatchedMutations(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>,
): Promise<void> {
  if (ops.length === 0) return;
  for (let i = 0; i < ops.length; i += MAX_BATCH_OPS) {
    const chunk = ops.slice(i, i + MAX_BATCH_OPS);
    const batch = writeBatch(db);
    for (const apply of chunk) {
      apply(batch);
    }
    await batch.commit();
  }
}

export async function syncProfileToCloud(
  uid: string,
  preferences: UserPreferences,
  progress: ReadingProgress,
): Promise<void> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const { profileFields, signature } = buildCleanProfileData(preferences, progress);

  if (knownProfileCreatedUids.has(uid) && lastSyncedProfileSigByUid.get(uid) === signature) {
    return;
  }

  if (isFirestoreDegraded()) {
    throw new Error('Cloud sync paused while reconnecting. Saved on this device.');
  }
  try {
    if (knownProfileCreatedUids.has(uid)) {
      try {
        await updateDoc(userRef, {
          ...profileFields,
          updatedAt: serverTimestamp(),
        });
        lastSyncedProfileSigByUid.set(uid, signature);
        return;
      } catch (err) {
        if (!isNotFoundFirestoreError(err)) throw err;
        knownProfileCreatedUids.delete(uid);
      }
    }

    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        ...profileFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        ...profileFields,
        updatedAt: serverTimestamp(),
      });
    }
    knownProfileCreatedUids.add(uid);
    lastSyncedProfileSigByUid.set(uid, signature);
  } catch (error) {
    if (isInternalAssertionFirestoreError(error)) {
      markFirestoreDegraded();
      throw new Error('Cloud sync paused while reconnecting. Saved on this device.');
    }
    if (isOfflineOrUnavailableFirestoreError(error)) {
      throw new Error('Cloud sync paused while offline. Saved on this device.');
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertBookmarkCloud(uid: string, bookmark: BookmarkItem): Promise<void> {
  const safeId = toSafeFirestoreId(bookmark.id);
  const path = `users/${uid}/bookmarks/${safeId}`;
  const ref = doc(db, 'users', uid, 'bookmarks', safeId);
  const knownIds = getOrCreateIdSet(knownCloudBookmarkIdsByUid, uid);
  if (knownIds.has(safeId)) return;

  try {
    if (bookmarksExhaustedByUid.get(uid) !== true) {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        knownIds.add(safeId);
        return;
      }
    }
    await setDoc(ref, buildBookmarkPayload(uid, safeId, bookmark));
    knownIds.add(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBookmarkCloud(uid: string, bookmarkId: string): Promise<void> {
  const safeId = toSafeFirestoreId(bookmarkId);
  const path = `users/${uid}/bookmarks/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bookmarks', safeId));
    knownCloudBookmarkIdsByUid.get(uid)?.delete(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertHifzCardCloud(uid: string, card: HifzCard): Promise<void> {
  const safeId = toSafeFirestoreId(card.id);
  const path = `users/${uid}/hifzCards/${safeId}`;
  const ref = doc(db, 'users', uid, 'hifzCards', safeId);
  const knownIds = getOrCreateIdSet(knownCloudHifzIdsByUid, uid);
  const updateFields = buildHifzUpdateFields(card);

  try {
    if (knownIds.has(safeId)) {
      try {
        await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
        return;
      } catch (err) {
        if (!isNotFoundFirestoreError(err)) throw err;
        knownIds.delete(safeId);
      }
    }

    if (hifzExhaustedByUid.get(uid) === true) {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        ...updateFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      knownIds.add(safeId);
      return;
    }

    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        ...updateFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
    }
    knownIds.add(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteHifzCardCloud(uid: string, cardId: string): Promise<void> {
  const safeId = toSafeFirestoreId(cardId);
  const path = `users/${uid}/hifzCards/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'hifzCards', safeId));
    knownCloudHifzIdsByUid.get(uid)?.delete(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertNoteCloud(uid: string, note: ReflectionNote): Promise<void> {
  const safeId = toSafeFirestoreId(note.id);
  const path = `users/${uid}/notes/${safeId}`;
  const ref = doc(db, 'users', uid, 'notes', safeId);
  const knownIds = getOrCreateIdSet(knownCloudNoteIdsByUid, uid);
  const updateFields = buildNoteUpdateFields(note);

  try {
    if (knownIds.has(safeId)) {
      try {
        await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
        return;
      } catch (err) {
        if (!isNotFoundFirestoreError(err)) throw err;
        knownIds.delete(safeId);
      }
    }

    if (notesExhaustedByUid.get(uid) === true) {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        ...updateFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      knownIds.add(safeId);
      return;
    }

    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        ...updateFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
    }
    knownIds.add(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteNoteCloud(uid: string, noteId: string): Promise<void> {
  const safeId = toSafeFirestoreId(noteId);
  const path = `users/${uid}/notes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', safeId));
    knownCloudNoteIdsByUid.get(uid)?.delete(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertDhikrStatCloud(uid: string, stat: DailyDhikrStat): Promise<void> {
  const dateKey = stat.dateKey;
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateKey)) return;
  const path = `users/${uid}/dhikrStats/${dateKey}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'dhikrStats', dateKey),
      buildDhikrDocPayload(uid, stat),
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function mapBookmarkDoc(docSnap: QueryDocumentSnapshot<DocumentData>): BookmarkItem {
  const d = docSnap.data();
  return {
    id: docSnap.id,
    type: d.type === 'hadith' ? 'hadith' : 'quran',
    referenceKey: String(d.referenceKey ?? ''),
    title: String(d.title ?? ''),
    arabicSnippet: String(d.arabicSnippet ?? ''),
    englishSnippet: String(d.englishSnippet ?? ''),
    surahNumber: typeof d.surahNumber === 'number' ? d.surahNumber : undefined,
    ayahNumber: typeof d.ayahNumber === 'number' ? d.ayahNumber : undefined,
    bookId: typeof d.bookId === 'string' ? d.bookId : undefined,
    createdAt: d.createdAt?.toMillis?.() ?? Date.now(),
  };
}

function mapHifzDoc(docSnap: QueryDocumentSnapshot<DocumentData>, localCard?: HifzCard): HifzCard {
  const d = docSnap.data();
  const refKey = String(d.referenceKey ?? '');
  const keyParts = refKey.match(/^(\d{1,3}):(\d{1,3})$/);
  return {
    id: docSnap.id,
    type: d.type === 'hadith' ? 'hadith' : 'quran',
    referenceKey: refKey,
    title: String(d.title ?? ''),
    arabic: String(d.arabic ?? ''),
    textTajweed: localCard?.textTajweed,
    translation: String(d.translation ?? ''),
    audioUrl: d.audioUrl ? String(d.audioUrl) : undefined,
    surahNumber: keyParts ? Number(keyParts[1]) : localCard?.surahNumber,
    ayahNumber: keyParts ? Number(keyParts[2]) : localCard?.ayahNumber,
    easeFactor: Number(d.easeFactor ?? 2.5),
    intervalDays: Number(d.intervalDays ?? 0),
    repetitions: Number(d.repetitions ?? 0),
    nextReviewAt: Number(d.nextReviewAt ?? Date.now()),
    masteryPercent: Number(d.masteryPercent ?? 10),
    ...(typeof d.lastReviewedAt === 'number' && Number.isFinite(d.lastReviewedAt)
      ? { lastReviewedAt: d.lastReviewedAt }
      : {}),
    createdAt: d.createdAt?.toMillis?.() ?? Date.now(),
  };
}

function mapNoteDoc(docSnap: QueryDocumentSnapshot<DocumentData>): ReflectionNote {
  const d = docSnap.data();
  return {
    id: docSnap.id,
    referenceKey: String(d.referenceKey ?? ''),
    title: String(d.title ?? ''),
    content: String(d.content ?? ''),
    createdAt: d.createdAt?.toMillis?.() ?? Date.now(),
    updatedAt: d.updatedAt?.toMillis?.() ?? Date.now(),
  };
}

function mapDhikrDoc(docSnap: QueryDocumentSnapshot<DocumentData>): DailyDhikrStat {
  const d = docSnap.data();
  const dk = String(d.dateKey ?? docSnap.id);
  return {
    dateKey: dk,
    totalCount: Math.min(1_000_000, Math.max(0, Math.round(Number(d.totalCount ?? 0)))),
    countsByPreset: { ...((d.countsByPreset as Record<string, number>) ?? {}) },
    completedAdhkarIds: Array.isArray(d.completedAdhkarIds)
      ? (d.completedAdhkarIds as string[])
      : [],
    ...(d.countsByDeviceAndPreset && typeof d.countsByDeviceAndPreset === 'object'
      ? {
          countsByDeviceAndPreset: d.countsByDeviceAndPreset as Record<
            string,
            Record<string, number>
          >,
        }
      : {}),
    ...(d.resetEpochs && typeof d.resetEpochs === 'object'
      ? { resetEpochs: d.resetEpochs as Record<string, number> }
      : {}),
  };
}

export async function loadMoreBookmarksCloud(
  uid: string,
): Promise<{ items: BookmarkItem[]; hasMore: boolean }> {
  const cursor = bookmarksCursorByUid.get(uid);
  if (!cursor || bookmarksExhaustedByUid.get(uid) === true) {
    return { items: [], hasMore: false };
  }
  const path = `users/${uid}/bookmarks`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'bookmarks'),
        orderBy('createdAt', 'desc'),
        orderBy(documentId(), 'desc'),
        startAfter(cursor),
        limit(BOOKMARKS_PAGE_SIZE),
      ),
    );
    const knownIds = getOrCreateIdSet(knownCloudBookmarkIdsByUid, uid);
    const items = snap.docs.map((docSnap) => {
      knownIds.add(docSnap.id);
      return mapBookmarkDoc(docSnap);
    });
    const hasMore = snap.docs.length >= BOOKMARKS_PAGE_SIZE;
    bookmarksExhaustedByUid.set(uid, !hasMore);
    bookmarksCursorByUid.set(uid, snap.docs[snap.docs.length - 1] ?? null);
    return { items, hasMore };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadMoreHifzCardsCloud(
  uid: string,
): Promise<{ items: HifzCard[]; hasMore: boolean }> {
  const cursor = hifzCursorByUid.get(uid);
  if (!cursor || hifzExhaustedByUid.get(uid) === true) {
    return { items: [], hasMore: false };
  }
  const path = `users/${uid}/hifzCards`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'hifzCards'),
        orderBy('nextReviewAt', 'asc'),
        orderBy(documentId(), 'asc'),
        startAfter(cursor),
        limit(HIFZ_PAGE_SIZE),
      ),
    );
    const knownIds = getOrCreateIdSet(knownCloudHifzIdsByUid, uid);
    const items = snap.docs.map((docSnap) => {
      knownIds.add(docSnap.id);
      return mapHifzDoc(docSnap);
    });
    const hasMore = snap.docs.length >= HIFZ_PAGE_SIZE;
    hifzExhaustedByUid.set(uid, !hasMore);
    hifzCursorByUid.set(uid, snap.docs[snap.docs.length - 1] ?? null);
    return { items, hasMore };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadMoreNotesCloud(
  uid: string,
): Promise<{ items: ReflectionNote[]; hasMore: boolean }> {
  const cursor = notesCursorByUid.get(uid);
  if (!cursor || notesExhaustedByUid.get(uid) === true) {
    return { items: [], hasMore: false };
  }
  const path = `users/${uid}/notes`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'notes'),
        orderBy('updatedAt', 'desc'),
        orderBy(documentId(), 'desc'),
        startAfter(cursor),
        limit(NOTES_PAGE_SIZE),
      ),
    );
    const knownIds = getOrCreateIdSet(knownCloudNoteIdsByUid, uid);
    const items = snap.docs.map((docSnap) => {
      knownIds.add(docSnap.id);
      return mapNoteDoc(docSnap);
    });
    const hasMore = snap.docs.length >= NOTES_PAGE_SIZE;
    notesExhaustedByUid.set(uid, !hasMore);
    notesCursorByUid.set(uid, snap.docs[snap.docs.length - 1] ?? null);
    return { items, hasMore };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadDhikrStatsWindowCloud(
  uid: string,
  days = 30,
): Promise<Record<string, DailyDhikrStat>> {
  if (dhikr30LoadedUids.has(uid)) return {};
  const path = `users/${uid}/dhikrStats`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'dhikrStats'),
        orderBy('dateKey', 'desc'),
        orderBy(documentId(), 'desc'),
        limit(Math.max(DHIKR_INITIAL_DAYS, Math.min(DHIKR_MAX_LOCAL_DAYS, days))),
      ),
    );
    const out: Record<string, DailyDhikrStat> = {};
    snap.forEach((docSnap) => {
      const mapped = mapDhikrDoc(docSnap);
      out[mapped.dateKey] = mapped;
    });
    dhikr30LoadedUids.add(uid);
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

async function fetchInitialCloudSnapshots(uid: string) {
  return Promise.all([
    getDoc(doc(db, 'users', uid)),
    getDocs(
      query(
        collection(db, 'users', uid, 'bookmarks'),
        orderBy('createdAt', 'desc'),
        orderBy(documentId(), 'desc'),
        limit(BOOKMARKS_PAGE_SIZE),
      ),
    ),
    getDocs(
      query(
        collection(db, 'users', uid, 'hifzCards'),
        orderBy('nextReviewAt', 'asc'),
        orderBy(documentId(), 'asc'),
        limit(HIFZ_PAGE_SIZE),
      ),
    ),
    getDocs(
      query(
        collection(db, 'users', uid, 'notes'),
        orderBy('updatedAt', 'desc'),
        orderBy(documentId(), 'desc'),
        limit(NOTES_PAGE_SIZE),
      ),
    ),
    getDocs(
      query(
        collection(db, 'users', uid, 'dhikrStats'),
        orderBy('dateKey', 'desc'),
        orderBy(documentId(), 'desc'),
        limit(DHIKR_INITIAL_DAYS),
      ),
    ),
  ]);
}

// Deterministic Guest-to-Cloud Merge when a user signs in
export async function loadAndMergeCloudState(
  uid: string,
  localState: LocalAppState,
): Promise<LocalAppState> {
  const userPath = `users/${uid}`;
  if (isFirestoreDegraded()) {
    throw new Error('Cloud sync paused while reconnecting. Using local library on this device.');
  }
  try {
    let snapshots: Awaited<ReturnType<typeof fetchInitialCloudSnapshots>>;
    try {
      snapshots = await fetchInitialCloudSnapshots(uid);
    } catch (firstErr) {
      if (isInternalAssertionFirestoreError(firstErr)) {
        markFirestoreDegraded();
        throw firstErr;
      }
      const browserOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (browserOnline && isOfflineOrUnavailableFirestoreError(firstErr)) {
        await wakeFirestoreNetwork();
        await new Promise((resolve) => setTimeout(resolve, 600));
        snapshots = await fetchInitialCloudSnapshots(uid);
      } else {
        throw firstErr;
      }
    }

    const [profileSnap, bookmarksSnap, hifzSnap, notesSnap, dhikrSnap] = snapshots;

    if (profileSnap.exists()) {
      knownProfileCreatedUids.add(uid);
    } else {
      knownProfileCreatedUids.delete(uid);
    }

    const bookmarksHasMore = bookmarksSnap.docs.length >= BOOKMARKS_PAGE_SIZE;
    bookmarksExhaustedByUid.set(uid, !bookmarksHasMore);
    bookmarksCursorByUid.set(uid, bookmarksSnap.docs[bookmarksSnap.docs.length - 1] ?? null);

    const hifzHasMore = hifzSnap.docs.length >= HIFZ_PAGE_SIZE;
    hifzExhaustedByUid.set(uid, !hifzHasMore);
    hifzCursorByUid.set(uid, hifzSnap.docs[hifzSnap.docs.length - 1] ?? null);

    const notesHasMore = notesSnap.docs.length >= NOTES_PAGE_SIZE;
    notesExhaustedByUid.set(uid, !notesHasMore);
    notesCursorByUid.set(uid, notesSnap.docs[notesSnap.docs.length - 1] ?? null);

    if (dhikrSnap.docs.length < DHIKR_INITIAL_DAYS) {
      dhikr30LoadedUids.add(uid);
    } else {
      dhikr30LoadedUids.delete(uid);
    }

    const cloudProfile = profileSnap.exists()
      ? (profileSnap.data() as {
          preferences?: Partial<UserPreferences>;
          progress?: Partial<ReadingProgress>;
        })
      : null;

    const cloudPrefsClean = {
      ...((cloudProfile?.preferences ?? {}) as Record<string, unknown>),
    };
    const cloudLegacyGoal = cloudPrefsClean.dailyVerseGoal;
    delete cloudPrefsClean.dailyVerseGoal;

    const mergedPreferences: UserPreferences = {
      ...localState.preferences,
      ...(cloudPrefsClean as Partial<UserPreferences>),
      theme: sanitizeTheme(cloudProfile?.preferences?.theme, localState.preferences.theme),
      script: sanitizeScript(cloudProfile?.preferences?.script, localState.preferences.script),
      layout: sanitizeLayout(cloudProfile?.preferences?.layout, localState.preferences.layout),
      dailyGoalTarget: Number(
        cloudProfile?.preferences?.dailyGoalTarget ??
          cloudLegacyGoal ??
          localState.preferences.dailyGoalTarget,
      ) || localState.preferences.dailyGoalTarget,
      translationIds: sanitizeTranslationIds(
        cloudProfile?.preferences?.translationIds ?? localState.preferences.translationIds,
      ),
      dailyGoalUnit: sanitizeGoalUnit(
        cloudProfile?.preferences?.dailyGoalUnit,
        localState.preferences.dailyGoalUnit,
      ),
      bookmarkFolders: sanitizeBookmarkFolders(
        cloudProfile?.preferences?.bookmarkFolders?.length
          ? cloudProfile.preferences.bookmarkFolders
          : localState.preferences.bookmarkFolders,
      ),
      pinnedVerses: sanitizePinnedVerses(
        cloudProfile?.preferences?.pinnedVerses?.length
          ? cloudProfile.preferences.pinnedVerses
          : localState.preferences.pinnedVerses,
      ),
      telemetryOptOut: Boolean(
        cloudProfile?.preferences?.telemetryOptOut ?? localState.preferences.telemetryOptOut,
      ),
      notificationsEnabled: Boolean(
        cloudProfile?.preferences?.notificationsEnabled ??
          localState.preferences.notificationsEnabled,
      ),
      prayerReminderMinutes:
        cloudProfile?.preferences?.prayerReminderMinutes === 0 ||
        cloudProfile?.preferences?.prayerReminderMinutes === 15
          ? cloudProfile.preferences.prayerReminderMinutes
          : cloudProfile?.preferences?.prayerReminderMinutes === 10
            ? 10
            : localState.preferences.prayerReminderMinutes,
      hifzReminderEnabled:
        cloudProfile?.preferences?.hifzReminderEnabled ?? localState.preferences.hifzReminderEnabled,
      membershipTier: sanitizeMembershipTier(
        cloudProfile?.preferences?.membershipTier,
        localState.preferences.membershipTier,
      ),
      membershipStatus: sanitizeMembershipStatus(
        cloudProfile?.preferences?.membershipStatus ?? localState.preferences.membershipStatus,
        sanitizeMembershipTier(
          cloudProfile?.preferences?.membershipTier,
          localState.preferences.membershipTier,
        ),
      ),
      membershipBillingCycle: sanitizeBillingCycle(
        cloudProfile?.preferences?.membershipBillingCycle,
        localState.preferences.membershipBillingCycle,
      ),
      membershipTrialStartedAt: Math.max(
        sanitizeTimestampMs(localState.preferences.membershipTrialStartedAt, 0),
        sanitizeTimestampMs(cloudProfile?.preferences?.membershipTrialStartedAt, 0),
      ),
      membershipTrialEndsAt: Math.max(
        sanitizeTimestampMs(localState.preferences.membershipTrialEndsAt, 0),
        sanitizeTimestampMs(cloudProfile?.preferences?.membershipTrialEndsAt, 0),
      ),
      recitationVoiceEnabled:
        cloudProfile?.preferences?.recitationVoiceEnabled ??
        localState.preferences.recitationVoiceEnabled,
      recitationCaptionsEnabled:
        cloudProfile?.preferences?.recitationCaptionsEnabled ??
        localState.preferences.recitationCaptionsEnabled,
      recitationVoiceName: sanitizeRecitationVoice(
        cloudProfile?.preferences?.recitationVoiceName,
        localState.preferences.recitationVoiceName,
      ),
      recitationFeedbackLanguage: sanitizeRecitationLanguage(
        cloudProfile?.preferences?.recitationFeedbackLanguage,
        localState.preferences.recitationFeedbackLanguage,
      ),
      recitationPace: sanitizeRecitationPace(
        cloudProfile?.preferences?.recitationPace,
        localState.preferences.recitationPace ?? 'tadwir',
      ),
      prayerChimeEnabled:
        cloudProfile?.preferences?.prayerChimeEnabled ??
        Boolean(localState.preferences.prayerChimeEnabled),
      mercifulConsistencyEnabled:
        cloudProfile?.preferences?.mercifulConsistencyEnabled ??
        localState.preferences.mercifulConsistencyEnabled ??
        true,
      hijriOffsetDays: sanitizeHijriOffsetDays(
        cloudProfile?.preferences?.hijriOffsetDays ?? localState.preferences.hijriOffsetDays,
      ),
      autoNightMode: Boolean(
        cloudProfile?.preferences?.autoNightMode ?? localState.preferences.autoNightMode,
      ),
      elderComfort: Boolean(
        cloudProfile?.preferences?.elderComfort ?? localState.preferences.elderComfort,
      ),
      customIslamicEvents: mergeCustomIslamicEvents(
        cloudProfile?.preferences?.customIslamicEvents,
        localState.preferences.customIslamicEvents,
      ),
      disabledEventReminders: sanitizeDisabledEventReminders(
        cloudProfile?.preferences?.disabledEventReminders ??
          localState.preferences.disabledEventReminders,
      ),
      prayerOffsets: {
        ...localState.preferences.prayerOffsets,
        ...(cloudProfile?.preferences?.prayerOffsets ?? {}),
      },
      location: sanitizeLocation(
        cloudProfile?.preferences?.location ?? localState.preferences.location,
        localState.preferences.location,
      ),
      locationConfirmed:
        typeof cloudProfile?.preferences?.locationConfirmed === 'boolean'
          ? cloudProfile.preferences.locationConfirmed ||
            Boolean(localState.preferences.locationConfirmed)
          : Boolean(
              localState.preferences.locationConfirmed ||
                (cloudProfile?.preferences?.location?.name &&
                  cloudProfile.preferences.location.name !== 'Makkah'),
            ),
    };

    const cp = cloudProfile?.progress;
    const lp = localState.progress;
    const todayRecDate = getTodayDateKey();
    const localRecCountToday = lp.lastAiRecitationDate === todayRecDate ? lp.aiRecitationCount || 0 : 0;
    const cloudRecCountToday = cp?.lastAiRecitationDate === todayRecDate ? cp?.aiRecitationCount || 0 : 0;
    const mergedRecCountToday = Math.max(localRecCountToday, cloudRecCountToday);

    const localScholarToday = lp.lastAiScholarDate === todayRecDate ? lp.aiScholarCount || 0 : 0;
    const cloudScholarToday = cp?.lastAiScholarDate === todayRecDate ? cp?.aiScholarCount || 0 : 0;
    const mergedScholarToday = Math.max(localScholarToday, cloudScholarToday);

    const localVoiceToday =
      lp.lastAiRecitationVoiceDate === todayRecDate ? lp.aiRecitationVoiceCount || 0 : 0;
    const cloudVoiceToday =
      cp?.lastAiRecitationVoiceDate === todayRecDate ? cp?.aiRecitationVoiceCount || 0 : 0;
    const mergedVoiceToday = Math.max(localVoiceToday, cloudVoiceToday);

    const localSalah = sanitizeDailySalahLogs(lp.dailySalahLogs);
    const cloudSalah = sanitizeDailySalahLogs(cp?.dailySalahLogs);
    const salahDateKeys = Array.from(
      new Set([...Object.keys(localSalah), ...Object.keys(cloudSalah)]),
    )
      .sort()
      .slice(-14);
    const mergedSalahLogs: Record<string, DailySalahRecord> = {};
    for (const dk of salahDateKeys) {
      const a = localSalah[dk];
      const b = cloudSalah[dk];
      const prayers = { ...{ fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false } };
      for (const pk of SALAH_PRAYER_KEYS) {
        prayers[pk] = Boolean(a?.prayers?.[pk] || b?.prayers?.[pk]);
      }
      mergedSalahLogs[dk] = {
        dateKey: dk,
        prayers,
        sunnahCount: Math.max(a?.sunnahCount ?? 0, b?.sunnahCount ?? 0),
      };
    }

    const mistakeMap = new Map<string, RecitationMistakeEntry>();
    for (const item of [
      ...sanitizeRecitationMistakeLog(cp?.recitationMistakeLog),
      ...sanitizeRecitationMistakeLog(lp.recitationMistakeLog),
    ]) {
      mistakeMap.set(item.id, item);
    }
    const mergedMistakes = Array.from(mistakeMap.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 30);

    const mergedGraceDates = sanitizeGraceDates([
      ...(lp.graceDates ?? []),
      ...(cp?.graceDates ?? []),
    ]);

    const localFasting = sanitizeFastingLog(lp.fastingLog);
    const cloudFasting = sanitizeFastingLog(cp?.fastingLog);
    const mergedFasting = sanitizeFastingLog({ ...localFasting, ...cloudFasting });

    const localQada = sanitizeQadaCounts(lp.qadaCounts);
    const cloudQada = sanitizeQadaCounts(cp?.qadaCounts);
    const mergedQada: QadaCounts = {
      fajr: cp?.qadaCounts ? cloudQada.fajr : localQada.fajr,
      dhuhr: cp?.qadaCounts ? cloudQada.dhuhr : localQada.dhuhr,
      asr: cp?.qadaCounts ? cloudQada.asr : localQada.asr,
      maghrib: cp?.qadaCounts ? cloudQada.maghrib : localQada.maghrib,
      isha: cp?.qadaCounts ? cloudQada.isha : localQada.isha,
      fasts: cp?.qadaCounts ? cloudQada.fasts : localQada.fasts,
    };

    const localJumuah = sanitizeJumuahCheck(lp.jumuahCheck);
    const cloudJumuah = sanitizeJumuahCheck(cp?.jumuahCheck);
    let mergedJumuah: JumuahChecklistState | undefined;
    if (localJumuah && cloudJumuah) {
      if (localJumuah.weekKey === cloudJumuah.weekKey) {
        mergedJumuah = {
          weekKey: localJumuah.weekKey,
          completedIds: Array.from(
            new Set([...localJumuah.completedIds, ...cloudJumuah.completedIds]),
          ).slice(0, 16),
        };
      } else {
        mergedJumuah = localJumuah.weekKey > cloudJumuah.weekKey ? localJumuah : cloudJumuah;
      }
    } else {
      mergedJumuah = cloudJumuah ?? localJumuah;
    }

    const mergedProgress: ReadingProgress = {
      currentStreak: Math.max(lp.currentStreak, cp?.currentStreak ?? 0),
      longestStreak: Math.max(lp.longestStreak, cp?.longestStreak ?? 0),
      lastReadDate:
        (cp?.lastReadDate ?? '') > lp.lastReadDate ? (cp?.lastReadDate ?? lp.lastReadDate) : lp.lastReadDate,
      todayVersesRead: Math.max(lp.todayVersesRead, cp?.todayVersesRead ?? 0),
      todayPagesRead: Math.max(lp.todayPagesRead || 0, cp?.todayPagesRead ?? 0),
      todayMinutesRead: Math.max(lp.todayMinutesRead || 0, cp?.todayMinutesRead ?? 0),
      recentReadDates: Array.from(
        new Set([...(lp.recentReadDates ?? []), ...(cp?.recentReadDates ?? [])]),
      )
        .sort()
        .slice(-14),
      lastSurahNumber: cp?.lastSurahNumber ?? lp.lastSurahNumber,
      lastAyahNumber: cp?.lastAyahNumber ?? lp.lastAyahNumber,
      completedJuz: Array.from(
        new Set([...(lp.completedJuz ?? []), ...(cp?.completedJuz ?? [])]),
      ).sort((a, b) => a - b),
      masteredNameIds: Array.from(
        new Set([...(lp.masteredNameIds ?? []), ...(cp?.masteredNameIds ?? [])]),
      ).sort((a, b) => a - b),
      aiRecitationCount: mergedRecCountToday,
      lastAiRecitationDate:
        mergedRecCountToday > 0
          ? todayRecDate
          : (cp?.lastAiRecitationDate ?? lp.lastAiRecitationDate ?? ''),
      aiScholarCount: mergedScholarToday,
      lastAiScholarDate:
        mergedScholarToday > 0
          ? todayRecDate
          : (cp?.lastAiScholarDate ?? lp.lastAiScholarDate ?? ''),
      aiRecitationVoiceCount: mergedVoiceToday,
      lastAiRecitationVoiceDate:
        mergedVoiceToday > 0
          ? todayRecDate
          : (cp?.lastAiRecitationVoiceDate ?? lp.lastAiRecitationVoiceDate ?? ''),
      dailySalahLogs: mergedSalahLogs,
      recitationMistakeLog: mergedMistakes,
      graceDates: mergedGraceDates,
      totalHasanatEstimate: Math.max(
        lp.totalHasanatEstimate ?? 0,
        cp?.totalHasanatEstimate ?? 0,
      ),
      fastingLog: mergedFasting,
      qadaCounts: mergedQada,
      ...(mergedJumuah ? { jumuahCheck: mergedJumuah } : {}),
    };

    // Merge bookmarks by safe ID
    const bookmarkMap = new Map<string, BookmarkItem>();
    for (const b of localState.bookmarks) {
      bookmarkMap.set(toSafeFirestoreId(b.id), { ...b, id: toSafeFirestoreId(b.id) });
    }
    const cloudBookmarkIds = getOrCreateIdSet(knownCloudBookmarkIdsByUid, uid);
    cloudBookmarkIds.clear();
    bookmarksSnap.forEach((docSnap) => {
      cloudBookmarkIds.add(docSnap.id);
      bookmarkMap.set(docSnap.id, mapBookmarkDoc(docSnap));
    });

    // Merge Hifz cards with deterministic (lastReviewedAt, repetitions) dominance
    const hifzMap = new Map<string, HifzCard>();
    for (const c of localState.hifzCards) {
      hifzMap.set(toSafeFirestoreId(c.id), { ...c, id: toSafeFirestoreId(c.id) });
    }
    const cloudHifzIds = getOrCreateIdSet(knownCloudHifzIdsByUid, uid);
    cloudHifzIds.clear();
    const hifzWriteBackIds = new Set<string>();
    hifzSnap.forEach((docSnap) => {
      cloudHifzIds.add(docSnap.id);
      const localCard = hifzMap.get(docSnap.id);
      const cloudCard = mapHifzDoc(docSnap, localCard);
      const { winner, shouldWriteBackToCloud } = mergeHifzCardDeterministic(localCard, cloudCard);
      if (winner) {
        hifzMap.set(docSnap.id, winner);
        if (shouldWriteBackToCloud) {
          hifzWriteBackIds.add(docSnap.id);
        }
      }
    });

    // Merge reflection notes with deterministic updatedAt LWW
    const noteMap = new Map<string, ReflectionNote>();
    for (const n of localState.notes) {
      noteMap.set(toSafeFirestoreId(n.id), { ...n, id: toSafeFirestoreId(n.id) });
    }
    const cloudNoteIds = getOrCreateIdSet(knownCloudNoteIdsByUid, uid);
    cloudNoteIds.clear();
    const noteWriteBackIds = new Set<string>();
    notesSnap.forEach((docSnap) => {
      cloudNoteIds.add(docSnap.id);
      const localNote = noteMap.get(docSnap.id);
      const cloudNote = mapNoteDoc(docSnap);
      const { winner, shouldWriteBackToCloud } = mergeReflectionNoteDeterministic(
        localNote,
        cloudNote,
      );
      if (winner) {
        noteMap.set(docSnap.id, winner);
        if (shouldWriteBackToCloud) {
          noteWriteBackIds.add(docSnap.id);
        }
      }
    });

    // Merge Dhikr stats via per-device Pn/G-Counter with 8-bucket legacy folding
    const currentDeviceId = getOrCreateCurrentDeviceId();
    const mergedDhikr: Record<string, DailyDhikrStat> = { ...localState.dhikrByDate };
    const cloudDhikrByKey = new Map<string, DailyDhikrStat>();
    dhikrSnap.forEach((docSnap) => {
      const mapped = mapDhikrDoc(docSnap);
      cloudDhikrByKey.set(mapped.dateKey, mapped);
      const localDay = mergedDhikr[mapped.dateKey];
      const mergedDay = mergeDhikrDeviceStats(localDay, mapped, currentDeviceId);
      if (mergedDay) {
        mergedDhikr[mapped.dateKey] = mergedDay;
      }
    });

    const prunedDhikr = pruneDhikrByDate(mergedDhikr, DHIKR_MAX_LOCAL_DAYS);

    // Build chunked writeBatch operations for profile + missing local guest items
    const batchOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    const userRef = doc(db, 'users', uid);
    const { profileFields, signature } = buildCleanProfileData(mergedPreferences, mergedProgress);

    let profileNeedsWrite = !profileSnap.exists();
    if (profileSnap.exists()) {
      const rawExisting = profileSnap.data() as Record<string, unknown>;
      const existingSig = JSON.stringify({
        displayName: String(rawExisting.displayName ?? ''),
        photoURL: String(rawExisting.photoURL ?? ''),
        preferences: rawExisting.preferences ?? {},
        progress: rawExisting.progress ?? {},
        ...(rawExisting.email ? { email: String(rawExisting.email) } : {}),
      });
      profileNeedsWrite = existingSig !== signature;
    }

    if (profileNeedsWrite) {
      if (!profileSnap.exists()) {
        batchOps.push((batch) => {
          batch.set(userRef, {
            uid,
            ...profileFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      } else {
        batchOps.push((batch) => {
          batch.update(userRef, {
            ...profileFields,
            updatedAt: serverTimestamp(),
          });
        });
      }
    }

    for (const b of bookmarkMap.values()) {
      if (cloudBookmarkIds.has(b.id)) continue;
      const ref = doc(db, 'users', uid, 'bookmarks', b.id);
      if (bookmarksHasMore) {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          cloudBookmarkIds.add(b.id);
          bookmarkMap.set(b.id, mapBookmarkDoc(snap as QueryDocumentSnapshot<DocumentData>));
          continue;
        }
      }
      cloudBookmarkIds.add(b.id);
      batchOps.push((batch) => {
        batch.set(ref, buildBookmarkPayload(uid, b.id, b));
      });
    }

    for (const c of hifzMap.values()) {
      const isExistingCloud = cloudHifzIds.has(c.id);
      if (isExistingCloud && !hifzWriteBackIds.has(c.id)) continue;
      const ref = doc(db, 'users', uid, 'hifzCards', c.id);
      let existsOnCloud = isExistingCloud;
      if (!isExistingCloud && hifzHasMore) {
        const snap = await getDoc(ref);
        existsOnCloud = snap.exists();
      }
      cloudHifzIds.add(c.id);
      const updateFields = buildHifzUpdateFields(c);
      if (existsOnCloud) {
        batchOps.push((batch) => {
          batch.update(ref, { ...updateFields, updatedAt: serverTimestamp() });
        });
      } else {
        batchOps.push((batch) => {
          batch.set(ref, {
            id: c.id,
            ownerId: uid,
            ...updateFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      }
    }

    for (const n of noteMap.values()) {
      const isExistingCloud = cloudNoteIds.has(n.id);
      if (isExistingCloud && !noteWriteBackIds.has(n.id)) continue;
      const ref = doc(db, 'users', uid, 'notes', n.id);
      let existsOnCloud = isExistingCloud;
      if (!isExistingCloud && notesHasMore) {
        const snap = await getDoc(ref);
        existsOnCloud = snap.exists();
      }
      cloudNoteIds.add(n.id);
      const updateFields = buildNoteUpdateFields(n);
      if (existsOnCloud) {
        batchOps.push((batch) => {
          batch.update(ref, { ...updateFields, updatedAt: serverTimestamp() });
        });
      } else {
        batchOps.push((batch) => {
          batch.set(ref, {
            id: n.id,
            ownerId: uid,
            ...updateFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      }
    }

    // Multi-day offline write-back for all dirty dhikrByDate keys in the sync window
    for (const [dk, dayStat] of Object.entries(prunedDhikr)) {
      const cloudDay = cloudDhikrByKey.get(dk);
      const needsDhikrSync =
        !cloudDay ||
        JSON.stringify({
          totalCount: cloudDay.totalCount,
          countsByPreset: cloudDay.countsByPreset,
          completedAdhkarIds: cloudDay.completedAdhkarIds,
          countsByDeviceAndPreset: cloudDay.countsByDeviceAndPreset ?? null,
        }) !==
          JSON.stringify({
            totalCount: dayStat.totalCount,
            countsByPreset: dayStat.countsByPreset,
            completedAdhkarIds: dayStat.completedAdhkarIds,
            countsByDeviceAndPreset: dayStat.countsByDeviceAndPreset ?? null,
          });
      if (needsDhikrSync) {
        const dhikrRef = doc(db, 'users', uid, 'dhikrStats', dk);
        batchOps.push((batch) => {
          batch.set(dhikrRef, buildDhikrDocPayload(uid, dayStat), { merge: true });
        });
      }
    }

    await commitBatchedMutations(batchOps);
    knownProfileCreatedUids.add(uid);
    lastSyncedProfileSigByUid.set(uid, signature);

    const merged: LocalAppState = {
      preferences: mergedPreferences,
      progress: mergedProgress,
      bookmarks: Array.from(bookmarkMap.values()).sort((a, b) => b.createdAt - a.createdAt),
      hifzCards: Array.from(hifzMap.values()).sort((a, b) => a.nextReviewAt - b.nextReviewAt),
      notes: Array.from(noteMap.values()).sort((a, b) => b.updatedAt - a.updatedAt),
      dhikrByDate: prunedDhikr,
      updatedAt: Date.now(),
    };

    saveLocalState(merged);
    return merged;
  } catch (error) {
    if (isInternalAssertionFirestoreError(error)) {
      markFirestoreDegraded();
      throw new Error('Cloud sync paused while reconnecting. Using local library on this device.');
    }
    if (isOfflineOrUnavailableFirestoreError(error)) {
      throw new Error('Cloud sync paused while unreachable. Using local library on this device.');
    }
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

const CURRENT_DEVICE_ID_KEY = 'nimat_device_id_v1';
const CURRENT_DEVICE_NAME_KEY = 'nimat_device_name_v1';

export function getOrCreateCurrentDeviceId(): string {
  if (typeof window === 'undefined') return 'device_server_01';
  try {
    const existing = localStorage.getItem(CURRENT_DEVICE_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const generated = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(CURRENT_DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

export function getStoredCurrentDeviceName(): string {
  const platform = getRuntimePlatform();
  const fallback =
    platform === 'android'
      ? 'Android Phone'
      : platform === 'ios'
        ? 'iPhone / iPad'
        : platform === 'desktop'
          ? 'Nimat Desktop'
          : 'Web Browser';
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = localStorage.getItem(CURRENT_DEVICE_NAME_KEY);
    if (stored && stored.trim().length > 0) return stored.trim().slice(0, 60);
  } catch {
    // Ignore storage errors
  }
  return fallback;
}

export function setStoredCurrentDeviceName(name: string): string {
  const clean = name.trim().slice(0, 60) || getStoredCurrentDeviceName();
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(CURRENT_DEVICE_NAME_KEY, clean);
    } catch {
      // Ignore storage errors
    }
  }
  return clean;
}

export function detectCurrentPlatformTier(): PlatformTier {
  const runtime = getRuntimePlatform();
  if (runtime === 'android') return 'android';
  if (runtime === 'ios') return 'ios';
  if (runtime === 'desktop') {
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent.toLowerCase();
      if (ua.includes('mac')) return 'desktop_mac';
      if (ua.includes('linux')) return 'desktop_linux';
    }
    return 'desktop_win';
  }
  return 'web_pwa';
}

export function buildLocalCurrentDeviceRecord(
  uid: string | null,
  overrides?: {
    deviceName?: string;
    syncCategories?: Partial<Record<SyncCategoryKey, boolean>>;
    connectionState?: SyncConnectionState;
  },
): LinkedDeviceRecord {
  const tier = detectCurrentPlatformTier();
  const now = Date.now();
  const baseCategories = getDefaultSyncCategoriesForTier(tier);
  return {
    id: getOrCreateCurrentDeviceId(),
    ownerId: uid ?? 'local',
    deviceName: (overrides?.deviceName ?? getStoredCurrentDeviceName()).slice(0, 60),
    platformTier: tier,
    appVersion: APP_VERSION.slice(0, 32),
    syncTransport: 'cloud_firestore',
    pairingMode: 'account',
    connectionState:
      overrides?.connectionState ??
      (isFirestoreDegraded()
        ? 'degraded_firestore'
        : uid
          ? typeof navigator !== 'undefined' && navigator.onLine === false
            ? 'synced_cached'
            : 'connected_live'
          : 'standalone_offline'),
    capabilities: getDefaultCapabilitiesForTier(tier),
    syncCategories: {
      ...baseCategories,
      ...(overrides?.syncCategories ?? {}),
    },
    revoked: false,
    lastSyncedAt: now,
    createdAt: now,
    updatedAt: now,
  };
}

function toMillisSafe(val: unknown, fallback: number): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val) {
    const fn = (val as { toMillis?: unknown }).toMillis;
    if (typeof fn === 'function') {
      try {
        return Number((val as Timestamp).toMillis()) || fallback;
      } catch {
        return fallback;
      }
    }
  }
  return fallback;
}

function mapLinkedDeviceDoc(docSnap: QueryDocumentSnapshot<DocumentData>): LinkedDeviceRecord {
  const raw = docSnap.data();
  const tier = (
    typeof raw.platformTier === 'string' ? raw.platformTier : 'web_pwa'
  ) as PlatformTier;
  const now = Date.now();
  const defaultCats = getDefaultSyncCategoriesForTier(tier);
  const rawCats =
    raw.syncCategories && typeof raw.syncCategories === 'object' && !Array.isArray(raw.syncCategories)
      ? (raw.syncCategories as Record<string, unknown>)
      : {};
  const syncCategories: Record<SyncCategoryKey, boolean> = {
    prayerSchedule:
      typeof rawCats.prayerSchedule === 'boolean'
        ? rawCats.prayerSchedule
        : defaultCats.prayerSchedule,
    tasbeehAndAdhkar:
      typeof rawCats.tasbeehAndAdhkar === 'boolean'
        ? rawCats.tasbeehAndAdhkar
        : defaultCats.tasbeehAndAdhkar,
    salahAndFastingLogs:
      typeof rawCats.salahAndFastingLogs === 'boolean'
        ? rawCats.salahAndFastingLogs
        : defaultCats.salahAndFastingLogs,
    quranPosition:
      typeof rawCats.quranPosition === 'boolean' ? rawCats.quranPosition : defaultCats.quranPosition,
    hifzAndBookmarks:
      typeof rawCats.hifzAndBookmarks === 'boolean'
        ? rawCats.hifzAndBookmarks
        : defaultCats.hifzAndBookmarks,
    preferencesAndTheme:
      typeof rawCats.preferencesAndTheme === 'boolean'
        ? rawCats.preferencesAndTheme
        : defaultCats.preferencesAndTheme,
    tvScheduleBoard:
      typeof rawCats.tvScheduleBoard === 'boolean'
        ? rawCats.tvScheduleBoard
        : defaultCats.tvScheduleBoard,
  };

  return {
    id: docSnap.id,
    ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : '',
    deviceName:
      typeof raw.deviceName === 'string' && raw.deviceName.trim()
        ? raw.deviceName.trim().slice(0, 60)
        : 'Linked Device',
    platformTier: tier,
    appVersion: typeof raw.appVersion === 'string' ? raw.appVersion.slice(0, 32) : '1.0.0',
    syncTransport: (typeof raw.syncTransport === 'string'
      ? raw.syncTransport
      : 'cloud_firestore') as SyncTransport,
    pairingMode: (typeof raw.pairingMode === 'string' ? raw.pairingMode : 'account') as
      | 'account'
      | 'tethered'
      | 'household_tv'
      | 'masjid_tv',
    connectionState: (typeof raw.connectionState === 'string'
      ? raw.connectionState
      : 'synced_cached') as SyncConnectionState,
    capabilities: Array.isArray(raw.capabilities)
      ? raw.capabilities.filter((c): c is DeviceCapability => typeof c === 'string').slice(0, 12)
      : getDefaultCapabilitiesForTier(tier),
    syncCategories,
    ...(typeof raw.hostDeviceId === 'string' ? { hostDeviceId: raw.hostDeviceId } : {}),
    ...(typeof raw.scheduleId === 'string' ? { scheduleId: raw.scheduleId } : {}),
    ...(typeof raw.channelId === 'string' ? { channelId: raw.channelId } : {}),
    revoked: raw.revoked === true,
    lastSyncedAt: typeof raw.lastSyncedAt === 'number' ? raw.lastSyncedAt : now,
    createdAt: toMillisSafe(raw.createdAt, now),
    updatedAt: toMillisSafe(raw.updatedAt, now),
  };
}

export async function listLinkedDevicesCloud(uid: string): Promise<LinkedDeviceRecord[]> {
  if (!uid || isFirestoreDegraded()) return [];
  const path = `users/${uid}/devices`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'devices'), orderBy('updatedAt', 'desc'), limit(20)),
    );
    return snap.docs.map(mapLinkedDeviceDoc);
  } catch (error) {
    if (isOfflineOrUnavailableFirestoreError(error) || isInternalAssertionFirestoreError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertLinkedDeviceCloud(
  uid: string,
  record: LinkedDeviceRecord,
): Promise<void> {
  if (!uid || isFirestoreDegraded()) return;
  const safeId = toSafeFirestoreId(record.id);
  const path = `users/${uid}/devices/${safeId}`;
  const ref = doc(db, 'users', uid, 'devices', safeId);
  try {
    const existing = await getDoc(ref);
    const basePayload = {
      id: safeId,
      ownerId: uid,
      deviceName: record.deviceName.trim().slice(0, 60) || 'Nimat Device',
      platformTier: record.platformTier,
      appVersion: record.appVersion.slice(0, 32),
      syncTransport: record.syncTransport,
      pairingMode: record.pairingMode,
      connectionState: record.connectionState,
      capabilities: record.capabilities.slice(0, 12),
      syncCategories: record.syncCategories,
      ...(record.hostDeviceId ? { hostDeviceId: record.hostDeviceId.slice(0, 64) } : {}),
      ...(record.scheduleId ? { scheduleId: record.scheduleId.slice(0, 64) } : {}),
      ...(record.channelId ? { channelId: record.channelId.slice(0, 64) } : {}),
      revoked: Boolean(record.revoked),
      lastSyncedAt: Math.max(0, Math.floor(record.lastSyncedAt)),
      updatedAt: serverTimestamp(),
    };
    if (!existing.exists()) {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, basePayload);
    }
  } catch (error) {
    if (isOfflineOrUnavailableFirestoreError(error) || isInternalAssertionFirestoreError(error)) {
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteLinkedDeviceCloud(uid: string, deviceId: string): Promise<void> {
  if (!uid || isFirestoreDegraded()) return;
  const safeId = toSafeFirestoreId(deviceId);
  const path = `users/${uid}/devices/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'devices', safeId));
  } catch (error) {
    if (isOfflineOrUnavailableFirestoreError(error) || isInternalAssertionFirestoreError(error)) {
      return;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
