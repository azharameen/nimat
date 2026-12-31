import { GLOBAL_CITIES } from '../data/islamicKnowledge';
import { BUNDLED_SURAHS } from '../data/surahs';
import { DEFAULT_THEME_ID } from '../data/themes';
import {
  sanitizeCustomIslamicEvents,
  sanitizeDisabledEventReminders,
} from '../utils/islamicEventSanitizers';
import {
  DEFAULT_FARD_DUTIES_ALERTS,
  DEFAULT_PER_PRAYER_ALERTS,
  DEFAULT_PERSONAL_PROFILE,
  DEFAULT_QADA_COUNTS,
  DEFAULT_SYNCED_REMINDER_CATEGORIES,
  sanitizeBillingCycle,
  sanitizeBookmarkFolders,
  sanitizeDailySalahLogs,
  sanitizeExactPositiveNumber,
  sanitizeFardDutiesAlerts,
  sanitizeFastingLog,
  sanitizeGoalUnit,
  sanitizeGraceDates,
  sanitizeHijriOffsetDays,
  sanitizeJumuahCheck,
  sanitizeLayout,
  sanitizeLocation,
  sanitizeMembershipStatus,
  sanitizeMembershipTier,
  sanitizePerPrayerAlerts,
  sanitizePersonalProfile,
  sanitizePinnedVerses,
  sanitizePrayerOffsets,
  sanitizePrayerSoundMode,
  sanitizeQadaCounts,
  sanitizeRecitationLanguage,
  sanitizeRecitationMistakeLog,
  sanitizeRecitationPace,
  sanitizeRecitationVoice,
  sanitizeReminderCategories,
  sanitizeScript,
  sanitizeTheme,
  sanitizeTimestampMs,
  sanitizeTranslationIds,
} from '../utils/syncStateSanitizers';
import type {
  DailyDhikrStat,
  HifzCard,
  LocalAppState,
  ReadingProgress,
  UserPreferences,
} from '../types/app';
import { createInitialHifzCard } from './sm2';

const LOCAL_STORAGE_KEY = 'noor_al_huda_state_v1';

export const BOOKMARKS_PAGE_SIZE = 25;
export const HIFZ_PAGE_SIZE = 30;
export const NOTES_PAGE_SIZE = 25;
export const DHIKR_INITIAL_DAYS = 7;
export const DHIKR_MAX_LOCAL_DAYS = 35;

export function getTodayDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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
    const safeDeviceBuckets: Record<string, Record<string, number>> = {};
    if (raw.countsByDeviceAndPreset && typeof raw.countsByDeviceAndPreset === 'object') {
      for (const [devId, devMap] of Object.entries(raw.countsByDeviceAndPreset).slice(0, 8)) {
        if (!devMap || typeof devMap !== 'object') continue;
        const cleanDevMap: Record<string, number> = {};
        for (const [pk, pv] of Object.entries(devMap).slice(0, 30)) {
          const num = Number(pv);
          if (Number.isFinite(num) && num >= 0) {
            cleanDevMap[pk.slice(0, 64)] = Math.min(1_000_000, Math.round(num));
          }
        }
        if (Object.keys(cleanDevMap).length > 0) {
          safeDeviceBuckets[devId.slice(0, 64)] = cleanDevMap;
        }
      }
    }
    const safeEpochs: Record<string, number> = {};
    if (raw.resetEpochs && typeof raw.resetEpochs === 'object') {
      for (const [devId, ep] of Object.entries(raw.resetEpochs).slice(0, 8)) {
        const num = Number(ep);
        if (Number.isFinite(num) && num >= 0) {
          safeEpochs[devId.slice(0, 64)] = Math.round(num);
        }
      }
    }
    out[key] = {
      dateKey: key,
      totalCount: Math.min(1_000_000, Math.max(0, Math.round(Number(raw.totalCount) || 0))),
      countsByPreset: safeCounts,
      completedAdhkarIds: Array.isArray(raw.completedAdhkarIds)
        ? Array.from(
            new Set(raw.completedAdhkarIds.filter((x): x is string => typeof x === 'string')),
          ).slice(0, 100)
        : [],
      ...(Object.keys(safeDeviceBuckets).length > 0
        ? { countsByDeviceAndPreset: safeDeviceBuckets }
        : {}),
      ...(Object.keys(safeEpochs).length > 0 ? { resetEpochs: safeEpochs } : {}),
    };
  }
  return out;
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
    prayerSoundMode: 'chime',
    fardDndBypassEnabled: false,
    fardSilentVibrateOnly: true,
    perPrayerAlerts: { ...DEFAULT_PER_PRAYER_ALERTS },
    fardDutiesAlerts: { ...DEFAULT_FARD_DUTIES_ALERTS },
    reminderCategories: { ...DEFAULT_SYNCED_REMINDER_CATEGORIES },
    masjidQuietEnabled: false,
    masjidAutoSilenceDevice: false,
    hapticsEnabled: true,
    mercifulConsistencyEnabled: true,
    hijriOffsetDays: 0,
    autoNightMode: false,
    elderComfort: false,
    customIslamicEvents: [],
    disabledEventReminders: [],
    personalProfile: { ...DEFAULT_PERSONAL_PROFILE },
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
      translation:
        'Actions are judged only by intentions, and every person shall have only that which they intended.',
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
        : Boolean(
            parsed.preferences?.location?.name && parsed.preferences.location.name !== 'Makkah',
          );

    const rawFontSize = Number(parsed.preferences?.arabicFontSize);
    const safeFontSize = Number.isFinite(rawFontSize)
      ? Math.max(24, Math.min(46, Math.round(rawFontSize)))
      : defaults.preferences.arabicFontSize;

    const rawSurah = Number(parsed.progress?.lastSurahNumber);
    const safeSurah =
      Number.isInteger(rawSurah) && rawSurah >= 1 && rawSurah <= 114 ? rawSurah : 1;
    const rawAyah = Number(parsed.progress?.lastAyahNumber);
    const safeAyah = Number.isInteger(rawAyah) && rawAyah >= 1 ? rawAyah : 1;

    const rawTransFontSize = Number(parsed.preferences?.translationFontSize);
    const safeTransFontSize = Number.isFinite(rawTransFontSize)
      ? Math.max(14, Math.min(22, Math.round(rawTransFontSize)))
      : defaults.preferences.translationFontSize;

    const legacyDailyGoal = (parsed.preferences as Record<string, unknown> | undefined)
      ?.dailyVerseGoal;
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
        membershipTrialStartedAt: sanitizeExactPositiveNumber(
          parsed.preferences?.membershipTrialStartedAt,
          0,
        ),
        membershipTrialEndsAt: sanitizeExactPositiveNumber(
          parsed.preferences?.membershipTrialEndsAt,
          0,
        ),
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
        prayerSoundMode: sanitizePrayerSoundMode(
          parsed.preferences?.prayerSoundMode,
          parsed.preferences?.prayerChimeEnabled,
          'chime',
        ),
        prayerChimeEnabled:
          sanitizePrayerSoundMode(
            parsed.preferences?.prayerSoundMode,
            parsed.preferences?.prayerChimeEnabled,
            'chime',
          ) !== 'silent' &&
          sanitizePrayerSoundMode(
            parsed.preferences?.prayerSoundMode,
            parsed.preferences?.prayerChimeEnabled,
            'chime',
          ) !== 'system',
        fardDndBypassEnabled: Boolean(parsed.preferences?.fardDndBypassEnabled),
        fardSilentVibrateOnly: parsed.preferences?.fardSilentVibrateOnly !== false,
        perPrayerAlerts: sanitizePerPrayerAlerts(parsed.preferences?.perPrayerAlerts),
        fardDutiesAlerts: sanitizeFardDutiesAlerts(parsed.preferences?.fardDutiesAlerts),
        reminderCategories: sanitizeReminderCategories(parsed.preferences?.reminderCategories),
        masjidQuietEnabled: Boolean(parsed.preferences?.masjidQuietEnabled),
        masjidAutoSilenceDevice: Boolean(parsed.preferences?.masjidAutoSilenceDevice),
        hapticsEnabled: parsed.preferences?.hapticsEnabled !== false,
        mercifulConsistencyEnabled: parsed.preferences?.mercifulConsistencyEnabled !== false,
        hijriOffsetDays: sanitizeHijriOffsetDays(parsed.preferences?.hijriOffsetDays),
        autoNightMode: Boolean(parsed.preferences?.autoNightMode),
        elderComfort: Boolean(parsed.preferences?.elderComfort),
        customIslamicEvents: sanitizeCustomIslamicEvents(parsed.preferences?.customIslamicEvents),
        disabledEventReminders: sanitizeDisabledEventReminders(
          parsed.preferences?.disabledEventReminders,
        ),
        prayerOffsets: sanitizePrayerOffsets({
          ...defaults.preferences.prayerOffsets,
          ...(parsed.preferences?.prayerOffsets ?? {}),
        }),
        location: safeLocation,
        locationConfirmed: safeLocationConfirmed,
        personalProfile: sanitizePersonalProfile(parsed.preferences?.personalProfile),
      },
      progress: {
        ...defaults.progress,
        ...(parsed.progress ?? {}),
        todayPagesRead: Math.max(0, Number(parsed.progress?.todayPagesRead) || 0),
        todayMinutesRead: Math.max(0, Number(parsed.progress?.todayMinutesRead) || 0),
        lastSurahNumber: safeSurah,
        lastAyahNumber: safeAyah,
        completedJuz: Array.isArray(parsed.progress?.completedJuz)
          ? parsed.progress.completedJuz
              .filter((n) => Number.isInteger(n) && n >= 1 && n <= 30)
              .slice(0, 30)
          : [],
        masteredNameIds: Array.isArray(parsed.progress?.masteredNameIds)
          ? parsed.progress.masteredNameIds
              .filter((n) => Number.isInteger(n) && n >= 1 && n <= 99)
              .slice(0, 99)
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

export function clearLocalUserAppState(): LocalAppState {
  if (typeof window !== 'undefined') {
    const keysToRemove = [
      LOCAL_STORAGE_KEY,
      'nimat_device_name_v1',
      'nimat_pending_tv_pair_target_v1',
    ];
    for (const key of keysToRemove) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore storage restrictions
      }
    }
  }
  return createDefaultState();
}
