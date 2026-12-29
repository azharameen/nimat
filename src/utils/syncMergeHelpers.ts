import type {
  BookmarkItem,
  DailyDhikrStat,
  DailySalahRecord,
  HifzCard,
  JumuahChecklistState,
  PersonalProfile,
  QadaCounts,
  ReadingProgress,
  RecitationMistakeEntry,
  ReflectionNote,
  UserPreferences,
} from '../types/app';
import { mergeCustomIslamicEvents, sanitizeDisabledEventReminders } from './islamicEventSanitizers';
import {
  mergeDhikrDeviceStats,
  mergeHifzCardDeterministic,
  mergeReflectionNoteDeterministic,
} from './syncConflictMerge';
import {
  SALAH_PRAYER_KEYS,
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
  sanitizeTranslationIds,
  toSafeFirestoreId,
} from './syncStateSanitizers';

export function mergePersonalProfileWithCloud(
  localProfile: PersonalProfile | undefined,
  cloudProfile: Partial<PersonalProfile> | null | undefined,
): PersonalProfile {
  const local = sanitizePersonalProfile(localProfile);
  const cloud = sanitizePersonalProfile(cloudProfile);
  const localUpdated = local.updatedAt ?? 0;
  const cloudUpdated = cloud.updatedAt ?? 0;
  const preferCloud = cloudUpdated > localUpdated;
  const primary = preferCloud ? cloud : local;
  const secondary = preferCloud ? local : cloud;
  return {
    preferredName: primary.preferredName || secondary.preferredName,
    wakeTime: preferCloud ? cloud.wakeTime : local.wakeTime,
    sleepTime: preferCloud ? cloud.sleepTime : local.sleepTime,
    heightCm: preferCloud ? cloud.heightCm : local.heightCm,
    weightKg: preferCloud ? cloud.weightKg : local.weightKg,
    age: preferCloud ? cloud.age : local.age,
    gender: preferCloud ? cloud.gender : local.gender,
    activityLevel: preferCloud ? cloud.activityLevel : local.activityLevel,
    setupCompletedAt: Math.max(local.setupCompletedAt, cloud.setupCompletedAt),
    welcomeDismissedAt: Math.max(local.welcomeDismissedAt, cloud.welcomeDismissedAt),
    updatedAt: Math.max(localUpdated, cloudUpdated),
  };
}

export function mergePreferencesWithCloud(
  localPreferences: UserPreferences,
  cloudPreferences: Partial<UserPreferences> | null | undefined,
): UserPreferences {
  const cloudPrefsClean = {
    ...((cloudPreferences ?? {}) as Record<string, unknown>),
  };
  const cloudLegacyGoal = cloudPrefsClean.dailyVerseGoal;
  delete cloudPrefsClean.dailyVerseGoal;

  const resolvedTier = sanitizeMembershipTier(
    cloudPreferences?.membershipTier,
    localPreferences.membershipTier,
  );
  const localSoundMode = sanitizePrayerSoundMode(
    localPreferences.prayerSoundMode,
    localPreferences.prayerChimeEnabled,
    'chime',
  );

  const cloudTrialStarted = sanitizeExactPositiveNumber(cloudPreferences?.membershipTrialStartedAt, 0);
  const cloudTrialEnds = sanitizeExactPositiveNumber(cloudPreferences?.membershipTrialEndsAt, 0);
  const localTrialStarted = sanitizeExactPositiveNumber(localPreferences.membershipTrialStartedAt, 0);
  const localTrialEnds = sanitizeExactPositiveNumber(localPreferences.membershipTrialEndsAt, 0);

  return {
    ...localPreferences,
    ...(cloudPrefsClean as Partial<UserPreferences>),
    theme: sanitizeTheme(cloudPreferences?.theme, localPreferences.theme),
    script: sanitizeScript(cloudPreferences?.script, localPreferences.script),
    layout: sanitizeLayout(cloudPreferences?.layout, localPreferences.layout),
    dailyGoalTarget:
      Number(
        cloudPreferences?.dailyGoalTarget ?? cloudLegacyGoal ?? localPreferences.dailyGoalTarget,
      ) || localPreferences.dailyGoalTarget,
    translationIds: sanitizeTranslationIds(
      cloudPreferences?.translationIds ?? localPreferences.translationIds,
    ),
    dailyGoalUnit: sanitizeGoalUnit(cloudPreferences?.dailyGoalUnit, localPreferences.dailyGoalUnit),
    bookmarkFolders: sanitizeBookmarkFolders(
      cloudPreferences?.bookmarkFolders?.length
        ? cloudPreferences.bookmarkFolders
        : localPreferences.bookmarkFolders,
    ),
    pinnedVerses: sanitizePinnedVerses(
      cloudPreferences?.pinnedVerses?.length
        ? cloudPreferences.pinnedVerses
        : localPreferences.pinnedVerses,
    ),
    telemetryOptOut: Boolean(
      cloudPreferences?.telemetryOptOut ?? localPreferences.telemetryOptOut,
    ),
    notificationsEnabled: Boolean(
      cloudPreferences?.notificationsEnabled ?? localPreferences.notificationsEnabled,
    ),
    prayerReminderMinutes:
      cloudPreferences?.prayerReminderMinutes === 0 ||
      cloudPreferences?.prayerReminderMinutes === 15
        ? cloudPreferences.prayerReminderMinutes
        : cloudPreferences?.prayerReminderMinutes === 10
          ? 10
          : localPreferences.prayerReminderMinutes,
    hifzReminderEnabled:
      cloudPreferences?.hifzReminderEnabled ?? localPreferences.hifzReminderEnabled,
    membershipTier: resolvedTier,
    membershipStatus: sanitizeMembershipStatus(
      cloudPreferences?.membershipStatus ?? localPreferences.membershipStatus,
      resolvedTier,
    ),
    membershipBillingCycle: sanitizeBillingCycle(
      cloudPreferences?.membershipBillingCycle,
      localPreferences.membershipBillingCycle,
    ),
    membershipTrialStartedAt: cloudTrialStarted > 0 ? cloudTrialStarted : localTrialStarted,
    membershipTrialEndsAt: cloudTrialStarted > 0 ? cloudTrialEnds : localTrialEnds,
    recitationVoiceEnabled:
      cloudPreferences?.recitationVoiceEnabled ?? localPreferences.recitationVoiceEnabled,
    recitationCaptionsEnabled:
      cloudPreferences?.recitationCaptionsEnabled ?? localPreferences.recitationCaptionsEnabled,
    recitationVoiceName: sanitizeRecitationVoice(
      cloudPreferences?.recitationVoiceName,
      localPreferences.recitationVoiceName,
    ),
    recitationFeedbackLanguage: sanitizeRecitationLanguage(
      cloudPreferences?.recitationFeedbackLanguage,
      localPreferences.recitationFeedbackLanguage,
    ),
    recitationPace: sanitizeRecitationPace(
      cloudPreferences?.recitationPace,
      localPreferences.recitationPace ?? 'tadwir',
    ),
    prayerSoundMode: sanitizePrayerSoundMode(
      cloudPreferences?.prayerSoundMode,
      cloudPreferences?.prayerSoundMode === undefined
        ? cloudPreferences?.prayerChimeEnabled
        : undefined,
      localSoundMode,
    ),
    prayerChimeEnabled:
      cloudPreferences?.prayerChimeEnabled ?? Boolean(localPreferences.prayerChimeEnabled),
    fardDndBypassEnabled: Boolean(
      cloudPreferences?.fardDndBypassEnabled ?? localPreferences.fardDndBypassEnabled,
    ),
    fardSilentVibrateOnly:
      cloudPreferences?.fardSilentVibrateOnly ?? localPreferences.fardSilentVibrateOnly ?? true,
    perPrayerAlerts: sanitizePerPrayerAlerts(
      cloudPreferences?.perPrayerAlerts ?? localPreferences.perPrayerAlerts,
    ),
    fardDutiesAlerts: sanitizeFardDutiesAlerts(
      cloudPreferences?.fardDutiesAlerts ?? localPreferences.fardDutiesAlerts,
    ),
    reminderCategories: sanitizeReminderCategories(
      cloudPreferences?.reminderCategories ?? localPreferences.reminderCategories,
    ),
    masjidQuietEnabled: Boolean(
      cloudPreferences?.masjidQuietEnabled ?? localPreferences.masjidQuietEnabled,
    ),
    masjidAutoSilenceDevice: Boolean(
      cloudPreferences?.masjidAutoSilenceDevice ?? localPreferences.masjidAutoSilenceDevice,
    ),
    hapticsEnabled: cloudPreferences?.hapticsEnabled ?? localPreferences.hapticsEnabled ?? true,
    mercifulConsistencyEnabled:
      cloudPreferences?.mercifulConsistencyEnabled ??
      localPreferences.mercifulConsistencyEnabled ??
      true,
    hijriOffsetDays: sanitizeHijriOffsetDays(
      cloudPreferences?.hijriOffsetDays ?? localPreferences.hijriOffsetDays,
    ),
    autoNightMode: Boolean(cloudPreferences?.autoNightMode ?? localPreferences.autoNightMode),
    elderComfort: Boolean(cloudPreferences?.elderComfort ?? localPreferences.elderComfort),
    customIslamicEvents: mergeCustomIslamicEvents(
      cloudPreferences?.customIslamicEvents,
      localPreferences.customIslamicEvents,
    ),
    disabledEventReminders: sanitizeDisabledEventReminders(
      cloudPreferences?.disabledEventReminders ?? localPreferences.disabledEventReminders,
    ),
    prayerOffsets: sanitizePrayerOffsets({
      ...localPreferences.prayerOffsets,
      ...(cloudPreferences?.prayerOffsets ?? {}),
    }),
    location: sanitizeLocation(
      cloudPreferences?.location ?? localPreferences.location,
      localPreferences.location,
    ),
    locationConfirmed:
      typeof cloudPreferences?.locationConfirmed === 'boolean'
        ? cloudPreferences.locationConfirmed || Boolean(localPreferences.locationConfirmed)
        : Boolean(
            localPreferences.locationConfirmed ||
              (cloudPreferences?.location?.name && cloudPreferences.location.name !== 'Makkah'),
          ),
    personalProfile: mergePersonalProfileWithCloud(
      localPreferences.personalProfile,
      cloudPreferences?.personalProfile,
    ),
  };
}

export function mergeProgressWithCloud(
  lp: ReadingProgress,
  cp: Partial<ReadingProgress> | null | undefined,
  todayRecDate: string,
): ReadingProgress {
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
    const prayers = { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false };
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

  return {
    currentStreak: Math.max(lp.currentStreak, cp?.currentStreak ?? 0),
    longestStreak: Math.max(lp.longestStreak, cp?.longestStreak ?? 0),
    lastReadDate:
      (cp?.lastReadDate ?? '') > lp.lastReadDate
        ? (cp?.lastReadDate ?? lp.lastReadDate)
        : lp.lastReadDate,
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
    totalHasanatEstimate: Math.max(lp.totalHasanatEstimate ?? 0, cp?.totalHasanatEstimate ?? 0),
    fastingLog: mergedFasting,
    qadaCounts: mergedQada,
    ...(mergedJumuah ? { jumuahCheck: mergedJumuah } : {}),
  };
}

export function mergeBookmarksMap(
  localBookmarks: BookmarkItem[],
  cloudBookmarks: BookmarkItem[],
): { bookmarkMap: Map<string, BookmarkItem>; cloudIds: Set<string> } {
  const bookmarkMap = new Map<string, BookmarkItem>();
  for (const b of localBookmarks) {
    const safeId = toSafeFirestoreId(b.id);
    bookmarkMap.set(safeId, { ...b, id: safeId });
  }
  const cloudIds = new Set<string>();
  for (const b of cloudBookmarks) {
    cloudIds.add(b.id);
    bookmarkMap.set(b.id, b);
  }
  return { bookmarkMap, cloudIds };
}

export function mergeHifzCardsMap(
  localCards: HifzCard[],
  cloudEntries: ReadonlyArray<{ id: string; resolveCloudCard: (localCard?: HifzCard) => HifzCard }>,
): { hifzMap: Map<string, HifzCard>; cloudIds: Set<string>; writeBackIds: Set<string> } {
  const hifzMap = new Map<string, HifzCard>();
  for (const c of localCards) {
    const safeId = toSafeFirestoreId(c.id);
    hifzMap.set(safeId, { ...c, id: safeId });
  }
  const cloudIds = new Set<string>();
  const writeBackIds = new Set<string>();
  for (const entry of cloudEntries) {
    cloudIds.add(entry.id);
    const localCard = hifzMap.get(entry.id);
    const cloudCard = entry.resolveCloudCard(localCard);
    const { winner, shouldWriteBackToCloud } = mergeHifzCardDeterministic(localCard, cloudCard);
    if (winner) {
      hifzMap.set(entry.id, winner);
      if (shouldWriteBackToCloud) {
        writeBackIds.add(entry.id);
      }
    }
  }
  return { hifzMap, cloudIds, writeBackIds };
}

export function mergeReflectionNotesMap(
  localNotes: ReflectionNote[],
  cloudNotes: ReflectionNote[],
): { noteMap: Map<string, ReflectionNote>; cloudIds: Set<string>; writeBackIds: Set<string> } {
  const noteMap = new Map<string, ReflectionNote>();
  for (const n of localNotes) {
    const safeId = toSafeFirestoreId(n.id);
    noteMap.set(safeId, { ...n, id: safeId });
  }
  const cloudIds = new Set<string>();
  const writeBackIds = new Set<string>();
  for (const cloudNote of cloudNotes) {
    cloudIds.add(cloudNote.id);
    const localNote = noteMap.get(cloudNote.id);
    const { winner, shouldWriteBackToCloud } = mergeReflectionNoteDeterministic(
      localNote,
      cloudNote,
    );
    if (winner) {
      noteMap.set(cloudNote.id, winner);
      if (shouldWriteBackToCloud) {
        writeBackIds.add(cloudNote.id);
      }
    }
  }
  return { noteMap, cloudIds, writeBackIds };
}

export function mergeDhikrByDateWithCloud(
  localDhikr: Record<string, DailyDhikrStat>,
  cloudDays: DailyDhikrStat[],
  currentDeviceId: string,
): { mergedDhikr: Record<string, DailyDhikrStat>; cloudDhikrByKey: Map<string, DailyDhikrStat> } {
  const mergedDhikr: Record<string, DailyDhikrStat> = { ...localDhikr };
  const cloudDhikrByKey = new Map<string, DailyDhikrStat>();
  for (const mapped of cloudDays) {
    cloudDhikrByKey.set(mapped.dateKey, mapped);
    const localDay = mergedDhikr[mapped.dateKey];
    const mergedDay = mergeDhikrDeviceStats(localDay, mapped, currentDeviceId);
    if (mergedDay) {
      mergedDhikr[mapped.dateKey] = mergedDay;
    }
  }
  return { mergedDhikr, cloudDhikrByKey };
}
