import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SlidingWindowRateLimiter,
  generateUnambiguousPairingCode,
  parseTvChannelBearerToken,
  sanitizeSharedDisplayScheduleInput,
  toPublicSharedDisplaySchedule,
} from '../server/tvPairing.ts';
import {
  formatStructuredLog,
  redactServerLogText,
} from '../server/logger.ts';
import {
  extractSha1FromKeytoolOutput,
  formatSha1Display,
  normalizeSha1Hex,
  verifyAndroidSigningParity,
} from '../src/utils/androidSigningCheck.ts';
import {
  isInternalAssertionFirestoreError,
  shouldRewriteWebPopupError,
} from '../src/services/firebase.ts';
import { extractQuranCitations } from '../src/components/scholar/scholarCitations.ts';
import {
  formatDesktopTrayTooltip,
  getDislikedPrayerWindow,
  getRamadanSanctuaryInfo,
} from '../src/utils/companionModes.ts';
import {
  mergeDhikrDeviceStats,
  mergeHifzCardDeterministic,
  mergeReflectionNoteDeterministic,
} from '../src/utils/syncConflictMerge.ts';
import {
  DEFAULT_THEME_ID,
  THEME_DEFINITIONS,
  getNextTheme,
  getThemeDefinition,
  isDarkTheme,
} from '../src/data/themes.ts';
import {
  buildHijriInfoFromGregorian,
  clampHijriOffset,
  getHijriMonthCalendar,
  gregorianToJdn,
  jdnToGregorian,
} from '../src/services/hijriCalendar.ts';
import {
  computeDailyPrayerSchedule,
  getCardinalDirection,
  isWithinMaghribToFajr,
  resolveSafeTimeZone,
} from '../src/services/prayerService.ts';
import {
  parseHtmlToParagraphs,
  parseSearchHighlights,
  parseTajweedMarkup,
  parseTranslationWithFootnotes,
  splitTajweedTokensByWord,
} from '../src/services/quranTextParser.ts';
import {
  createInitialHifzCard,
  formatNextReviewLabel,
  reviewHifzCard,
} from '../src/services/sm2.ts';
import {
  DEFAULT_ZAKAT_ASSETS,
  SILVER_NISAB_GRAMS,
  ZAKAT_RATE,
  calculateZakat,
} from '../src/services/zakatCalculator.ts';
import {
  PLATFORMS_CATALOG,
  getPlatformsByCategory,
} from '../src/data/platformsCatalog.ts';
import {
  compareSemver,
  evaluateUpdateStatus,
  isDevVersion,
} from '../src/utils/appVersion.ts';
import { resolveApiUrl } from '../src/utils/apiUrl.ts';
import {
  adaptWatchTasbeehMessage,
  getDefaultSyncCategoriesForTier,
  normalizeWatchPhraseId,
  normalizeWatchTimestampMs,
} from '../src/utils/watchSyncAdapter.ts';
import {
  checkFeatureAccessServer,
  verifyFirebaseIdToken,
  type ServerCatalogPolicy,
  type ServerPlusResolution,
} from '../server/entitlementGuard.ts';
import {
  MAX_CUSTOM_ISLAMIC_EVENTS,
  MAX_DISABLED_EVENT_REMINDERS,
  mergeCustomIslamicEvents,
  sanitizeCustomIslamicEvents,
  sanitizeDisabledEventReminders,
} from '../src/utils/islamicEventSanitizers.ts';
import {
  DEFAULT_REMINDER_CATEGORY_PREFS,
  filterEventsByCategory,
  getForbiddenFastingNotice,
  isEventReminderAllowed,
  isWhiteDay,
  mergeEventOverlays,
} from '../src/utils/islamicContentHelpers.ts';
import type { IslamicEventItem } from '../src/data/islamicEvents.ts';
import {
  buildUrlForAppTab,
  getHubGroupForSubTab,
  getPillarForAppTab,
  pillarToDefaultAppTab,
  popNavigationHistory,
  pushNavigationHistory,
  resolveLegacyRoute,
} from '../src/utils/navigationRoutes.ts';
import { searchUnifiedLocalContent } from '../src/utils/unifiedSearchIndex.ts';
import type { ThemeMode, UserPreferences } from '../src/types/app.ts';

function makePrefs(overrides: Partial<UserPreferences> = {}): UserPreferences {
  return {
    theme: 'mushaf',
    elderComfort: false,
    autoNightMode: false,
    script: 'uthmani',
    layout: 'verseByVerse',
    arabicFontSize: 28,
    translationFontSize: 16,
    translationIds: [131],
    showTranslation: true,
    showTranslationInMushaf: false,
    showTransliteration: true,
    autoScrollAudio: true,
    wordAudioOnTap: true,
    preferredTafsirId: 169,
    reciter: 'ar.alafasy',
    playbackSpeed: 1,
    prayerMethod: 'MuslimWorldLeague',
    asrMadhab: 'shafi',
    hijriOffsetDays: 0,
    prayerOffsets: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
    location: {
      name: 'London',
      country: 'United Kingdom',
      latitude: 51.5074,
      longitude: -0.1278,
      timeZone: 'Europe/London',
      recommendedMethod: 'MuslimWorldLeague',
    },
    dailyGoalUnit: 'pages',
    dailyGoalTarget: 4,
    khatamTargetDays: 30,
    bookmarkFolders: [],
    pinnedVerses: [],
    telemetryOptOut: false,
    notificationsEnabled: false,
    prayerReminderMinutes: 10,
    hifzReminderEnabled: false,
    membershipTier: 'free',
    membershipStatus: 'free',
    membershipBillingCycle: 'monthly',
    membershipTrialStartedAt: 0,
    membershipTrialEndsAt: 0,
    recitationVoiceEnabled: false,
    recitationCaptionsEnabled: true,
    recitationVoiceName: 'Kore',
    recitationFeedbackLanguage: 'english',
    ...overrides,
  };
}

test('calculateZakat: silver & gold nisab thresholds, debt deduction, and input sanitization', () => {
  const below = calculateZakat({
    ...DEFAULT_ZAKAT_ASSETS,
    cashAndBank: 10000,
    silverPricePerGram: 100,
    nisabStandard: 'silver',
  });
  assert.equal(below.nisabThreshold, SILVER_NISAB_GRAMS * 100);
  assert.equal(below.isNisabMet, false);
  assert.equal(below.zakatDue, 0);

  const above = calculateZakat({
    ...DEFAULT_ZAKAT_ASSETS,
    cashAndBank: 100_000,
    goldGrams: 10,
    goldPricePerGram: 7500,
    silverGrams: 0,
    silverPricePerGram: 100,
    investmentsAndShares: 25_000,
    businessInventory: 0,
    shortTermDebts: 25_000,
    nisabStandard: 'silver',
  });
  assert.equal(above.grossZakatableAssets, 200_000);
  assert.equal(above.netZakatableWealth, 175_000);
  assert.equal(above.isNisabMet, true);
  assert.equal(above.zakatDue, Math.round(175_000 * ZAKAT_RATE * 100) / 100);

  const sanitized = calculateZakat({
    ...DEFAULT_ZAKAT_ASSETS,
    cashAndBank: -5000,
    goldGrams: Number.NaN,
    shortTermDebts: Number.POSITIVE_INFINITY,
  });
  assert.equal(sanitized.grossZakatableAssets, 0);
  assert.equal(sanitized.netZakatableWealth, 0);
  assert.equal(sanitized.zakatDue, 0);
});

test('SM-2 Hifz spaced repetition: progression, lapse reset, and ease clamping', () => {
  const initial = createInitialHifzCard({
    id: 'quran-1-1',
    type: 'quran',
    referenceKey: '1:1',
    title: 'Al-Fatihah 1:1',
    arabic: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ',
    translation: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.',
  });
  assert.equal(initial.easeFactor, 2.5);
  assert.equal(initial.repetitions, 0);
  assert.equal(initial.masteryPercent, 10);

  const rev1 = reviewHifzCard(initial, 4);
  assert.equal(rev1.repetitions, 1);
  assert.equal(rev1.intervalDays, 1);

  const rev2 = reviewHifzCard(rev1, 4);
  assert.equal(rev2.repetitions, 2);
  assert.equal(rev2.intervalDays, 6);

  const rev3 = reviewHifzCard(rev2, 5);
  assert.equal(rev3.repetitions, 3);
  assert.equal(rev3.intervalDays, Math.round(6 * rev2.easeFactor));
  assert.ok(rev3.easeFactor >= 1.3 && rev3.easeFactor <= 5.0);
  assert.ok(rev3.masteryPercent <= 100);

  const lapsed = reviewHifzCard(rev3, 1);
  assert.equal(lapsed.repetitions, 0);
  assert.equal(lapsed.intervalDays, 1);
  assert.ok(lapsed.nextReviewAt - Date.now() <= 11 * 60 * 1000);
  assert.equal(formatNextReviewLabel(Date.now() - 1000), 'Due now');
});

test('quranTextParser: Tajweed tokens, footnotes, HTML stripping, and search highlights', () => {
  const rawTajweed =
    '<tajweed class=ghunnah>إِنَّ</tajweed> <script>alert(1)</script><tajweed class="qalqalah">قُلْ</tajweed> <span class=end>١</span>';
  const tokens = parseTajweedMarkup(rawTajweed);
  assert.equal(tokens.some((t) => t.category === 'ghunnah' && t.text === 'إِنَّ'), true);
  assert.equal(tokens.some((t) => t.category === 'qalqalah' && t.text === 'قُلْ'), true);
  assert.equal(tokens.some((t) => t.text.includes('script') || t.text.includes('١')), false);

  const wordGroups = splitTajweedTokensByWord(rawTajweed);
  assert.equal(wordGroups.length, 2);

  const translationSegs = parseTranslationWithFootnotes(
    'Guidance for the mindful.<sup foot_note=195932>1</sup> <img src=x onerror=alert(1)>',
  );
  assert.equal(translationSegs[0].kind, 'text');
  assert.deepEqual(translationSegs[1], { kind: 'footnote', id: '195932', marker: '1' });
  assert.equal(
    translationSegs.some((seg) => seg.kind === 'text' && seg.text.includes('<img')),
    false,
  );

  const paragraphs = parseHtmlToParagraphs(
    '<h2>Title</h2><p>First &amp; best paragraph.<script>bad()</script></p><p>Second paragraph.</p>',
  );
  assert.deepEqual(paragraphs, ['Title', 'First & best paragraph.bad()', 'Second paragraph.']);

  const highlights = parseSearchHighlights('Seek <em>mercy</em> and <b>peace</b>');
  assert.deepEqual(highlights, [
    { text: 'Seek ', highlighted: false },
    { text: 'mercy', highlighted: true },
    { text: ' and peace', highlighted: false },
  ]);
});

test('prayerService: chronological schedule, Qibla accuracy, timezone aliases, and Maghrib-Fajr window', () => {
  assert.equal(resolveSafeTimeZone('Asia/Calcutta'), 'Asia/Kolkata');
  assert.equal(resolveSafeTimeZone('Invalid/Zone'), undefined);

  const londonPrefs = makePrefs();
  const sampleDate = new Date('2026-06-15T12:00:00Z');
  const schedule = computeDailyPrayerSchedule(londonPrefs, sampleDate);

  assert.equal(schedule.items.length, 6);
  for (let i = 1; i < schedule.items.length; i++) {
    assert.ok(
      schedule.items[i].time.getTime() > schedule.items[i - 1].time.getTime(),
      `Expected ${schedule.items[i].key} to be after ${schedule.items[i - 1].key}`,
    );
  }
  // London Qibla is roughly ESE (~119 degrees)
  assert.ok(schedule.qiblaDegrees > 115 && schedule.qiblaDegrees < 123);
  assert.equal(getCardinalDirection(schedule.qiblaDegrees), 'SE');

  // Noon UTC in London in June is daytime (not Maghrib-to-Fajr)
  const daytime = isWithinMaghribToFajr(londonPrefs, new Date('2026-06-15T12:00:00Z'));
  assert.equal(daytime.isNight, false);

  // 23:30 UTC in London in June is after Maghrib (~21:20 BST)
  const nightTime = isWithinMaghribToFajr(londonPrefs, new Date('2026-06-15T22:30:00Z'));
  assert.equal(nightTime.isNight, true);
});

test('hijriCalendar: offset clamping, JDN roundtrip, and special day detection', () => {
  assert.equal(clampHijriOffset(-5), -2);
  assert.equal(clampHijriOffset(9), 2);
  assert.equal(clampHijriOffset(Number.NaN), 0);

  const samples = [
    { year: 2024, month: 2, day: 29 },
    { year: 2026, month: 1, day: 1 },
    { year: 2026, month: 12, day: 31 },
  ];
  for (const g of samples) {
    const jdn = gregorianToJdn(g.year, g.month, g.day);
    assert.deepEqual(jdnToGregorian(jdn), g);
  }

  const info = buildHijriInfoFromGregorian({ year: 2026, month: 6, day: 19 }, 0);
  assert.equal(info.isFriday, true);
  assert.ok(info.specialEvents.includes("Jumu'ah · Al-Kahf"));

  const ramadanCalendar = getHijriMonthCalendar(1447, 9, 0);
  assert.equal(ramadanCalendar.month, 9);
  assert.ok(ramadanCalendar.days.length === 29 || ramadanCalendar.days.length === 30);
});

test('themes: default Mushaf theme, 8 complete themes, dark classification, and cycling', () => {
  assert.equal(DEFAULT_THEME_ID, 'mushaf');
  assert.equal(THEME_DEFINITIONS.length, 8);
  assert.equal(isDarkTheme('dark'), true);
  assert.equal(isDarkTheme('oled'), true);
  assert.equal(isDarkTheme('mushaf'), false);
  assert.equal(isDarkTheme('elder'), false);
  assert.equal(getThemeDefinition('unknown' as never).id, 'mushaf');

  let cursor: ThemeMode = DEFAULT_THEME_ID;
  const visited = new Set<string>();
  for (let i = 0; i < THEME_DEFINITIONS.length; i++) {
    visited.add(cursor);
    cursor = getNextTheme(cursor).id;
  }
  assert.equal(visited.size, THEME_DEFINITIONS.length);
  assert.equal(cursor, DEFAULT_THEME_ID);
});

test('server entitlementGuard: quota, Plus/Add-On checks, paused feature, and admin bypass', () => {
  const catalog: ServerCatalogPolicy = {
    premiumMembershipEnabled: true,
    interactivePreviewEnabled: false,
    trialEnabled: true,
    trialDays: 7,
    features: {
      ai_recitation_tutor: {
        id: 'ai_recitation_tutor',
        enabled: true,
        accessMode: 'metered_free_plus_unlimited',
        freeDailyQuota: 3,
        plusDailyQuota: 15,
      },
      ai_recitation_voice: {
        id: 'ai_recitation_voice',
        enabled: true,
        accessMode: 'plus_only',
        freeDailyQuota: 0,
        plusDailyQuota: 0,
      },
      ai_recitation_personas: {
        id: 'ai_recitation_personas',
        enabled: true,
        accessMode: 'plus_only',
        freeDailyQuota: 0,
        plusDailyQuota: 0,
      },
      ai_recitation_bilingual: {
        id: 'ai_recitation_bilingual',
        enabled: true,
        accessMode: 'plus_only',
        freeDailyQuota: 0,
        plusDailyQuota: 0,
      },
      ai_scholar_qa: {
        id: 'ai_scholar_qa',
        enabled: true,
        accessMode: 'metered_free_plus_unlimited',
        freeDailyQuota: 5,
        plusDailyQuota: 20,
      },
    },
    addons: {
      voice_coach: {
        id: 'voice_coach',
        enabled: true,
        unlockedFeatures: ['ai_recitation_voice', 'ai_recitation_personas', 'ai_recitation_bilingual'],
        recitationDailyBonus: 10,
        voiceDailyQuota: 20,
        scholarDailyBonus: 0,
      },
      deep_scholar: {
        id: 'deep_scholar',
        enabled: true,
        unlockedFeatures: [],
        recitationDailyBonus: 0,
        voiceDailyQuota: 0,
        scholarDailyBonus: 30,
      },
      extra_quota: {
        id: 'extra_quota',
        enabled: true,
        unlockedFeatures: [],
        recitationDailyBonus: 15,
        voiceDailyQuota: 0,
        scholarDailyBonus: 15,
      },
    },
  };

  const freeUser: ServerPlusResolution = {
    isPlus: false,
    isSuperAdminBypass: false,
    activeAddonIds: [],
    source: 'free',
  };
  const plusUserWithExtra: ServerPlusResolution = {
    isPlus: true,
    isSuperAdminBypass: false,
    activeAddonIds: ['extra_quota'],
    source: 'trial',
  };
  const adminBypass: ServerPlusResolution = {
    isPlus: true,
    isSuperAdminBypass: true,
    activeAddonIds: ['voice_coach', 'deep_scholar', 'extra_quota'],
    source: 'super_admin',
  };

  const freeBlocked = checkFeatureAccessServer('ai_recitation_tutor', catalog, freeUser, {
    dateKey: '2026-12-18',
    recitationCount: 3,
    voiceCount: 0,
    scholarCount: 0,
  });
  assert.equal(freeBlocked.allowed, false);
  assert.equal(freeBlocked.statusCode, 429);
  assert.equal(freeBlocked.code, 'QUOTA_REACHED');

  const voiceBlocked = checkFeatureAccessServer('ai_recitation_voice', catalog, plusUserWithExtra, {
    dateKey: '2026-12-18',
    recitationCount: 0,
    voiceCount: 0,
    scholarCount: 0,
  });
  assert.equal(voiceBlocked.allowed, false);
  assert.equal(voiceBlocked.statusCode, 403);
  assert.equal(voiceBlocked.recommendedPackId, 'voice_coach');

  const plusBoosted = checkFeatureAccessServer('ai_recitation_tutor', catalog, plusUserWithExtra, {
    dateKey: '2026-12-18',
    recitationCount: 18,
    voiceCount: 0,
    scholarCount: 0,
  });
  assert.equal(plusBoosted.allowed, true);
  assert.equal(plusBoosted.dailyLimit, 30);
  assert.equal(plusBoosted.remainingToday, 12);

  const superAdminAllowed = checkFeatureAccessServer('ai_recitation_voice', catalog, adminBypass, {
    dateKey: '2026-12-18',
    recitationCount: 500,
    voiceCount: 500,
    scholarCount: 500,
  });
  assert.equal(superAdminAllowed.allowed, true);
  assert.equal(superAdminAllowed.dailyLimit, 999);
});

test('islamicEventSanitizers: bounds, clamping, dedupe, invalid rejection, and cloud merge', () => {
  const sanitized = sanitizeCustomIslamicEvents([
    {
      id: 'custom_1',
      title: '  Family Iftar  ',
      arabicTitle: 'إفطار عائلي',
      category: 'invalid_category',
      hijriMonth: 19,
      hijriDay: -3,
      description: 'x'.repeat(500),
      reminderEnabled: false,
      completed: 1,
    },
    // Duplicate ID must be dropped
    { id: 'custom_1', title: 'Duplicate', hijriMonth: 9, hijriDay: 5 },
    // Unsafe ID must be rejected
    { id: '../bad id', title: 'Invalid ID', hijriMonth: 9, hijriDay: 5 },
    // Missing title / NaN date must be rejected
    { id: 'empty_title', title: '   ', hijriMonth: 9, hijriDay: 5 },
    { id: 'nan_day', title: 'Bad Day', hijriMonth: 9, hijriDay: Number.NaN },
  ]);

  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].id, 'custom_1');
  assert.equal(sanitized[0].title, 'Family Iftar');
  assert.equal(sanitized[0].category, 'custom');
  assert.equal(sanitized[0].hijriMonth, 12);
  assert.equal(sanitized[0].hijriDay, 1);
  assert.equal(sanitized[0].description.length, 400);
  assert.equal(sanitized[0].reminderEnabled, false);
  assert.equal(sanitized[0].completed, true);
  assert.equal(sanitized[0].isCustom, true);

  const many = Array.from({ length: MAX_CUSTOM_ISLAMIC_EVENTS + 15 }, (_, idx) => ({
    id: `ev_${idx}`,
    title: `Event ${idx}`,
    category: 'task',
    hijriMonth: 9,
    hijriDay: (idx % 30) + 1,
  }));
  assert.equal(sanitizeCustomIslamicEvents(many).length, MAX_CUSTOM_ISLAMIC_EVENTS);

  const disabled = sanitizeDisabledEventReminders([
    'muharram_1',
    'muharram_1',
    'bad id with spaces',
    '',
    42,
    ...Array.from({ length: MAX_DISABLED_EVENT_REMINDERS + 10 }, (_, idx) => `id_${idx}`),
  ]);
  assert.equal(disabled.length, MAX_DISABLED_EVENT_REMINDERS);
  assert.equal(disabled[0], 'muharram_1');

  const merged = mergeCustomIslamicEvents(
    [{ id: 'shared', title: 'Cloud Version', hijriMonth: 9, hijriDay: 10, category: 'task' }],
    [
      { id: 'shared', title: 'Local Version', hijriMonth: 9, hijriDay: 11, category: 'task' },
      { id: 'local_only', title: 'Offline Task', hijriMonth: 10, hijriDay: 2, category: 'task' },
    ],
  );
  assert.equal(merged.length, 2);
  assert.equal(merged.find((e) => e.id === 'shared')?.title, 'Cloud Version');
  assert.equal(merged.find((e) => e.id === 'local_only')?.title, 'Offline Task');
});

test('verifyFirebaseIdToken: cleanly rejects missing, malformed, and non-RS256 tokens without throwing', async () => {
  assert.equal(await verifyFirebaseIdToken(undefined), null);
  assert.equal(await verifyFirebaseIdToken('Basic abc123'), null);
  assert.equal(await verifyFirebaseIdToken('Bearer not-a-jwt'), null);
  const noneHeader = Buffer.from(JSON.stringify({ alg: 'none', kid: 'test' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: 'user1' })).toString('base64url');
  assert.equal(await verifyFirebaseIdToken(`Bearer ${noneHeader}.${payload}.sig`), null);
});

test('islamicContentHelpers: forbidden fasts, White Days, reminder gating, filtering, and overlay merge', () => {
  // Forbidden fasting days
  assert.ok(getForbiddenFastingNotice(10, 1)?.title.includes('Eid al-Fitr'));
  assert.ok(getForbiddenFastingNotice(12, 10)?.title.includes('Eid al-Adha'));
  assert.ok(getForbiddenFastingNotice(12, 11)?.title.includes('Tashreeq'));
  assert.ok(getForbiddenFastingNotice(12, 12)?.title.includes('Tashreeq'));
  assert.ok(getForbiddenFastingNotice(12, 13)?.title.includes('Tashreeq'));
  assert.equal(getForbiddenFastingNotice(10, 2), null);
  assert.equal(getForbiddenFastingNotice(12, 9), null);
  assert.equal(getForbiddenFastingNotice(9, 15), null);

  // White Days (Ayyam al-Beed)
  assert.equal(isWhiteDay(12), false);
  assert.equal(isWhiteDay(13), true);
  assert.equal(isWhiteDay(14), true);
  assert.equal(isWhiteDay(15), true);
  assert.equal(isWhiteDay(16), false);

  const sampleEvents: IslamicEventItem[] = [
    {
      id: 'ramadan_1',
      title: 'Ramadan',
      arabicTitle: 'رمضان',
      category: 'worship',
      hijriMonth: 9,
      hijriDay: 1,
      gregorianApprox: 'Mar',
      description: '',
      virtueOrSignificance: '',
      rulingType: 'fard',
      reminderEnabled: true,
    },
    {
      id: 'muharram_10',
      title: 'Ashura',
      arabicTitle: 'عاشوراء',
      category: 'worship',
      hijriMonth: 1,
      hijriDay: 10,
      gregorianApprox: 'Jul',
      description: '',
      virtueOrSignificance: '',
      rulingType: 'sunnah_nafl',
      reminderEnabled: true,
    },
    {
      id: 'tashreeq_11_13',
      title: 'Days of Tashreeq',
      arabicTitle: 'أيام التشريق',
      category: 'festival',
      hijriMonth: 12,
      hijriDay: 11,
      gregorianApprox: 'Jun',
      description: '',
      virtueOrSignificance: '',
      rulingType: 'forbidden_fast',
      reminderEnabled: false,
    },
    {
      id: 'badr_17',
      title: 'Battle of Badr',
      arabicTitle: 'غزوة بدر',
      category: 'historical',
      hijriMonth: 9,
      hijriDay: 17,
      gregorianApprox: 'Mar',
      description: '',
      virtueOrSignificance: '',
      rulingType: 'historical',
      reminderEnabled: true,
    },
    {
      id: 'custom_task',
      title: 'Charity',
      arabicTitle: 'صدقة',
      category: 'task',
      hijriMonth: 9,
      hijriDay: 5,
      gregorianApprox: 'Custom',
      description: '',
      virtueOrSignificance: '',
      reminderEnabled: true,
      completed: true,
      isCustom: true,
    },
  ];

  // Reminder gating
  const disabledNone = new Set<string>();
  const disabledRamadan = new Set<string>(['ramadan_1']);
  assert.equal(isEventReminderAllowed(sampleEvents[0], disabledNone, DEFAULT_REMINDER_CATEGORY_PREFS), true);
  assert.equal(isEventReminderAllowed(sampleEvents[0], disabledRamadan, DEFAULT_REMINDER_CATEGORY_PREFS), false);
  // Explicit reminderEnabled: false must be respected
  assert.equal(isEventReminderAllowed(sampleEvents[2], disabledNone, DEFAULT_REMINDER_CATEGORY_PREFS), false);
  // Historical events are opt-in (off by default)
  assert.equal(isEventReminderAllowed(sampleEvents[3], disabledNone, DEFAULT_REMINDER_CATEGORY_PREFS), false);
  assert.equal(
    isEventReminderAllowed(sampleEvents[3], disabledNone, {
      ...DEFAULT_REMINDER_CATEGORY_PREFS,
      historicalMilestones: true,
    }),
    true,
  );
  // Sunnah fast events respect sunnahFasts toggle
  assert.equal(
    isEventReminderAllowed(sampleEvents[1], disabledNone, {
      ...DEFAULT_REMINDER_CATEGORY_PREFS,
      sunnahFasts: false,
    }),
    false,
  );
  // Completed custom tasks do not fire reminders
  assert.equal(isEventReminderAllowed(sampleEvents[4], disabledNone, DEFAULT_REMINDER_CATEGORY_PREFS), false);

  // Category filtering
  assert.equal(filterEventsByCategory(sampleEvents, 'all').length, 5);
  assert.equal(filterEventsByCategory(sampleEvents, 'forbidden_fast').length, 1);
  assert.equal(filterEventsByCategory(sampleEvents, 'forbidden_fast')[0].id, 'tashreeq_11_13');
  assert.equal(filterEventsByCategory(sampleEvents, 'task').length, 1);
  assert.equal(filterEventsByCategory(sampleEvents, 'historical').length, 1);

  // Remote Config overlay merging safety
  assert.equal(mergeEventOverlays(sampleEvents, '{bad-json').length, sampleEvents.length);
  assert.equal(mergeEventOverlays(sampleEvents, '{}').length, sampleEvents.length);
  const overlay = JSON.stringify([
    // Duplicate of canonical ID must be ignored
    { id: 'ramadan_1', title: 'Override Attempt', category: 'worship', hijriMonth: 9, hijriDay: 1 },
    // Out-of-range month/day must be ignored
    { id: 'bad_month', title: 'Bad Month', category: 'worship', hijriMonth: 13, hijriDay: 1 },
    { id: 'bad_day', title: 'Bad Day', category: 'worship', hijriMonth: 9, hijriDay: 31 },
    // Unsafe ID must be ignored
    { id: '../evil', title: 'Unsafe', category: 'worship', hijriMonth: 9, hijriDay: 2 },
    // Valid item + duplicate of itself
    {
      id: 'community_drive',
      title: 'Community Food Drive',
      category: 'worship',
      hijriMonth: 9,
      hijriDay: 12,
      rulingType: 'sunnah_nafl',
      sources: ['Local Mosque'],
    },
    { id: 'community_drive', title: 'Duplicate Overlay', category: 'worship', hijriMonth: 9, hijriDay: 12 },
    // Extra items to verify strict 20-item slice cap
    ...Array.from({ length: 25 }, (_, i) => ({
      id: `extra_${i}`,
      title: `Extra ${i}`,
      category: 'historical',
      hijriMonth: 1,
      hijriDay: (i % 28) + 1,
    })),
  ]);
  const merged = mergeEventOverlays(sampleEvents, overlay);
  // 20 raw items sliced: 4 invalid + 1 duplicate = 5 skipped -> 15 added
  assert.equal(merged.length, sampleEvents.length + 15);
  assert.ok(merged.some((e) => e.id === 'rc_community_drive'));
  assert.equal(merged.filter((e) => e.id === 'rc_community_drive').length, 1);
  assert.equal(merged.find((e) => e.id === 'ramadan_1')?.title, 'Ramadan');
});

test('navigationRoutes: standalone Quran/Hadith pillars, Hub groups, and zero-loss legacy URL redirects', () => {
  assert.equal(getPillarForAppTab('home'), 'home');
  assert.equal(getPillarForAppTab('read'), 'quran');
  assert.equal(getPillarForAppTab('quran'), 'quran');
  assert.equal(getPillarForAppTab('hadith'), 'hadith');
  assert.equal(getPillarForAppTab('hifz'), 'hub');
  assert.equal(getPillarForAppTab('recitation'), 'hub');
  assert.equal(getPillarForAppTab('worship'), 'worship');
  assert.equal(getPillarForAppTab('learn'), 'hub');
  assert.equal(getPillarForAppTab('scholar'), 'hub');
  assert.equal(getPillarForAppTab('hub'), 'hub');
  assert.equal(getPillarForAppTab('settings'), 'settings');
  assert.equal(getPillarForAppTab('admin'), 'admin');

  assert.equal(pillarToDefaultAppTab('quran'), 'quran');
  assert.equal(pillarToDefaultAppTab('hadith'), 'hadith');
  assert.equal(pillarToDefaultAppTab('hub'), 'hub');
  assert.equal(pillarToDefaultAppTab('settings'), 'settings');

  // Hub 4-group mapping
  assert.equal(getHubGroupForSubTab('overview'), 'overview');
  assert.equal(getHubGroupForSubTab('guides'), 'study');
  assert.equal(getHubGroupForSubTab('lessons'), 'study');
  assert.equal(getHubGroupForSubTab('topics'), 'study');
  assert.equal(getHubGroupForSubTab('scholar'), 'study');
  assert.equal(getHubGroupForSubTab('hifz'), 'practice');
  assert.equal(getHubGroupForSubTab('tutor'), 'practice');
  assert.equal(getHubGroupForSubTab('saved'), 'library');
  assert.equal(getHubGroupForSubTab('goals'), 'library');
  assert.equal(getHubGroupForSubTab('stats'), 'library');
  assert.equal(getHubGroupForSubTab('reminders'), 'alerts');

  // Legacy redirects
  assert.deepEqual(resolveLegacyRoute('quran'), { tab: 'quran', pillar: 'quran' });
  assert.deepEqual(resolveLegacyRoute('hadith'), { tab: 'hadith', pillar: 'hadith' });
  assert.deepEqual(resolveLegacyRoute('read'), { tab: 'quran', pillar: 'quran' });
  assert.deepEqual(resolveLegacyRoute('read', 'hadith'), { tab: 'hadith', pillar: 'hadith' });
  assert.deepEqual(resolveLegacyRoute('read', 'hifz'), {
    tab: 'hifz',
    pillar: 'hub',
    hubGroup: 'practice',
    hubTab: 'hifz',
  });
  assert.deepEqual(resolveLegacyRoute('read', 'tutor'), {
    tab: 'recitation',
    pillar: 'hub',
    hubGroup: 'practice',
    hubTab: 'tutor',
  });
  assert.deepEqual(resolveLegacyRoute('hifz'), {
    tab: 'hifz',
    pillar: 'hub',
    hubGroup: 'practice',
    hubTab: 'hifz',
  });
  assert.deepEqual(resolveLegacyRoute('recitation'), {
    tab: 'recitation',
    pillar: 'hub',
    hubGroup: 'practice',
    hubTab: 'tutor',
  });
  assert.deepEqual(resolveLegacyRoute('scholar'), {
    tab: 'scholar',
    pillar: 'hub',
    hubGroup: 'study',
    hubTab: 'scholar',
  });
  assert.deepEqual(resolveLegacyRoute('settings'), { tab: 'settings', pillar: 'settings' });
  assert.deepEqual(resolveLegacyRoute('account'), { tab: 'settings', pillar: 'settings' });
  assert.equal(resolveLegacyRoute('worship', 'qibla')?.prayerMode, 'qibla');
  assert.equal(resolveLegacyRoute('worship', 'tasbeeh')?.worshipTab, 'dhikr');
  assert.equal(resolveLegacyRoute('worship', 'zakat')?.fastingZakatMode, 'zakat');
  assert.equal(resolveLegacyRoute('worship', 'calendar')?.worshipTab, 'calendar');
  assert.equal(resolveLegacyRoute('learn', 'names')?.worshipTab, 'dhikr');
  assert.equal(resolveLegacyRoute('learn', 'names')?.dhikrMode, 'names');
  assert.equal(resolveLegacyRoute('learn', 'guides')?.tab, 'learn');
  assert.deepEqual(resolveLegacyRoute('learn', 'guides')?.hubGroup, 'study');
  assert.equal(resolveLegacyRoute('learn', 'lessons')?.hubTab, 'lessons');
  assert.equal(resolveLegacyRoute('learn', 'topics')?.hubTab, 'topics');
  assert.equal(resolveLegacyRoute('learn', 'scholar')?.tab, 'scholar');
  assert.equal(resolveLegacyRoute('learn', 'khatam')?.tab, 'hub');
  assert.equal(resolveLegacyRoute('learn', 'khatam')?.hubGroup, 'library');
  assert.equal(resolveLegacyRoute('learn', 'khatam')?.hubTab, 'goals');
  assert.equal(resolveLegacyRoute('learn', 'insights')?.hubTab, 'stats');
  assert.equal(resolveLegacyRoute('learn', 'bookmarks')?.hubTab, 'saved');
  assert.equal(resolveLegacyRoute('hub')?.hubTab, 'overview');
  assert.equal(resolveLegacyRoute('hub')?.hubGroup, 'overview');
  assert.equal(resolveLegacyRoute('hub', 'study')?.tab, 'learn');
  assert.equal(resolveLegacyRoute('hub', 'practice')?.tab, 'hifz');
  assert.equal(resolveLegacyRoute('hub', 'library')?.hubTab, 'saved');
  assert.equal(resolveLegacyRoute('hub', 'alerts')?.hubTab, 'reminders');
  assert.equal(resolveLegacyRoute('hub', 'reminders')?.hubTab, 'reminders');
  assert.equal(resolveLegacyRoute('reminders')?.hubTab, 'reminders');
  assert.equal(resolveLegacyRoute('alerts')?.hubTab, 'reminders');
  assert.equal(resolveLegacyRoute('devices')?.hubTab, 'devices');
  assert.equal(resolveLegacyRoute('invalid-tab'), null);

  // Navigation history stack & URL normalization
  let stack = pushNavigationHistory(['home'], 'quran');
  stack = pushNavigationHistory(stack, 'quran'); // duplicate suppressed
  stack = pushNavigationHistory(stack, 'scholar');
  stack = pushNavigationHistory(stack, 'settings');
  assert.deepEqual(stack, ['home', 'quran', 'scholar', 'settings']);
  const firstPop = popNavigationHistory(stack, 'settings');
  assert.equal(firstPop.targetTab, 'scholar');
  const secondPop = popNavigationHistory(firstPop.nextHistory, 'scholar');
  assert.equal(secondPop.targetTab, 'quran');
  assert.equal(
    buildUrlForAppTab('/', '?tab=scholar&section=study&markPrayed=fajr', '', 'settings'),
    '/?tab=settings',
  );
  assert.equal(buildUrlForAppTab('/', '?tab=settings&env=dev', '#top', 'home'), '/?env=dev#top');
  assert.equal(buildUrlForAppTab('/', '', '', 'hub', 'reminders'), '/?tab=hub&section=reminders');
  assert.equal(buildUrlForAppTab('/', '', '', 'hub', 'devices'), '/?tab=hub&section=devices');
});

test('unifiedSearchIndex: indexes guides, duas, adhkar, topics, lessons, and events offline', () => {
  const hits = searchUnifiedLocalContent('janazah', {
    guides: [
      {
        id: 'janazah_salah',
        title: 'Salat al-Janazah',
        arabicTitle: 'صلاة الجنازة',
        subtitle: 'Funeral prayer for adult male, female & child',
        overview: 'Collective obligation (Fard Kifayah) funeral prayer.',
        steps: [],
      },
      {
        id: 'wudu',
        title: 'Wudu',
        arabicTitle: 'الوضوء',
        subtitle: 'Ablution',
        overview: 'Ritual ablution before Salah.',
        steps: [],
      },
    ],
    duas: [
      {
        id: 'dua_janazah',
        title: 'Dua for the Deceased',
        category: 'Distress & Istikhara',
        arabic: 'اللَّهُمَّ اغْفِرْ لَهُ',
        transliteration: 'Allahummaghfir lahu',
        translation: 'O Allah forgive him',
        source: 'Sahih Muslim',
        grade: 'Sahih',
        occasionNote: 'Recited during Salat al-Janazah',
      },
    ],
    adhkar: [
      {
        id: 'dhikr_1',
        period: 'morning',
        title: 'Sayyid al-Istighfar',
        arabic: 'اللَّهُمَّ أَنْتَ رَبِّي',
        transliteration: 'Allahumma anta rabbi',
        translation: 'O Allah You are my Lord',
        repeatCount: 1,
        source: 'Sahih al-Bukhari',
      },
    ],
    topics: [
      {
        id: 'topic_patience',
        title: 'Patience in Loss',
        arabicTitle: 'الصبر',
        summary: 'Comfort during grief and janazah',
        verseKeys: ['2:156'],
        hadithKeywords: ['patience', 'funeral'],
        nameNumbers: [99],
      },
    ],
    lessons: [
      {
        id: 'lesson_1',
        category: 'Seerah',
        title: 'Mercy in Trials',
        summary: 'Prophetic example',
        explanation: 'Steadfastness with prophetic mercy.',
        actionStep: 'Stay steadfast',
        source: 'Sahih al-Bukhari',
      },
    ],
    events: [
      {
        id: 'badr_17',
        title: 'Battle of Badr',
        arabicTitle: 'غزوة بدر',
        category: 'historical',
        hijriMonth: 9,
        hijriDay: 17,
        gregorianApprox: 'Mar',
        description: 'Key historical event',
        virtueOrSignificance: '',
        reminderEnabled: false,
      },
    ],
  });

  assert.equal(hits.filter((h) => h.kind === 'guide').length, 1);
  assert.equal(hits.filter((h) => h.kind === 'guide')[0].targetId, 'janazah_salah');
  assert.equal(hits.filter((h) => h.kind === 'dua').length, 1);
  assert.equal(hits.filter((h) => h.kind === 'topic').length, 1);
  assert.equal(hits.filter((h) => h.kind === 'event').length, 0);
  // Short query returns empty
  assert.equal(
    searchUnifiedLocalContent('j', {
      guides: [],
      duas: [],
      adhkar: [],
      topics: [],
      lessons: [],
      events: [],
    }).length,
    0,
  );
});

test('apiUrl: resolves relative same-origin and absolute cross-origin URLs', () => {
  assert.equal(resolveApiUrl('', '/api/ai/scholar'), '/api/ai/scholar');
  assert.equal(resolveApiUrl('', 'api/ai/scholar'), '/api/ai/scholar');
  assert.equal(resolveApiUrl('https://nimat-ai.web.app/', '/api/ai/recitation'), 'https://nimat-ai.web.app/api/ai/recitation');
  assert.equal(resolveApiUrl('https://nimat-ai.web.app///', 'api/admin/refresh-policy'), 'https://nimat-ai.web.app/api/admin/refresh-policy');
});

test('appVersion: compareSemver, isDevVersion, and offline-safe evaluateUpdateStatus', () => {
  assert.equal(compareSemver('2.4.0', '2.4.0'), 0);
  assert.equal(compareSemver('v2.4.0', '2.4.1'), -1);
  assert.equal(compareSemver('2.5.0', '2.4.9'), 1);
  assert.equal(compareSemver('2.4.1-dev.1', '2.4.1'), -1);
  assert.equal(compareSemver('2.4.1-dev.2', '2.4.1-dev.10'), -1);
  assert.equal(compareSemver('2.4.1', '2.4.1-dev.99'), 1);

  assert.equal(isDevVersion('2.4.0-dev.local'), true);
  assert.equal(isDevVersion('2.4.0-dev.14'), true);
  assert.equal(isDevVersion('2.4.0'), false);

  const policy = {
    latestVersion: '2.5.0',
    minRequiredVersion: '2.3.0',
    updateUrl: 'https://nimat-ai.web.app',
  };
  assert.equal(evaluateUpdateStatus('2.5.0', policy, true), 'none');
  assert.equal(evaluateUpdateStatus('2.4.0', policy, true), 'soft');
  assert.equal(evaluateUpdateStatus('2.2.9', policy, true), 'force');
  // Offline sacred core must never be locked out
  assert.equal(evaluateUpdateStatus('2.0.0', policy, false), 'none');
  assert.equal(evaluateUpdateStatus('2.0.0', null, true), 'none');
});

test('platformsCatalog: covers all categories with valid HTTPS links or empty placeholders', () => {
  assert.ok(PLATFORMS_CATALOG.length >= 10);
  assert.equal(getPlatformsByCategory('web').length, 1);
  assert.equal(getPlatformsByCategory('mobile').length, 2);
  assert.equal(getPlatformsByCategory('desktop').length, 3);
  assert.equal(getPlatformsByCategory('watch').length, 2);
  assert.equal(getPlatformsByCategory('tv').length, 2);

  for (const item of PLATFORMS_CATALOG) {
    if (item.downloadUrl.trim().length > 0) {
      const parsed = new URL(item.downloadUrl);
      assert.equal(
        parsed.protocol,
        'https:',
        `Invalid downloadUrl for ${item.id}: ${item.downloadUrl}`,
      );
    }
  }
});

test('watchSyncAdapter: normalizes Wear OS / watchOS phrases, epoch seconds, and v1/v2 deltas idempotently', () => {
  assert.equal(normalizeWatchPhraseId('Allahu Akbar'), 'allahuakbar');
  assert.equal(normalizeWatchPhraseId('allahu_akbar'), 'allahuakbar');
  assert.equal(normalizeWatchPhraseId('SubhanAllah'), 'subhanallah');
  assert.equal(normalizeWatchTimestampMs(1_760_000_000), 1_760_000_000_000);
  assert.equal(normalizeWatchTimestampMs(1_760_000_000_123), 1_760_000_000_123);

  // First watchOS message (epoch seconds)
  const r1 = adaptWatchTasbeehMessage(
    {
      deviceId: 'watch_ios_1',
      phraseRaw: 'Allahu Akbar',
      count: 10,
      timestampRaw: 1_760_000_000,
      dateKey: '2026-12-22',
    },
    undefined,
  );
  assert.equal(r1.payload?.phraseId, 'allahuakbar');
  assert.equal(r1.payload?.delta, 10);
  assert.equal(r1.payload?.updatedAtMs, 1_760_000_000_000);

  // Duplicate snapshot is idempotent (returns null payload)
  const dup = adaptWatchTasbeehMessage(
    {
      deviceId: 'watch_ios_1',
      phraseRaw: 'Allahu Akbar',
      count: 10,
      timestampRaw: 1_760_000_000,
      dateKey: '2026-12-22',
    },
    r1.nextCursor,
  );
  assert.equal(dup.payload, null);

  // v1 wrap after 33 increments resetEpoch
  const r2 = adaptWatchTasbeehMessage(
    {
      deviceId: 'watch_ios_1',
      phraseRaw: 'allahu_akbar',
      count: 2,
      timestampRaw: 1_760_000_050_000,
      dateKey: '2026-12-22',
    },
    r1.nextCursor,
  );
  assert.equal(r2.payload?.delta, 2);
  assert.equal(r2.payload?.resetEpoch, 1);

  // TV default sync categories lock personal logs off
  const tvCats = getDefaultSyncCategoriesForTier('android_tv');
  assert.equal(tvCats.prayerSchedule, true);
  assert.equal(tvCats.salahAndFastingLogs, false);
  assert.equal(tvCats.hifzAndBookmarks, false);

  // Route adapter resolves Hub -> Devices
  const route = resolveLegacyRoute('hub', 'devices');
  assert.equal(route?.tab, 'hub');
  assert.equal(route?.hubTab, 'devices');
});

test('server/tvPairing: unambiguous codes, channel token parsing, ownerUid stripping, notice bounds, and rate limiter', () => {
  const code = generateUnambiguousPairingCode(6);
  assert.equal(code.length, 6);
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.doesNotMatch(code, /[01OIL]/);

  assert.equal(parseTvChannelBearerToken('Bearer invalid'), null);
  const parsed = parseTvChannelBearerToken('Bearer tvc_12345678.secretTokenValue1234567890');
  assert.deepEqual(parsed, {
    channelId: 'tvc_12345678',
    secret: 'secretTokenValue1234567890',
  });

  const schedule = sanitizeSharedDisplayScheduleInput(
    {
      displayMode: 'masjid',
      displayTitle: '<b>Masjid Al-Noor</b>',
      masjidNotice: '<script>alert(1)</script> Jumuah at 1:15 PM   ',
      hijriOffsetDays: 9,
      iqamahOffsetsMinutes: { fajr: 20, dhuhr: 15, asr: 15, maghrib: 5, isha: 15 },
    },
    'owner_uid_secret',
    'sched_1',
    2,
  );
  assert.equal(schedule.hijriOffsetDays, 2);
  assert.equal(schedule.displayTitle, 'bMasjid Al-Noor/b');
  assert.doesNotMatch(schedule.masjidNotice ?? '', /[<>]/);

  const pub = toPublicSharedDisplaySchedule(schedule);
  assert.equal('ownerUid' in pub, false);
  assert.equal(pub.channelRevokedVersion, 2);

  const limiter = new SlidingWindowRateLimiter(2, 1000);
  assert.equal(limiter.check('ip1', 100), true);
  assert.equal(limiter.check('ip1', 200), true);
  assert.equal(limiter.check('ip1', 300), false);
  assert.equal(limiter.check('ip1', 1200), true);
});

test('syncConflictMerge: per-device dhikr Pn-Counter merge, 8-device legacy folding, Hifz dominance, and Note LWW', () => {
  const merged = mergeDhikrDeviceStats(
    {
      dateKey: '2026-12-22',
      totalCount: 33,
      countsByPreset: { subhanallah: 33 },
      completedAdhkarIds: ['morning_1'],
      countsByDeviceAndPreset: {
        dev_phone: { subhanallah: 33 },
      },
    },
    {
      dateKey: '2026-12-22',
      totalCount: 15,
      countsByPreset: { subhanallah: 10, alhamdulillah: 5 },
      completedAdhkarIds: ['evening_1'],
      countsByDeviceAndPreset: {
        dev_watch: { subhanallah: 10, alhamdulillah: 5 },
      },
    },
    'dev_phone',
  );
  assert.equal(merged?.totalCount, 48);
  assert.equal(merged?.countsByPreset.subhanallah, 43);
  assert.equal(merged?.countsByPreset.alhamdulillah, 5);
  assert.deepEqual(merged?.completedAdhkarIds.sort(), ['evening_1', 'morning_1']);

  // 8-device limit folding preserves totalCount via 'legacy' bucket
  const manyDevices: Record<string, Record<string, number>> = {};
  for (let i = 1; i <= 10; i++) {
    manyDevices[`dev_${i}`] = { subhanallah: 1 };
  }
  const folded = mergeDhikrDeviceStats(
    {
      dateKey: '2026-12-22',
      totalCount: 10,
      countsByPreset: { subhanallah: 10 },
      completedAdhkarIds: [],
      countsByDeviceAndPreset: manyDevices,
    },
    {
      dateKey: '2026-12-22',
      totalCount: 0,
      countsByPreset: {},
      completedAdhkarIds: [],
      countsByDeviceAndPreset: { dev_1: { subhanallah: 1 } },
    },
    'dev_10',
  );
  assert.ok(Object.keys(folded?.countsByDeviceAndPreset ?? {}).length <= 8);
  assert.equal(folded?.totalCount, 10);

  // Hifz (lastReviewedAt, repetitions) dominance
  const localCard = {
    ...createInitialHifzCard({
      id: 'c1',
      type: 'quran',
      referenceKey: '1:1',
      title: 'Al-Fatihah 1',
      arabic: 'بِسْمِ اللَّهِ',
      translation: 'In the name of Allah',
    }),
    repetitions: 2,
    lastReviewedAt: 2000,
  };
  const cloudCard = { ...localCard, repetitions: 3, lastReviewedAt: 1000 };
  const hifzWin = mergeHifzCardDeterministic(localCard, cloudCard);
  assert.equal(hifzWin.winner?.lastReviewedAt, 2000);
  assert.equal(hifzWin.shouldWriteBackToCloud, true);

  // Note updatedAt LWW
  const noteWin = mergeReflectionNoteDeterministic(
    { id: 'n1', referenceKey: '1:1', title: 'T', content: 'Local newer', createdAt: 100, updatedAt: 500 },
    { id: 'n1', referenceKey: '1:1', title: 'T', content: 'Cloud older', createdAt: 100, updatedAt: 300 },
  );
  assert.equal(noteWin.winner?.content, 'Local newer');
  assert.equal(noteWin.shouldWriteBackToCloud, true);
});

test('hijriCalendar & isWhiteDay: suppresses White Day and Mon/Thu on Eid al-Fitr and 10-13 Dhul Hijjah', () => {
  assert.equal(isWhiteDay(13, 1), true);
  assert.equal(isWhiteDay(13, 12), false); // 13 Dhul Hijjah is a Day of Tashreeq

  const dhulHijjah = getHijriMonthCalendar(1447, 12, 0).days;
  const day13 = dhulHijjah.find((d) => d.day === 13);
  assert.ok(day13);
  assert.equal(day13.isWhiteDay, false);
  assert.equal(day13.isMonThu, false);
  assert.ok(day13.specialEvents.includes('Days of Tashreeq (Fasting Prohibited)'));

  const shawwal = getHijriMonthCalendar(1447, 10, 0).days;
  const eidFitr = shawwal.find((d) => d.day === 1);
  assert.ok(eidFitr);
  assert.equal(eidFitr.isMonThu, false);
  assert.equal(eidFitr.eidName, 'Eid al-Fitr');
});

test('companionModes: Ramadan Suhoor/Iftar countdown, disliked voluntary prayer windows, and tray tooltip', () => {
  const prefs = makePrefs();
  const baseDate = new Date('2026-03-15T12:00:00Z');
  const schedule = computeDailyPrayerSchedule(prefs, baseDate);

  // Desktop tray tooltip
  const asr = schedule.items.find((p) => p.key === 'asr');
  assert.ok(asr);
  const tooltip = formatDesktopTrayTooltip('Asr', asr.formattedTime, asr.time.getTime(), asr.time.getTime() - 24 * 60_000);
  assert.equal(tooltip, `Nimat · Asr in 24m (${asr.formattedTime})`);

  // Zawal (5m before Dhuhr)
  const dhuhr = schedule.items.find((p) => p.key === 'dhuhr');
  assert.ok(dhuhr);
  const zawal = getDislikedPrayerWindow(schedule, new Date(dhuhr.time.getTime() - 5 * 60_000));
  assert.equal(zawal.active, true);
  assert.equal(zawal.windowId, 'zawal');

  // Ramadan Sanctuary info
  const ramadanDay23 = {
    ...getHijriMonthCalendar(1447, 9, 0).days[22],
  };
  const rInfo = getRamadanSanctuaryInfo(
    ramadanDay23,
    schedule,
    23,
    new Date(dhuhr.time.getTime()),
  );
  assert.ok(rInfo);
  assert.equal(rInfo.isLastTenNights, true);
  assert.equal(rInfo.isOddNight, true);
  assert.equal(rInfo.nextMilestoneLabel, 'Iftar (Maghrib)');
  assert.match(rInfo.khatamStatusLabel, /23\/30 Juz complete/);
});

test('formatFirebaseAuthError: diagnoses reauth [16], cancellation, Developer Error 10, desktop PKCE errors, missing credentials, and native diagnostics', async () => {
  const { formatFirebaseAuthError } = await import('../src/services/firebase.ts');

  // 1. Credential Manager [16] Account reauth failed must NOT be treated as cancellation
  const reauthRes = formatFirebaseAuthError(new Error('[16] Account reauth failed.'));
  assert.equal(reauthRes.cancelled, false);
  assert.equal(reauthRes.code, 'auth/reauth-failed');
  assert.match(reauthRes.description, /com\.ibdalabs\.nimat\.debug/);
  assert.match(reauthRes.description, /google-services\.json/);

  // 2. Explicit user cancellations (mobile & desktop browser)
  const cancelledRes = formatFirebaseAuthError({
    code: 'auth/popup-closed-by-user',
    message: 'Google Sign-In was cancelled.',
  });
  assert.equal(cancelledRes.cancelled, true);

  const desktopCancelledRes = formatFirebaseAuthError(
    new Error('OAUTH_CANCELLED: Google Sign-In was cancelled in the browser.'),
  );
  assert.equal(desktopCancelledRes.cancelled, true);

  // 3. Developer Error 10 mentions both debug and release packages
  const dev10Res = formatFirebaseAuthError(new Error('ApiException: 10:'));
  assert.equal(dev10Res.cancelled, false);
  assert.equal(dev10Res.code, 'auth/native-config-error');
  assert.equal(dev10Res.title, 'Android Google Sign-In configuration mismatch');
  assert.match(dev10Res.description, /Developer Error 10/);
  assert.match(dev10Res.description, /com\.ibdalabs\.nimat\.debug/);

  // 4. Desktop OAuth config missing & client_secret quirk & timeout
  const desktopCfgRes = formatFirebaseAuthError(
    new Error('OAUTH_CONFIG_MISSING: VITE_DESKTOP_GOOGLE_CLIENT_ID is not configured.'),
  );
  assert.equal(desktopCfgRes.cancelled, false);
  assert.equal(desktopCfgRes.code, 'auth/desktop-config-missing');
  assert.match(desktopCfgRes.description, /VITE_DESKTOP_GOOGLE_CLIENT_ID/);

  const desktopSecretRes = formatFirebaseAuthError(
    new Error('OAUTH_CLIENT_SECRET_MISSING: client_secret is missing'),
  );
  assert.equal(desktopSecretRes.cancelled, false);
  assert.equal(desktopSecretRes.code, 'auth/desktop-config-missing');
  assert.match(desktopSecretRes.description, /NIMAT_DESKTOP_GOOGLE_CLIENT_SECRET/);

  const desktopTimeoutRes = formatFirebaseAuthError(
    new Error('OAUTH_TIMEOUT: Google Sign-In timed out waiting for the browser callback.'),
  );
  assert.equal(desktopTimeoutRes.cancelled, false);
  assert.equal(desktopTimeoutRes.code, 'auth/desktop-timeout');

  // 5. No credentials on device
  const noCredRes = formatFirebaseAuthError({
    code: 'auth/no-credentials',
    message: 'No matching Google account was found',
  });
  assert.equal(noCredRes.cancelled, false);
  assert.equal(noCredRes.title, 'Google Account not found');
  assert.match(noCredRes.description, /device Settings/);

  // 6. Native auth failure extracts clean message without [object Object]
  const nativeErrRes = formatFirebaseAuthError({
    code: 'auth/native-signin-failed',
    message: 'Native Google Sign-In: 7: Network error',
  });
  assert.equal(nativeErrRes.cancelled, false);
  assert.equal(nativeErrRes.title, 'Google Sign-In could not be completed');
  assert.match(nativeErrRes.description, /^7: Network error\./);
  assert.doesNotMatch(nativeErrRes.description, /\[object Object\]/);
});

test('androidSigningCheck normalizes SHA-1, parses keytool output, and detects google-services.json mismatches', () => {
  const sampleSha1 = 'AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD';
  const normalized = normalizeSha1Hex(sampleSha1);
  assert.equal(normalized, 'aabbccddeeff00112233445566778899aabbccdd');
  assert.equal(formatSha1Display(normalized), sampleSha1);
  assert.equal(normalizeSha1Hex('too-short'), '');

  const keytoolOutput = `
    Alias name: androiddebugkey
    Certificate fingerprints:
         SHA1: ${sampleSha1}
         SHA256: 00:11:22
  `;
  assert.equal(extractSha1FromKeytoolOutput(keytoolOutput), normalized);

  const matchingConfig = {
    client: [
      {
        client_info: { android_client_info: { package_name: 'com.ibdalabs.nimat' } },
        oauth_client: [
          {
            client_type: 1,
            android_info: {
              package_name: 'com.ibdalabs.nimat',
              certificate_hash: '1111111111111111111111111111111111111111',
            },
          },
          { client_type: 3 },
        ],
      },
      {
        client_info: { android_client_info: { package_name: 'com.ibdalabs.nimat.debug' } },
        oauth_client: [
          {
            client_type: 1,
            android_info: {
              package_name: 'com.ibdalabs.nimat.debug',
              certificate_hash: normalized,
            },
          },
          { client_type: 3 },
        ],
      },
    ],
  };

  const okRes = verifyAndroidSigningParity(matchingConfig, keytoolOutput, 'com.ibdalabs.nimat.debug');
  assert.equal(okRes.ok, true);
  assert.equal(okRes.hasProdPackage, true);
  assert.equal(okRes.hasDebugPackage, true);
  assert.equal(okRes.hasWebOAuthClient, true);
  assert.equal(okRes.errors.length, 0);

  const mismatchRes = verifyAndroidSigningParity(
    matchingConfig,
    '9999999999999999999999999999999999999999',
    'com.ibdalabs.nimat.debug',
  );
  assert.equal(mismatchRes.ok, false);
  assert.match(mismatchRes.errors[0] ?? '', /does not match any SHA-1 registered/);

  const missingWebRes = verifyAndroidSigningParity(
    {
      client: [
        { client_info: { android_client_info: { package_name: 'com.ibdalabs.nimat' } }, oauth_client: [] },
        {
          client_info: { android_client_info: { package_name: 'com.ibdalabs.nimat.debug' } },
          oauth_client: [
            {
              client_type: 1,
              android_info: { package_name: 'com.ibdalabs.nimat.debug', certificate_hash: normalized },
            },
          ],
        },
      ],
    },
    normalized,
    'com.ibdalabs.nimat.debug',
  );
  assert.equal(missingWebRes.ok, false);
  assert.equal(missingWebRes.hasWebOAuthClient, false);
});

test('shouldRewriteWebPopupError only rewrites genuine popup-blocked or unsupported errors', () => {
  assert.equal(shouldRewriteWebPopupError('auth/popup-blocked'), true);
  assert.equal(shouldRewriteWebPopupError('auth/operation-not-supported-in-this-environment'), true);
  assert.equal(shouldRewriteWebPopupError('auth/network-request-failed'), false);
  assert.equal(shouldRewriteWebPopupError('auth/unauthorized-domain'), false);
  assert.equal(shouldRewriteWebPopupError('auth/popup-closed-by-user'), false);
  assert.equal(shouldRewriteWebPopupError('auth/internal-error'), false);
});

test('server logger redacts emails, bearer tokens, and Google API keys in structured JSON entries', () => {
  const scrubbed = redactServerLogText(
    'Auth failed for user@example.com with Bearer abc.def.ghi and key AIzaSyD12345678901234567890123',
  );
  assert.doesNotMatch(scrubbed, /user@example\.com/);
  assert.doesNotMatch(scrubbed, /abc\.def\.ghi/);
  assert.doesNotMatch(scrubbed, /AIzaSyD/);
  assert.match(scrubbed, /\[redacted-email\]/);
  assert.match(scrubbed, /Bearer \[redacted\]/);
  assert.match(scrubbed, /\[redacted-key\]/);

  const entry = formatStructuredLog('ERROR', 'ai_scholar', 'Upstream failure for user@example.com', {
    method: 'POST',
    route: '/api/ai/scholar',
    statusCode: 503,
    durationMs: 412.6,
  });
  assert.equal(entry.severity, 'ERROR');
  assert.equal(entry.scope, 'ai_scholar');
  assert.equal(entry.method, 'POST');
  assert.equal(entry.route, '/api/ai/scholar');
  assert.equal(entry.statusCode, 503);
  assert.equal(entry.durationMs, 413);
  assert.doesNotMatch(entry.message, /user@example\.com/);
});

test('extractQuranCitations returns unique ordered Surah:Ayah references and handles empty text', () => {
  assert.deepEqual(extractQuranCitations(''), []);
  assert.deepEqual(extractQuranCitations('No verse references in this note.'), []);
  const extracted = extractQuranCitations(
    'Reflect on Quran 2:255 (Ayat al-Kursi), then revisit Surah 2:255 and Quran 3:185 for balance.',
  );
  assert.equal(extracted.length, 2);
  assert.equal(extracted[0].id, '2:255');
  assert.equal(extracted[1].id, '3:185');
  assert.equal(extracted[0].label, '2:255');
  assert.ok(extracted[0].sublabel.length > 0);
});

test('isInternalAssertionFirestoreError detects Firestore ca9/b815 watch stream assertions across Error and plain payloads', () => {
  assert.equal(
    isInternalAssertionFirestoreError(
      new Error(
        'FIRESTORE (13.5.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: b815) CONTEXT: {"dE":"Unexpected state (ID: ca9)"}',
      ),
    ),
    true,
  );
  assert.equal(
    isInternalAssertionFirestoreError({ message: 'Unexpected state (ID: ca9) {"je":-1}' }),
    true,
  );
  assert.equal(
    isInternalAssertionFirestoreError('Unexpected state (ID: b815)'),
    true,
  );
  assert.equal(isInternalAssertionFirestoreError(new Error('Missing or insufficient permissions.')), false);
  assert.equal(isInternalAssertionFirestoreError(null), false);
});

