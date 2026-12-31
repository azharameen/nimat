import { GLOBAL_CITIES } from '../data/islamicKnowledge';
import { DEFAULT_THEME_ID, VALID_THEMES } from '../data/themes';
import type {
  BillingCycle,
  BookmarkFolder,
  CityLocation,
  DailyGoalUnit,
  DailySalahRecord,
  FardDutiesAlerts,
  FastingCategory,
  FastingEntry,
  JumuahChecklistState,
  MembershipStatus,
  MembershipTier,
  PerPrayerAlerts,
  PersonalProfile,
  PinnedVerse,
  PrayerMethodKey,
  PrayerSoundMode,
  QadaCounts,
  QadaKey,
  ReadingLayout,
  ReadingProgress,
  ReadingScript,
  RecitationFeedbackLanguage,
  RecitationMistakeEntry,
  RecitationPace,
  RecitationVoiceName,
  ReciterId,
  ReminderCategoryPrefs,
  SalahPrayerKey,
  ThemeMode,
  UserPreferences,
} from '../types/app';
import {
  sanitizeCustomIslamicEvents,
  sanitizeDisabledEventReminders,
} from './islamicEventSanitizers';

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
export const SALAH_PRAYER_KEYS: ReadonlyArray<SalahPrayerKey> = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];

const VALID_FASTING_CATEGORIES: ReadonlySet<string> = new Set<FastingCategory>([
  'ramadan',
  'mon_thu',
  'white_days',
  'qada',
  'voluntary',
]);

const QADA_KEYS: ReadonlyArray<QadaKey> = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'fasts'];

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

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export const DEFAULT_QADA_COUNTS: QadaCounts = {
  fajr: 0,
  dhuhr: 0,
  asr: 0,
  maghrib: 0,
  isha: 0,
  fasts: 0,
};

export const DEFAULT_PER_PRAYER_ALERTS: PerPrayerAlerts = {
  fajr: true,
  dhuhr: true,
  asr: true,
  maghrib: true,
  isha: true,
};

export const DEFAULT_FARD_DUTIES_ALERTS: FardDutiesAlerts = {
  jumuahFard: true,
  ramadanSuhoorIftar: true,
  zakatHawl: true,
  qadaNudge: false,
};

export const DEFAULT_SYNCED_REMINDER_CATEGORIES: Required<ReminderCategoryPrefs> = {
  sunnahFasts: true,
  suhoorIftarVoluntary: true,
  jumuah: true,
  jumuahKahfAndHour: true,
  dailyAdhkar: false,
  tahajjud: false,
  bedtimeWindDown: true,
  allCalendarEvents: true,
  quranDailyGoal: false,
  historicalMilestones: false,
};

const VALID_PRAYER_SOUND_MODES: ReadonlySet<string> = new Set<PrayerSoundMode>([
  'system',
  'chime',
  'adhan',
  'silent',
]);

export function sanitizePrayerSoundMode(
  value: unknown,
  legacyPrayerChimeEnabled?: unknown,
  fallback: PrayerSoundMode = 'chime',
): PrayerSoundMode {
  if (typeof value === 'string' && VALID_PRAYER_SOUND_MODES.has(value)) {
    return value as PrayerSoundMode;
  }
  if (legacyPrayerChimeEnabled === true) return 'chime';
  if (legacyPrayerChimeEnabled === false) return 'system';
  return fallback;
}

export function sanitizePerPrayerAlerts(value: unknown): PerPrayerAlerts {
  const out: PerPrayerAlerts = { ...DEFAULT_PER_PRAYER_ALERTS };
  if (!value || typeof value !== 'object') return out;
  const raw = value as Partial<Record<SalahPrayerKey, unknown>>;
  for (const key of SALAH_PRAYER_KEYS) {
    if (typeof raw[key] === 'boolean') {
      out[key] = raw[key];
    }
  }
  return out;
}

export const DEFAULT_PRAYER_OFFSETS: Record<SalahPrayerKey, number> = {
  fajr: 0,
  dhuhr: 0,
  asr: 0,
  maghrib: 0,
  isha: 0,
};

export function sanitizePrayerOffsets(value: unknown): Record<SalahPrayerKey, number> {
  const out: Record<SalahPrayerKey, number> = { ...DEFAULT_PRAYER_OFFSETS };
  if (!value || typeof value !== 'object') return out;
  const raw = value as Partial<Record<SalahPrayerKey, unknown>>;
  for (const key of SALAH_PRAYER_KEYS) {
    const n = Number(raw[key]);
    if (Number.isFinite(n)) {
      out[key] = Math.max(-60, Math.min(60, Math.round(n)));
    }
  }
  return out;
}

export function sanitizeFardDutiesAlerts(value: unknown): FardDutiesAlerts {
  const out: FardDutiesAlerts = { ...DEFAULT_FARD_DUTIES_ALERTS };
  if (!value || typeof value !== 'object') return out;
  const raw = value as Partial<Record<keyof FardDutiesAlerts, unknown>>;
  if (typeof raw.jumuahFard === 'boolean') out.jumuahFard = raw.jumuahFard;
  if (typeof raw.ramadanSuhoorIftar === 'boolean') out.ramadanSuhoorIftar = raw.ramadanSuhoorIftar;
  if (typeof raw.zakatHawl === 'boolean') out.zakatHawl = raw.zakatHawl;
  if (typeof raw.qadaNudge === 'boolean') out.qadaNudge = raw.qadaNudge;
  return out;
}

export function sanitizeReminderCategories(value: unknown): Required<ReminderCategoryPrefs> {
  const out: Required<ReminderCategoryPrefs> = { ...DEFAULT_SYNCED_REMINDER_CATEGORIES };
  if (!value || typeof value !== 'object') return out;
  const raw = value as Partial<Record<keyof ReminderCategoryPrefs, unknown>>;
  for (const key of Object.keys(DEFAULT_SYNCED_REMINDER_CATEGORIES) as Array<
    keyof ReminderCategoryPrefs
  >) {
    if (typeof raw[key] === 'boolean') {
      out[key] = raw[key];
    }
  }
  return out;
}

export function sanitizeTheme(value: unknown, fallback: ThemeMode = DEFAULT_THEME_ID): ThemeMode {
  return typeof value === 'string' && VALID_THEMES.has(value) ? (value as ThemeMode) : fallback;
}

export function sanitizeScript(value: unknown, fallback: ReadingScript = 'uthmani'): ReadingScript {
  return typeof value === 'string' && VALID_SCRIPTS.has(value) ? (value as ReadingScript) : fallback;
}

export function sanitizeLayout(value: unknown, fallback: ReadingLayout = 'verseByVerse'): ReadingLayout {
  return typeof value === 'string' && VALID_LAYOUTS.has(value) ? (value as ReadingLayout) : fallback;
}

export function sanitizeGoalUnit(value: unknown, fallback: DailyGoalUnit = 'verses'): DailyGoalUnit {
  return typeof value === 'string' && VALID_GOAL_UNITS.has(value) ? (value as DailyGoalUnit) : fallback;
}

export function sanitizeMembershipTier(value: unknown, fallback: MembershipTier = 'free'): MembershipTier {
  return typeof value === 'string' && VALID_MEMBERSHIP_TIERS.has(value)
    ? (value as MembershipTier)
    : fallback;
}

export function sanitizeMembershipStatus(
  value: unknown,
  fallbackTier: MembershipTier = 'free',
): MembershipStatus {
  if (typeof value === 'string' && VALID_MEMBERSHIP_STATUSES.has(value)) {
    return value as MembershipStatus;
  }
  return fallbackTier === 'premium' ? 'preview' : 'free';
}

export function sanitizeBillingCycle(value: unknown, fallback: BillingCycle = 'annual'): BillingCycle {
  return typeof value === 'string' && VALID_BILLING_CYCLES.has(value)
    ? (value as BillingCycle)
    : fallback;
}

export function sanitizeTimestampMs(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : fallback;
}

export function sanitizeRecitationVoice(
  value: unknown,
  fallback: RecitationVoiceName = 'Kore',
): RecitationVoiceName {
  return typeof value === 'string' && VALID_RECITATION_VOICES.has(value)
    ? (value as RecitationVoiceName)
    : fallback;
}

export function sanitizeRecitationLanguage(
  value: unknown,
  fallback: RecitationFeedbackLanguage = 'english',
): RecitationFeedbackLanguage {
  return typeof value === 'string' && VALID_RECITATION_LANGS.has(value)
    ? (value as RecitationFeedbackLanguage)
    : fallback;
}

export function sanitizeRecitationPace(
  value: unknown,
  fallback: RecitationPace = 'tadwir',
): RecitationPace {
  return typeof value === 'string' && VALID_RECITATION_PACES.has(value)
    ? (value as RecitationPace)
    : fallback;
}

export function sanitizeDailySalahLogs(value: unknown): Record<string, DailySalahRecord> {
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

export function sanitizeRecitationMistakeLog(value: unknown): RecitationMistakeEntry[] {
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

export function sanitizeGraceDates(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(value.filter((d): d is string => typeof d === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d))),
  )
    .sort()
    .slice(-14);
}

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

export function sanitizeTranslationIds(value: unknown): number[] {
  if (!Array.isArray(value)) return [20];
  const valid = Array.from(
    new Set(value.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0 && n < 2000)),
  ).slice(0, 3);
  return valid.length > 0 ? valid : [20];
}

export function sanitizeBookmarkFolders(value: unknown): BookmarkFolder[] {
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

export function sanitizePinnedVerses(value: unknown): PinnedVerse[] {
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

export function toSafeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return SAFE_ID_REGEX.test(cleaned) && cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

export function sanitizeLocation(rawLoc: unknown, fallback: CityLocation): CityLocation {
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

export const PERSONAL_PROFILE_NAME_MAX_LEN = 60;
export const TIME_OF_DAY_HHMM_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export const DEFAULT_PERSONAL_PROFILE: PersonalProfile = {
  preferredName: '',
  wakeTime: '05:30',
  sleepTime: '22:30',
  heightCm: 170,
  weightKg: 70,
  age: 30,
  gender: 'unspecified',
  activityLevel: 'moderate',
  setupCompletedAt: 0,
  welcomeDismissedAt: 0,
  updatedAt: 0,
};

export function sanitizePreferredName(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, PERSONAL_PROFILE_NAME_MAX_LEN);
}

export function sanitizeTimeOfDayHHMM(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return TIME_OF_DAY_HHMM_REGEX.test(trimmed) ? trimmed : fallback;
}

export function parseTimeOfDayMinutes(value: string | undefined, fallbackMinutes: number): number {
  if (!value || !TIME_OF_DAY_HHMM_REGEX.test(value.trim())) return fallbackMinutes;
  const [h, m] = value.trim().split(':').map(Number);
  return h * 60 + m;
}

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function sanitizePersonalProfile(value: unknown): PersonalProfile {
  if (!value || typeof value !== 'object') {
    return { ...DEFAULT_PERSONAL_PROFILE };
  }
  const raw = value as Partial<Record<keyof PersonalProfile, unknown>>;
  const gender =
    raw.gender === 'male' || raw.gender === 'female' || raw.gender === 'unspecified'
      ? raw.gender
      : DEFAULT_PERSONAL_PROFILE.gender;
  const activityLevel =
    raw.activityLevel === 'sedentary' ||
    raw.activityLevel === 'light' ||
    raw.activityLevel === 'moderate' ||
    raw.activityLevel === 'active'
      ? raw.activityLevel
      : DEFAULT_PERSONAL_PROFILE.activityLevel;

  return {
    preferredName: sanitizePreferredName(raw.preferredName),
    wakeTime: sanitizeTimeOfDayHHMM(raw.wakeTime, DEFAULT_PERSONAL_PROFILE.wakeTime),
    sleepTime: sanitizeTimeOfDayHHMM(raw.sleepTime, DEFAULT_PERSONAL_PROFILE.sleepTime),
    heightCm: clampInt(raw.heightCm, DEFAULT_PERSONAL_PROFILE.heightCm, 50, 250),
    weightKg: clampInt(raw.weightKg, DEFAULT_PERSONAL_PROFILE.weightKg, 20, 300),
    age: clampInt(raw.age, DEFAULT_PERSONAL_PROFILE.age, 5, 120),
    gender,
    activityLevel,
    setupCompletedAt: sanitizeTimestampMs(raw.setupCompletedAt, 0),
    welcomeDismissedAt: sanitizeTimestampMs(raw.welcomeDismissedAt, 0),
    updatedAt: sanitizeTimestampMs(raw.updatedAt, 0),
  };
}

export const USER_DOC_ALLOWED_KEYS: ReadonlySet<string> = new Set([
  'uid',
  'displayName',
  'email',
  'photoURL',
  'preferences',
  'progress',
  'createdAt',
  'updatedAt',
]);

export function findStaleUserDocKeys(rawDoc: Record<string, unknown> | undefined | null): string[] {
  if (!rawDoc || typeof rawDoc !== 'object') return [];
  return Object.keys(rawDoc).filter((key) => !USER_DOC_ALLOWED_KEYS.has(key));
}

export function isFirestoreTimestampLike(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    'toMillis' in value &&
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  );
}

const VALID_RECITERS: ReadonlySet<string> = new Set<ReciterId>([
  'ar.alafasy',
  'ar.abdulbasitmurattal',
  'ar.husary',
  'ar.abdurrahmaansudais',
]);

function clampBoundedInt(raw: unknown, fallback: number, min: number, max: number): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function clampBoundedFloat(raw: unknown, fallback: number, min: number, max: number): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num * 100) / 100));
}

function clampShortString(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().slice(0, maxLen);
  return trimmed || fallback;
}

const VALID_TRIAL_MAX_MS = 7_862_400_000;

export function sanitizeExactPositiveNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : fallback;
  }
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function preserveExistingTrialWindow(
  rawExisting: Record<string, unknown> | undefined | null,
  preferences: UserPreferences,
): UserPreferences {
  const existingPrefs =
    rawExisting && typeof rawExisting.preferences === 'object' && rawExisting.preferences !== null
      ? (rawExisting.preferences as Record<string, unknown>)
      : null;
  if (!existingPrefs) return preferences;
  const rawStarted = existingPrefs.membershipTrialStartedAt;
  if (typeof rawStarted !== 'number' || !Number.isFinite(rawStarted) || rawStarted <= 0) {
    return preferences;
  }
  const rawEnds = existingPrefs.membershipTrialEndsAt;
  const endsValid =
    typeof rawEnds === 'number' &&
    Number.isFinite(rawEnds) &&
    rawEnds >= rawStarted &&
    rawEnds - rawStarted <= VALID_TRIAL_MAX_MS;
  return {
    ...preferences,
    membershipTrialStartedAt: rawStarted,
    membershipTrialEndsAt: endsValid ? rawEnds : rawStarted,
  };
}

export function sanitizeUserPreferencesForSync(preferences: UserPreferences): UserPreferences {
  const raw = preferences as UserPreferences & { dailyVerseGoal?: unknown };
  const resolvedTier = sanitizeMembershipTier(raw.membershipTier, 'free');
  const resolvedGoalTarget = clampBoundedInt(
    raw.dailyGoalTarget ?? raw.dailyVerseGoal,
    10,
    1,
    200,
  );
  const trialStart = sanitizeExactPositiveNumber(raw.membershipTrialStartedAt, 0);
  let trialEnd = sanitizeExactPositiveNumber(raw.membershipTrialEndsAt, 0);
  if (trialStart > 0) {
    if (trialEnd < trialStart) {
      trialEnd = trialStart;
    } else if (trialEnd - trialStart > VALID_TRIAL_MAX_MS) {
      trialEnd = trialStart + VALID_TRIAL_MAX_MS;
    }
  } else {
    trialEnd = 0;
  }

  return {
    theme: sanitizeTheme(raw.theme, DEFAULT_THEME_ID),
    script: sanitizeScript(raw.script, 'uthmani'),
    layout: sanitizeLayout(raw.layout, 'verseByVerse'),
    arabicFontSize: clampBoundedInt(raw.arabicFontSize, 30, 24, 46),
    translationFontSize: clampBoundedInt(raw.translationFontSize, 16, 14, 22),
    translationIds: sanitizeTranslationIds(raw.translationIds),
    showTranslation: raw.showTranslation !== false,
    showTranslationInMushaf: Boolean(raw.showTranslationInMushaf),
    showTransliteration: Boolean(raw.showTransliteration),
    autoScrollAudio: raw.autoScrollAudio !== false,
    wordAudioOnTap: raw.wordAudioOnTap !== false,
    preferredTafsirId: clampBoundedInt(raw.preferredTafsirId, 169, 1, 5000),
    reciter:
      typeof raw.reciter === 'string' && VALID_RECITERS.has(raw.reciter)
        ? raw.reciter
        : 'ar.alafasy',
    playbackSpeed: clampBoundedFloat(raw.playbackSpeed, 1, 0.5, 2.0),
    prayerMethod:
      typeof raw.prayerMethod === 'string' && VALID_PRAYER_METHODS.has(raw.prayerMethod)
        ? raw.prayerMethod
        : 'MuslimWorldLeague',
    asrMadhab: raw.asrMadhab === 'hanafi' ? 'hanafi' : 'shafi',
    prayerOffsets: sanitizePrayerOffsets(raw.prayerOffsets),
    location: sanitizeLocation(raw.location, GLOBAL_CITIES[0]),
    locationConfirmed: Boolean(raw.locationConfirmed),
    dailyGoalUnit: sanitizeGoalUnit(raw.dailyGoalUnit, 'verses'),
    dailyGoalTarget: resolvedGoalTarget,
    khatamTargetDays: clampBoundedInt(raw.khatamTargetDays, 30, 7, 365),
    bookmarkFolders: sanitizeBookmarkFolders(raw.bookmarkFolders),
    pinnedVerses: sanitizePinnedVerses(raw.pinnedVerses),
    telemetryOptOut: Boolean(raw.telemetryOptOut),
    notificationsEnabled: Boolean(raw.notificationsEnabled),
    prayerReminderMinutes:
      raw.prayerReminderMinutes === 0 || raw.prayerReminderMinutes === 15
        ? raw.prayerReminderMinutes
        : 10,
    hifzReminderEnabled: raw.hifzReminderEnabled !== false,
    membershipTier: resolvedTier,
    membershipStatus: sanitizeMembershipStatus(raw.membershipStatus, resolvedTier),
    membershipBillingCycle: sanitizeBillingCycle(raw.membershipBillingCycle, 'annual'),
    membershipTrialStartedAt: trialStart,
    membershipTrialEndsAt: trialEnd,
    recitationVoiceEnabled: raw.recitationVoiceEnabled !== false,
    recitationCaptionsEnabled: raw.recitationCaptionsEnabled !== false,
    recitationVoiceName: sanitizeRecitationVoice(raw.recitationVoiceName, 'Kore'),
    recitationFeedbackLanguage: sanitizeRecitationLanguage(
      raw.recitationFeedbackLanguage,
      'english',
    ),
    recitationPace: sanitizeRecitationPace(raw.recitationPace, 'tadwir'),
    prayerChimeEnabled: Boolean(raw.prayerChimeEnabled),
    prayerSoundMode: sanitizePrayerSoundMode(
      raw.prayerSoundMode,
      raw.prayerChimeEnabled,
      'chime',
    ),
    fardDndBypassEnabled: Boolean(raw.fardDndBypassEnabled),
    fardSilentVibrateOnly: raw.fardSilentVibrateOnly !== false,
    perPrayerAlerts: sanitizePerPrayerAlerts(raw.perPrayerAlerts),
    fardDutiesAlerts: sanitizeFardDutiesAlerts(raw.fardDutiesAlerts),
    reminderCategories: sanitizeReminderCategories(raw.reminderCategories),
    masjidQuietEnabled: Boolean(raw.masjidQuietEnabled),
    masjidAutoSilenceDevice: Boolean(raw.masjidAutoSilenceDevice),
    hapticsEnabled: raw.hapticsEnabled !== false,
    mercifulConsistencyEnabled: raw.mercifulConsistencyEnabled !== false,
    hijriOffsetDays: sanitizeHijriOffsetDays(raw.hijriOffsetDays),
    autoNightMode: Boolean(raw.autoNightMode),
    elderComfort: Boolean(raw.elderComfort),
    customIslamicEvents: sanitizeCustomIslamicEvents(raw.customIslamicEvents),
    disabledEventReminders: sanitizeDisabledEventReminders(raw.disabledEventReminders),
    personalProfile: sanitizePersonalProfile(raw.personalProfile),
  };
}

export function sanitizeReadingProgressForSync(progress: ReadingProgress): ReadingProgress {
  const cleanJumuah = sanitizeJumuahCheck(progress.jumuahCheck);
  const completedJuz = Array.isArray(progress.completedJuz)
    ? Array.from(
        new Set(
          progress.completedJuz
            .map((n) => Number(n))
            .filter((n) => Number.isInteger(n) && n >= 1 && n <= 30),
        ),
      ).slice(0, 30)
    : [];
  const masteredNameIds = Array.isArray(progress.masteredNameIds)
    ? Array.from(
        new Set(
          progress.masteredNameIds
            .map((n) => Number(n))
            .filter((n) => Number.isInteger(n) && n >= 1 && n <= 99),
        ),
      ).slice(0, 99)
    : [];
  const recentReadDates = Array.isArray(progress.recentReadDates)
    ? Array.from(
        new Set(
          progress.recentReadDates.filter(
            (d): d is string => typeof d === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d),
          ),
        ),
      )
        .sort()
        .slice(-14)
    : [];

  return {
    currentStreak: clampBoundedInt(progress.currentStreak, 0, 0, 100000),
    longestStreak: clampBoundedInt(progress.longestStreak, 0, 0, 100000),
    lastReadDate: clampShortString(progress.lastReadDate, '', 16),
    todayVersesRead: clampBoundedInt(progress.todayVersesRead, 0, 0, 50000),
    todayPagesRead: clampBoundedInt(progress.todayPagesRead, 0, 0, 5000),
    todayMinutesRead: clampBoundedInt(progress.todayMinutesRead, 0, 0, 1440),
    recentReadDates,
    lastSurahNumber: clampBoundedInt(progress.lastSurahNumber, 1, 1, 114),
    lastAyahNumber: clampBoundedInt(progress.lastAyahNumber, 1, 1, 286),
    completedJuz,
    masteredNameIds,
    aiRecitationCount: clampBoundedInt(progress.aiRecitationCount, 0, 0, 100000),
    lastAiRecitationDate: clampShortString(progress.lastAiRecitationDate, '', 16),
    aiScholarCount: clampBoundedInt(progress.aiScholarCount, 0, 0, 100000),
    lastAiScholarDate: clampShortString(progress.lastAiScholarDate, '', 16),
    aiRecitationVoiceCount: clampBoundedInt(progress.aiRecitationVoiceCount, 0, 0, 100000),
    lastAiRecitationVoiceDate: clampShortString(progress.lastAiRecitationVoiceDate, '', 16),
    dailySalahLogs: sanitizeDailySalahLogs(progress.dailySalahLogs),
    recitationMistakeLog: sanitizeRecitationMistakeLog(progress.recitationMistakeLog),
    graceDates: sanitizeGraceDates(progress.graceDates),
    totalHasanatEstimate: clampBoundedInt(progress.totalHasanatEstimate, 0, 0, 1_000_000_000),
    fastingLog: sanitizeFastingLog(progress.fastingLog),
    qadaCounts: sanitizeQadaCounts(progress.qadaCounts),
    ...(cleanJumuah ? { jumuahCheck: cleanJumuah } : {}),
  };
}

export interface TokenEmailClaimEvaluation {
  tokenEmailVerified: boolean | null;
  tokenHasEmail: boolean | null;
  tokenEmailMatchesCurrent: boolean | null;
  shouldOmitEmailOnWrite: boolean;
}

export function evaluateTokenEmailClaimMatch(
  currentUserEmail: string | null | undefined,
  tokenClaims: Readonly<Record<string, unknown>> | null | undefined,
): TokenEmailClaimEvaluation {
  if (!tokenClaims || typeof tokenClaims !== 'object') {
    return {
      tokenEmailVerified: null,
      tokenHasEmail: null,
      tokenEmailMatchesCurrent: null,
      shouldOmitEmailOnWrite: false,
    };
  }
  const tokenEmailVerified =
    typeof tokenClaims.email_verified === 'boolean' ? tokenClaims.email_verified : false;
  const rawTokenEmail = tokenClaims.email;
  const tokenHasEmail = typeof rawTokenEmail === 'string' && rawTokenEmail.trim().length > 0;
  const normalizedCurrent = (currentUserEmail ?? '').trim().toLowerCase();
  const normalizedToken = tokenHasEmail ? rawTokenEmail.trim().toLowerCase() : '';
  const tokenEmailMatchesCurrent = normalizedCurrent
    ? tokenHasEmail && normalizedToken === normalizedCurrent
    : null;
  const shouldOmitEmailOnWrite = Boolean(normalizedCurrent) && tokenEmailMatchesCurrent === false;

  return {
    tokenEmailVerified,
    tokenHasEmail,
    tokenEmailMatchesCurrent,
    shouldOmitEmailOnWrite,
  };
}

export type UserProfileWriteStage =
  | 'sync_create'
  | 'sync_update_fast'
  | 'sync_update_heal'
  | 'merge_create'
  | 'merge_batch_single'
  | 'merge_update_single';

export interface UserProfileWriteDiagnosticInput {
  stage: UserProfileWriteStage;
  uid: string;
  errorCode: string;
  idTokenRefreshed: boolean;
  tokenEval: TokenEmailClaimEvaluation;
  currentUserEmail: string | null | undefined;
  rawExisting: Record<string, unknown> | null | undefined;
  docExisted: boolean;
  staleKeys: readonly string[];
  profileFields: Readonly<Record<string, unknown>>;
}

const SPECIAL_KEY_DIAGNOSTIC_RE = /[.\[\]*`~/]/;
const PERSONAL_PROFILE_ALLOWED_KEYS: ReadonlySet<string> = new Set([
  'preferredName',
  'wakeTime',
  'sleepTime',
  'heightCm',
  'weightKg',
  'age',
  'gender',
  'activityLevel',
  'setupCompletedAt',
  'welcomeDismissedAt',
  'updatedAt',
]);

export function buildUserProfileWriteDiagnostics(
  input: UserProfileWriteDiagnosticInput,
): Record<string, string | number | boolean | null> {
  const { rawExisting, docExisted, uid, profileFields, tokenEval } = input;
  let existingUidStatus: 'match' | 'missing' | 'non_string' | 'mismatch' | 'na' = 'na';
  let existingCreatedAtIsTs: boolean | null = null;
  let existingHasEmail = false;
  let existingEmailMatchesCurrent: boolean | null = null;
  let existingHasTrialStart = false;
  let existingTrialStartIsNum = false;
  let existingTrialStartPositive = false;
  let existingTrialEndValid = false;
  let existingTrialStartVal = 0;
  let existingTrialEndVal = 0;

  if (docExisted && rawExisting && typeof rawExisting === 'object') {
    if (!('uid' in rawExisting)) {
      existingUidStatus = 'missing';
    } else if (typeof rawExisting.uid !== 'string') {
      existingUidStatus = 'non_string';
    } else {
      existingUidStatus = rawExisting.uid === uid ? 'match' : 'mismatch';
    }

    existingCreatedAtIsTs = isFirestoreTimestampLike(rawExisting.createdAt);
    existingHasEmail = 'email' in rawExisting && typeof rawExisting.email === 'string';
    if (existingHasEmail) {
      const normalizedCurrent = (input.currentUserEmail ?? '').trim().toLowerCase();
      existingEmailMatchesCurrent = normalizedCurrent
        ? (rawExisting.email as string).trim().toLowerCase() === normalizedCurrent
        : null;
    }

    const existingPrefs =
      rawExisting.preferences && typeof rawExisting.preferences === 'object'
        ? (rawExisting.preferences as Record<string, unknown>)
        : null;
    if (existingPrefs && 'membershipTrialStartedAt' in existingPrefs) {
      existingHasTrialStart = true;
      const rawStart = existingPrefs.membershipTrialStartedAt;
      existingTrialStartIsNum = typeof rawStart === 'number' && Number.isFinite(rawStart);
      if (existingTrialStartIsNum && (rawStart as number) > 0) {
        existingTrialStartPositive = true;
        existingTrialStartVal = rawStart as number;
        const rawEnd = existingPrefs.membershipTrialEndsAt;
        if (typeof rawEnd === 'number' && Number.isFinite(rawEnd)) {
          existingTrialEndVal = rawEnd;
          existingTrialEndValid =
            rawEnd >= existingTrialStartVal &&
            rawEnd - existingTrialStartVal <= VALID_TRIAL_MAX_MS;
        }
      }
    }
  }

  const incomingPrefs =
    profileFields.preferences && typeof profileFields.preferences === 'object'
      ? (profileFields.preferences as Record<string, unknown>)
      : {};
  const incomingProgress =
    profileFields.progress && typeof profileFields.progress === 'object'
      ? (profileFields.progress as Record<string, unknown>)
      : {};
  const incomingTrialStart =
    typeof incomingPrefs.membershipTrialStartedAt === 'number'
      ? incomingPrefs.membershipTrialStartedAt
      : 0;
  const incomingTrialEnd =
    typeof incomingPrefs.membershipTrialEndsAt === 'number'
      ? incomingPrefs.membershipTrialEndsAt
      : 0;
  const incomingTrialMatchesExisting =
    !existingTrialStartPositive ||
    (incomingTrialStart === existingTrialStartVal &&
      (!existingTrialEndValid || incomingTrialEnd === existingTrialEndVal));

  const incomingPersonalProfile =
    incomingPrefs.personalProfile && typeof incomingPrefs.personalProfile === 'object'
      ? (incomingPrefs.personalProfile as Record<string, unknown>)
      : null;
  const personalProfileKeys = incomingPersonalProfile ? Object.keys(incomingPersonalProfile) : [];
  const hasInvalidPersonalProfile = Boolean(
    incomingPersonalProfile &&
      personalProfileKeys.some((key) => !PERSONAL_PROFILE_ALLOWED_KEYS.has(key)),
  );

  return {
    stage: input.stage,
    errorCode: (input.errorCode || 'unknown').slice(0, 40),
    idTokenRefreshed: input.idTokenRefreshed,
    tokenEmailVerified: tokenEval.tokenEmailVerified,
    tokenHasEmail: tokenEval.tokenHasEmail,
    tokenEmailMatchesCurrent: tokenEval.tokenEmailMatchesCurrent,
    docExisted,
    staleKeyCount: input.staleKeys.length,
    hasSpecialStaleKey: input.staleKeys.some((key) => SPECIAL_KEY_DIAGNOSTIC_RE.test(key)),
    existingUidStatus,
    existingCreatedAtIsTs,
    existingHasEmail,
    existingEmailMatchesCurrent,
    existingHasTrialStart,
    existingTrialStartIsNum,
    existingTrialStartPositive,
    existingTrialEndValid,
    prefKeyCount: Object.keys(incomingPrefs).length,
    progKeyCount: Object.keys(incomingProgress).length,
    emailIncluded: 'email' in profileFields,
    displayNameLen:
      typeof profileFields.displayName === 'string' ? profileFields.displayName.length : -1,
    photoUrlLen: typeof profileFields.photoURL === 'string' ? profileFields.photoURL.length : -1,
    incomingTrialStartZero: incomingTrialStart === 0,
    incomingTrialMatchesExisting,
    personalProfileKeys: personalProfileKeys.length,
    hasInvalidPersonalProfile,
  };
}
