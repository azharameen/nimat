import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_QADA_COUNTS,
  sanitizeBillingCycle,
  sanitizeBookmarkFolders,
  sanitizeDailySalahLogs,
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
  sanitizePinnedVerses,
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
  toSafeFirestoreId,
} from '../src/utils/syncStateSanitizers.ts';

test('syncStateSanitizers: scalar enum and numeric sanitizers enforce fallbacks and bounds', () => {
  assert.equal(sanitizeTheme('sepia'), 'sepia');
  assert.equal(sanitizeTheme('invalid-theme', 'mushaf'), 'mushaf');

  assert.equal(sanitizeScript('tajweed'), 'tajweed');
  assert.equal(sanitizeScript('unknown'), 'uthmani');

  assert.equal(sanitizeLayout('mushaf'), 'mushaf');
  assert.equal(sanitizeLayout('grid'), 'verseByVerse');

  assert.equal(sanitizeGoalUnit('pages'), 'pages');
  assert.equal(sanitizeGoalUnit('hours'), 'verses');

  assert.equal(sanitizeMembershipTier('premium'), 'premium');
  assert.equal(sanitizeMembershipTier('gold'), 'free');
  assert.equal(sanitizeMembershipStatus('plus', 'free'), 'plus');
  assert.equal(sanitizeMembershipStatus('bogus', 'premium'), 'preview');
  assert.equal(sanitizeMembershipStatus('bogus', 'free'), 'free');

  assert.equal(sanitizeBillingCycle('monthly'), 'monthly');
  assert.equal(sanitizeBillingCycle('weekly'), 'annual');

  assert.equal(sanitizeTimestampMs(1234.6), 1235);
  assert.equal(sanitizeTimestampMs(-5, 99), 99);
  assert.equal(sanitizeTimestampMs('not-a-num', 42), 42);

  assert.equal(sanitizeRecitationVoice('Zephyr'), 'Zephyr');
  assert.equal(sanitizeRecitationVoice('Other'), 'Kore');
  assert.equal(sanitizeRecitationLanguage('bilingual'), 'bilingual');
  assert.equal(sanitizeRecitationLanguage('fr'), 'english');
  assert.equal(sanitizeRecitationPace('tahqiq'), 'tahqiq');
  assert.equal(sanitizeRecitationPace('fast'), 'tadwir');

  assert.equal(sanitizeHijriOffsetDays(5), 2);
  assert.equal(sanitizeHijriOffsetDays(-9), -2);
  assert.equal(sanitizeHijriOffsetDays(Number.NaN), 0);
});

test('syncStateSanitizers: salah logs, fasting log, qada counts, and jumuah check clamp safely', () => {
  const salah = sanitizeDailySalahLogs({
    'bad-key': { prayers: { fajr: true }, sunnahCount: 2 },
    '2026-12-01': { prayers: { fajr: 1, dhuhr: 0, asr: true }, sunnahCount: 999 },
    '2026-12-02': null,
  });
  assert.deepEqual(Object.keys(salah), ['2026-12-01']);
  assert.equal(salah['2026-12-01'].prayers.fajr, true);
  assert.equal(salah['2026-12-01'].prayers.dhuhr, false);
  assert.equal(salah['2026-12-01'].sunnahCount, 30);

  const fasting = sanitizeFastingLog({
    invalid: { category: 'ramadan' },
    '2026-12-10': { category: 'white_days', note: '  Ayyam al-Beed  ' },
    '2026-12-11': { category: 'unknown_cat', note: '   ' },
  });
  assert.equal(fasting['2026-12-10'].category, 'white_days');
  assert.equal(fasting['2026-12-10'].note, 'Ayyam al-Beed');
  assert.equal(fasting['2026-12-11'].category, 'voluntary');
  assert.equal('note' in fasting['2026-12-11'], false);

  const qada = sanitizeQadaCounts({ fajr: -4, dhuhr: 999999, asr: 3.6, maghrib: 'bad' });
  assert.equal(qada.fajr, 0);
  assert.equal(qada.dhuhr, 50000);
  assert.equal(qada.asr, 4);
  assert.equal(qada.maghrib, 0);
  assert.deepEqual(sanitizeQadaCounts(null), DEFAULT_QADA_COUNTS);

  assert.equal(sanitizeJumuahCheck({ weekKey: 'bad' }), undefined);
  assert.deepEqual(sanitizeJumuahCheck({ weekKey: '2026-12-18', completedIds: ['kahf', 'kahf', ' ', 'ghusl'] }), {
    weekKey: '2026-12-18',
    completedIds: ['kahf', 'ghusl'],
  });
});

test('syncStateSanitizers: folders, pins, translations, grace dates, mistakes, IDs, and location', () => {
  assert.deepEqual(sanitizeTranslationIds([20, 20, 131, 85, 99, -1]), [20, 131, 85]);
  assert.deepEqual(sanitizeTranslationIds([]), [20]);

  assert.deepEqual(
    sanitizeGraceDates(['2026-12-03', '2026-12-01', '2026-12-03', 'nope']),
    ['2026-12-01', '2026-12-03'],
  );

  const folders = sanitizeBookmarkFolders([
    { id: 'f1', name: '  Duas ', bookmarkIds: ['b1', 'b1', 42] },
    { id: 'f1', name: 'Duplicate', bookmarkIds: [] },
    { id: 'f2', name: '   ', bookmarkIds: [] },
  ]);
  assert.equal(folders.length, 1);
  assert.deepEqual(folders[0], { id: 'f1', name: 'Duas', bookmarkIds: ['b1'] });

  const pins = sanitizePinnedVerses([
    { verseKey: '2:255', surahNumber: 2, ayahNumber: 255, surahName: 'Al-Baqarah', arabic: 'ٱللَّهُ', translation: 'Allah', pinnedAt: 100 },
    { verseKey: '2:255', surahNumber: 2, ayahNumber: 255 },
  ]);
  assert.equal(pins.length, 1);
  assert.equal(pins[0].verseKey, '2:255');

  const mistakes = sanitizeRecitationMistakeLog([
    { id: 'm1', word: '  مَـٰلِكِ  ', kind: 'quran', createdAt: 500 },
    { id: 'm1', word: 'dup' },
    { id: 'm2', word: '' },
  ]);
  assert.equal(mistakes.length, 1);
  assert.equal(mistakes[0].word, 'مَـٰلِكِ');

  assert.equal(toSafeFirestoreId('quran:2:255/test!'), 'quran_2_255_test_');
  assert.match(toSafeFirestoreId(''), /^id_\d+$/);

  const fallback = {
    name: 'Makkah',
    country: 'Saudi Arabia',
    latitude: 21.4225,
    longitude: 39.8262,
    recommendedMethod: 'UmmAlQura' as const,
  };
  assert.deepEqual(sanitizeLocation(null, fallback), fallback);
  const clamped = sanitizeLocation(
    { name: 'Current Location', country: 'Test', latitude: 120, longitude: -220 },
    fallback,
  );
  assert.equal(clamped.latitude, 89.9);
  assert.equal(clamped.longitude, -180);
  assert.equal(clamped.recommendedMethod, 'UmmAlQura');
});

test('syncStateSanitizers: alert sound mode, per-prayer, fard duties, and reminder categories enforce safe defaults', () => {
  assert.equal(sanitizePrayerSoundMode('adhan'), 'adhan');
  assert.equal(sanitizePrayerSoundMode('invalid', true), 'chime');
  assert.equal(sanitizePrayerSoundMode(undefined, false), 'system');
  assert.equal(sanitizePrayerSoundMode('unknown', undefined, 'silent'), 'silent');

  assert.deepEqual(sanitizePerPrayerAlerts({ asr: false, fajr: 'bad' }), {
    fajr: true,
    dhuhr: true,
    asr: false,
    maghrib: true,
    isha: true,
  });

  assert.deepEqual(sanitizeFardDutiesAlerts({ jumuahFard: false, qadaNudge: true }), {
    jumuahFard: false,
    ramadanSuhoorIftar: true,
    zakatHawl: true,
    qadaNudge: true,
  });

  const cats = sanitizeReminderCategories({ dailyAdhkar: true, tahajjud: 'invalid' });
  assert.equal(cats.dailyAdhkar, true);
  assert.equal(cats.tahajjud, false);
  assert.equal(cats.sunnahFasts, true);
});

