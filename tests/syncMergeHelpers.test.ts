import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HifzCard, ReadingProgress, ReflectionNote, UserPreferences } from '../src/types/app';
import type { PersonalProfile } from '../src/types/navigation';
import {
  mergeBookmarksMap,
  mergeDhikrByDateWithCloud,
  mergeHifzCardsMap,
  mergePersonalProfileWithCloud,
  mergePreferencesWithCloud,
  mergeProgressWithCloud,
  mergeReflectionNotesMap,
} from '../src/utils/syncMergeHelpers';
import {
  findStaleUserDocKeys,
  isFirestoreTimestampLike,
  preserveExistingTrialWindow,
  sanitizeReadingProgressForSync,
  sanitizeUserPreferencesForSync,
} from '../src/utils/syncStateSanitizers';

function basePrefs(): UserPreferences {
  return {
    theme: 'mushaf',
    script: 'uthmani',
    layout: 'translation',
    arabicFontSize: 28,
    translationFontSize: 16,
    showTranslation: true,
    showTransliteration: false,
    translationIds: [20],
    tafsirId: 169,
    reciterId: 7,
    dailyGoalTarget: 10,
    dailyGoalUnit: 'verses',
    bookmarkFolders: [{ id: 'f1', name: 'Local Folder', color: '#125B43' }],
    pinnedVerses: [{ verseKey: '2:255', surahNumber: 2, ayahNumber: 255, pinnedAt: 100 }],
    location: { name: 'Cairo', lat: 30.0444, lng: 31.2357, tz: 'Africa/Cairo' },
    locationConfirmed: true,
    prayerMethod: 'Egyptian',
    asrMadhab: 'Shafi',
    prayerOffsets: { fajr: 2, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
    notificationsEnabled: true,
    prayerReminderMinutes: 10,
    hifzReminderEnabled: true,
    prayerChimeEnabled: false,
    mercifulConsistencyEnabled: true,
    hijriOffsetDays: 0,
    autoNightMode: true,
    elderComfort: false,
    telemetryOptOut: false,
    recitationVoiceEnabled: false,
    recitationCaptionsEnabled: true,
    recitationVoiceName: 'Kore',
    recitationFeedbackLanguage: 'en',
    recitationPace: 'tadwir',
    membershipTier: 'free',
    membershipStatus: 'free',
    membershipBillingCycle: 'monthly',
    membershipTrialStartedAt: 0,
    membershipTrialEndsAt: 0,
    wordAudioOnTap: false,
    customIslamicEvents: [],
    disabledEventReminders: [],
  } as unknown as UserPreferences;
}

function baseProgress(): ReadingProgress {
  return {
    currentStreak: 5,
    longestStreak: 12,
    lastReadDate: '2026-12-21',
    todayVersesRead: 8,
    todayPagesRead: 2,
    todayMinutesRead: 14,
    recentReadDates: ['2026-12-20', '2026-12-21'],
    lastSurahNumber: 2,
    lastAyahNumber: 255,
    completedJuz: [1, 30],
    masteredNameIds: [1, 2],
    aiRecitationCount: 2,
    lastAiRecitationDate: '2026-12-22',
    aiScholarCount: 1,
    lastAiScholarDate: '2026-12-22',
    aiRecitationVoiceCount: 0,
    lastAiRecitationVoiceDate: '',
    dailySalahLogs: {
      '2026-12-22': {
        dateKey: '2026-12-22',
        prayers: { fajr: true, dhuhr: false, asr: false, maghrib: false, isha: false },
        sunnahCount: 2,
      },
    },
    recitationMistakeLog: [],
    graceDates: ['2026-12-19'],
    totalHasanatEstimate: 500,
    fastingLog: { '2026-12-20': { dateKey: '2026-12-20', category: 'voluntary' } },
    qadaCounts: { fajr: 1, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, fasts: 2 },
    jumuahCheck: { weekKey: '2026-12-18', completedIds: ['ghusl'] },
  };
}

test('mergePreferencesWithCloud preserves local theme, folders, pins, and location when cloud is empty/missing', () => {
  const local = basePrefs();
  const merged = mergePreferencesWithCloud(local, {
    theme: 'invalid-theme' as UserPreferences['theme'],
    bookmarkFolders: [],
    pinnedVerses: [],
  });
  assert.equal(merged.theme, 'mushaf');
  assert.equal(merged.bookmarkFolders.length, 1);
  assert.equal(merged.bookmarkFolders[0].id, 'f1');
  assert.equal(merged.pinnedVerses.length, 1);
  assert.equal(merged.location.name, 'Cairo');
  assert.equal(merged.locationConfirmed, true);
  assert.equal(merged.autoNightMode, true);
});

test('mergePreferencesWithCloud handles legacy dailyVerseGoal, trial immutability, and prayerOffsets merge', () => {
  const local = basePrefs();
  local.membershipTrialStartedAt = 200;
  local.membershipTrialEndsAt = 500;
  const merged = mergePreferencesWithCloud(local, {
    dailyVerseGoal: 25,
    membershipTrialStartedAt: 100,
    membershipTrialEndsAt: 900,
    prayerOffsets: { maghrib: 3 },
  } as Partial<UserPreferences> & { dailyVerseGoal: number });

  assert.equal(merged.dailyGoalTarget, 25);
  assert.equal(merged.membershipTrialStartedAt, 100);
  assert.equal(merged.membershipTrialEndsAt, 900);
  assert.equal(merged.prayerOffsets.fajr, 2);
  assert.equal(merged.prayerOffsets.maghrib, 3);
  assert.equal('dailyVerseGoal' in (merged as unknown as Record<string, unknown>), false);

  const mergedNoCloudTrial = mergePreferencesWithCloud(local, {
    membershipTrialStartedAt: 0,
    membershipTrialEndsAt: 0,
  });
  assert.equal(mergedNoCloudTrial.membershipTrialStartedAt, 200);
  assert.equal(mergedNoCloudTrial.membershipTrialEndsAt, 500);
});

test('mergePreferencesWithCloud preserves alert sound mode, Fard DND, Masjid quiet, haptics, and nested alert maps', () => {
  const local = basePrefs();
  local.prayerSoundMode = 'adhan';
  local.fardDndBypassEnabled = true;
  local.masjidQuietEnabled = true;
  local.hapticsEnabled = false;

  const merged = mergePreferencesWithCloud(local, {
    prayerSoundMode: 'invalid' as UserPreferences['prayerSoundMode'],
    perPrayerAlerts: { fajr: true, dhuhr: false, asr: true, maghrib: true, isha: true },
    fardDutiesAlerts: {
      jumuahFard: true,
      ramadanSuhoorIftar: true,
      zakatHawl: true,
      qadaNudge: true,
    },
    reminderCategories: {
      sunnahFasts: true,
      jumuah: true,
      dailyAdhkar: true,
      tahajjud: true,
      historicalMilestones: false,
    },
  });

  assert.equal(merged.prayerSoundMode, 'adhan');
  assert.equal(merged.fardDndBypassEnabled, true);
  assert.equal(merged.masjidQuietEnabled, true);
  assert.equal(merged.hapticsEnabled, false);
  assert.equal(merged.perPrayerAlerts?.dhuhr, false);
  assert.equal(merged.fardDutiesAlerts?.qadaNudge, true);
  assert.equal(merged.reminderCategories?.dailyAdhkar, true);
  assert.equal(merged.reminderCategories?.tahajjud, true);
});

test('mergeProgressWithCloud unions salah logs, streaks, mastered names, jumuah checklist, and takes max AI quotas today', () => {
  const merged = mergeProgressWithCloud(
    baseProgress(),
    {
      currentStreak: 3,
      longestStreak: 15,
      lastReadDate: '2026-12-22',
      completedJuz: [2, 30],
      masteredNameIds: [3],
      aiRecitationCount: 5,
      lastAiRecitationDate: '2026-12-22',
      dailySalahLogs: {
        '2026-12-22': {
          dateKey: '2026-12-22',
          prayers: { fajr: false, dhuhr: true, asr: false, maghrib: false, isha: false },
          sunnahCount: 4,
        },
      },
      jumuahCheck: { weekKey: '2026-12-18', completedIds: ['kahf'] },
      qadaCounts: { fajr: 0, dhuhr: 1, asr: 0, maghrib: 0, isha: 0, fasts: 1 },
    },
    '2026-12-22',
  );

  assert.equal(merged.currentStreak, 5);
  assert.equal(merged.longestStreak, 15);
  assert.equal(merged.lastReadDate, '2026-12-22');
  assert.deepEqual(merged.completedJuz, [1, 2, 30]);
  assert.deepEqual(merged.masteredNameIds, [1, 2, 3]);
  assert.equal(merged.aiRecitationCount, 5);
  assert.equal(merged.aiScholarCount, 1);
  assert.equal(merged.dailySalahLogs?.['2026-12-22'].prayers.fajr, true);
  assert.equal(merged.dailySalahLogs?.['2026-12-22'].prayers.dhuhr, true);
  assert.equal(merged.dailySalahLogs?.['2026-12-22'].sunnahCount, 4);
  assert.deepEqual(merged.jumuahCheck?.completedIds.sort(), ['ghusl', 'kahf']);
  assert.equal(merged.qadaCounts?.dhuhr, 1);
});

test('mergeBookmarksMap, mergeHifzCardsMap, mergeReflectionNotesMap, and mergeDhikrByDateWithCloud merge deterministically', () => {
  const { bookmarkMap, cloudIds } = mergeBookmarksMap(
    [
      {
        id: 'b1',
        type: 'quran',
        referenceKey: '1:1',
        title: 'Al-Fatihah 1',
        arabicSnippet: 'بِسْمِ اللَّهِ',
        englishSnippet: 'In the name of Allah',
        surahNumber: 1,
        ayahNumber: 1,
        createdAt: 10,
      },
    ],
    [
      {
        id: 'b2',
        type: 'quran',
        referenceKey: '2:255',
        title: 'Al-Baqarah 255',
        arabicSnippet: 'اللَّهُ',
        englishSnippet: 'Allah',
        surahNumber: 2,
        ayahNumber: 255,
        createdAt: 20,
      },
    ],
  );
  assert.equal(bookmarkMap.size, 2);
  assert.equal(cloudIds.has('b2'), true);

  const localCard: HifzCard = {
    id: 'h1',
    type: 'quran',
    referenceKey: '2:255',
    title: 'Ayat al-Kursi',
    arabic: 'اللَّهُ',
    translation: 'Allah',
    easeFactor: 2.5,
    intervalDays: 6,
    repetitions: 3,
    nextReviewAt: 9999,
    masteryPercent: 80,
    lastReviewedAt: 2000,
    createdAt: 100,
  };
  const { hifzMap, writeBackIds: hifzWriteBack } = mergeHifzCardsMap([localCard], [
    {
      id: 'h1',
      resolveCloudCard: () => ({ ...localCard, repetitions: 1, lastReviewedAt: 1000 }),
    },
  ]);
  assert.equal(hifzMap.get('h1')?.repetitions, 3);
  assert.equal(hifzWriteBack.has('h1'), true);

  const localNote: ReflectionNote = {
    id: 'n1',
    referenceKey: '1:1',
    title: 'Newer',
    content: 'Local reflection',
    createdAt: 10,
    updatedAt: 500,
  };
  const { noteMap, writeBackIds: noteWriteBack } = mergeReflectionNotesMap([localNote], [
    { ...localNote, title: 'Older', updatedAt: 100 },
  ]);
  assert.equal(noteMap.get('n1')?.title, 'Newer');
  assert.equal(noteWriteBack.has('n1'), true);

  const { mergedDhikr } = mergeDhikrByDateWithCloud(
    {
      '2026-12-22': {
        dateKey: '2026-12-22',
        totalCount: 33,
        countsByPreset: { subhanallah: 33 },
        completedAdhkarIds: ['a1'],
      },
    },
    [
      {
        dateKey: '2026-12-22',
        totalCount: 66,
        countsByPreset: { subhanallah: 33, alhamdulillah: 33 },
        completedAdhkarIds: ['a2'],
      },
    ],
    'dev-a',
  );
  assert.ok(mergedDhikr['2026-12-22'].totalCount >= 33);
  assert.ok(mergedDhikr['2026-12-22'].completedAdhkarIds.includes('a1'));
  assert.ok(mergedDhikr['2026-12-22'].completedAdhkarIds.includes('a2'));
});

test('mergePersonalProfileWithCloud respects latest updatedAt, keeps non-empty name fallback, and takes max milestone timestamps', () => {
  const localNewer = mergePersonalProfileWithCloud(
    {
      preferredName: 'Amina',
      wakeTime: '05:00',
      sleepTime: '22:00',
      setupCompletedAt: 100,
      welcomeDismissedAt: 0,
      updatedAt: 500,
    } as PersonalProfile,
    {
      preferredName: 'Old Name',
      wakeTime: '06:00',
      sleepTime: '23:30',
      setupCompletedAt: 50,
      welcomeDismissedAt: 250,
      updatedAt: 200,
    } as Partial<PersonalProfile>,
  );
  assert.equal(localNewer.preferredName, 'Amina');
  assert.equal(localNewer.wakeTime, '05:00');
  assert.equal(localNewer.sleepTime, '22:00');
  assert.equal(localNewer.setupCompletedAt, 100);
  assert.equal(localNewer.welcomeDismissedAt, 250);
  assert.equal(localNewer.updatedAt, 500);

  const cloudNewerFallbackName = mergePersonalProfileWithCloud(
    {
      preferredName: 'Yusuf',
      wakeTime: '05:15',
      sleepTime: '22:15',
      setupCompletedAt: 0,
      welcomeDismissedAt: 300,
      updatedAt: 100,
    } as PersonalProfile,
    {
      preferredName: '   ',
      wakeTime: '04:45',
      sleepTime: '21:45',
      setupCompletedAt: 900,
      welcomeDismissedAt: 0,
      updatedAt: 800,
    } as Partial<PersonalProfile>,
  );
  assert.equal(cloudNewerFallbackName.preferredName, 'Yusuf');
  assert.equal(cloudNewerFallbackName.wakeTime, '04:45');
  assert.equal(cloudNewerFallbackName.sleepTime, '21:45');
  assert.equal(cloudNewerFallbackName.setupCompletedAt, 900);
  assert.equal(cloudNewerFallbackName.welcomeDismissedAt, 300);
  assert.equal(cloudNewerFallbackName.updatedAt, 800);
});

test('sanitizeUserPreferencesForSync and sanitizeReadingProgressForSync strip legacy keys and keep Firestore bounds intact', () => {
  const dirtyPrefs = {
    ...basePrefs(),
    tafsirId: 169,
    reciterId: 7,
    legacyFlag: true,
    arabicFontSize: Number.NaN,
    membershipTrialStartedAt: 1000,
    membershipTrialEndsAt: 500,
  } as unknown as UserPreferences;

  const cleanPrefs = sanitizeUserPreferencesForSync(dirtyPrefs);
  const cleanPrefKeys = Object.keys(cleanPrefs);
  assert.equal(cleanPrefKeys.includes('tafsirId'), false);
  assert.equal(cleanPrefKeys.includes('reciterId'), false);
  assert.equal(cleanPrefKeys.includes('legacyFlag'), false);
  assert.ok(cleanPrefKeys.length <= 70);
  assert.equal(cleanPrefs.arabicFontSize, 30);
  assert.equal(cleanPrefs.membershipTrialStartedAt, 1000);
  assert.equal(cleanPrefs.membershipTrialEndsAt, 1000);

  const dirtyProgress = {
    ...baseProgress(),
    unknownMetric: 42,
    completedJuz: [1, 1, 99, -2, 30],
    lastSurahNumber: 999,
  } as unknown as ReadingProgress;

  const cleanProg = sanitizeReadingProgressForSync(dirtyProgress);
  const cleanProgKeys = Object.keys(cleanProg);
  assert.equal(cleanProgKeys.includes('unknownMetric'), false);
  assert.ok(cleanProgKeys.length <= 40);
  assert.deepEqual(cleanProg.completedJuz, [1, 30]);
  assert.equal(cleanProg.lastSurahNumber, 114);

  assert.deepEqual(
    findStaleUserDocKeys({
      uid: 'u1',
      preferences: {},
      progress: {},
      legacyStreak: 5,
      'foo.bar': 'legacy',
      role: 'user',
    }),
    ['legacyStreak', 'foo.bar', 'role'],
  );
  assert.equal(isFirestoreTimestampLike({ toMillis: () => 123 }), true);
  assert.equal(isFirestoreTimestampLike(1700000000000), false);
});

test('preserveExistingTrialWindow keeps exact float/positive startedAt even with missing or corrupted endsAt', () => {
  const local = basePrefs();
  local.membershipTrialStartedAt = 0;
  local.membershipTrialEndsAt = 0;

  // Missing endsAt on cloud doc with positive float startedAt
  const missingEnds = preserveExistingTrialWindow(
    { preferences: { membershipTrialStartedAt: 1735450000.25 } },
    local,
  );
  assert.equal(missingEnds.membershipTrialStartedAt, 1735450000.25);
  assert.equal(missingEnds.membershipTrialEndsAt, 1735450000.25);

  // Oversized endsAt (> 91 days) on cloud doc still locks startedAt and resets endsAt
  const oversizedEnds = preserveExistingTrialWindow(
    {
      preferences: {
        membershipTrialStartedAt: 1000.5,
        membershipTrialEndsAt: 1000.5 + 9_000_000_000,
      },
    },
    local,
  );
  assert.equal(oversizedEnds.membershipTrialStartedAt, 1000.5);
  assert.equal(oversizedEnds.membershipTrialEndsAt, 1000.5);

  // Valid float window is preserved verbatim without Math.round drift
  const validFloat = preserveExistingTrialWindow(
    {
      preferences: {
        membershipTrialStartedAt: 1735450000.25,
        membershipTrialEndsAt: 1736054800.75,
      },
    },
    local,
  );
  assert.equal(validFloat.membershipTrialStartedAt, 1735450000.25);
  assert.equal(validFloat.membershipTrialEndsAt, 1736054800.75);

  // Negative or zero cloud startedAt does not overwrite an active local trial
  const localActive = { ...local, membershipTrialStartedAt: 2000, membershipTrialEndsAt: 5000 };
  const negativeCloud = preserveExistingTrialWindow(
    { preferences: { membershipTrialStartedAt: -10, membershipTrialEndsAt: 9999 } },
    localActive,
  );
  assert.equal(negativeCloud.membershipTrialStartedAt, 2000);
  assert.equal(negativeCloud.membershipTrialEndsAt, 5000);

  // sanitizeUserPreferencesForSync preserves exact floats and clamps oversized window without rounding
  const sanitizedFloat = sanitizeUserPreferencesForSync({
    ...basePrefs(),
    membershipTrialStartedAt: 1735450000.25,
    membershipTrialEndsAt: 1735450000.25 + 9_000_000_000,
  });
  assert.equal(sanitizedFloat.membershipTrialStartedAt, 1735450000.25);
  assert.equal(sanitizedFloat.membershipTrialEndsAt, 1735450000.25 + 7_862_400_000);
});

