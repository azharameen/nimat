import assert from 'node:assert/strict';
import test from 'node:test';
import { hijriToJdn, jdnToGregorian } from '../src/services/hijriCalendar.ts';
import { createDefaultState } from '../src/services/localStateStorage.ts';
import { computeDailyPrayerSchedule } from '../src/services/prayerService.ts';
import type { LocalAppState, UserPreferences } from '../src/types/app.ts';
import { computeActiveDueAlerts } from '../src/utils/alertInboxHelpers.ts';
import {
  evaluateMasjidQuietState,
  haversineDistanceMeters,
  isPrayerOrJumuahQuietWindow,
} from '../src/utils/masjidQuietEngine.ts';
import { resolveLegacyRoute } from '../src/utils/navigationRoutes.ts';
import {
  DEFAULT_APP_TITLE,
  formatTabCountdownTitle,
  parseSalahPrayerKey,
  resolveNotificationNavigationTarget,
} from '../src/utils/notificationActionHelpers.ts';
import {
  buildIcsCalendarExport,
  deterministicNotificationId,
  generateRollingNotificationPlan,
  resolveNotificationDeliveryPolicy,
} from '../src/utils/notificationPlanner.ts';

function makePrefs(overrides: Partial<UserPreferences> = {}): UserPreferences {
  const base = createDefaultState().preferences;
  return {
    ...base,
    location: {
      name: 'Makkah',
      country: 'Saudi Arabia',
      latitude: 21.4225,
      longitude: 39.8262,
      timeZone: 'Asia/Riyadh',
      recommendedMethod: 'UmmAlQura',
    },
    locationConfirmed: true,
    prayerMethod: 'UmmAlQura',
    notificationsEnabled: true,
    prayerReminderMinutes: 10,
    prayerChimeEnabled: true,
    prayerSoundMode: 'chime',
    reminderCategories: {
      sunnahFasts: true,
      suhoorIftarVoluntary: true,
      jumuah: true,
      jumuahKahfAndHour: true,
      dailyAdhkar: true,
      tahajjud: true,
      bedtimeWindDown: true,
      allCalendarEvents: true,
      quranDailyGoal: true,
      historicalMilestones: false,
    },
    masjidQuietEnabled: true,
    masjidAutoSilenceDevice: true,
    hapticsEnabled: true,
    ...overrides,
  };
}

function makeLocalDateForHijri(hYear: number, hMonth: number, hDay: number, hour = 0, minute = 5): Date {
  const greg = jdnToGregorian(hijriToJdn(hYear, hMonth, hDay));
  return new Date(greg.year, greg.month - 1, greg.day, hour, minute, 0, 0);
}

test('deterministicNotificationId produces positive stable 31-bit integers', () => {
  const a = deterministicNotificationId('fard_2026-12-22_fajr');
  const b = deterministicNotificationId('fard_2026-12-22_fajr');
  const c = deterministicNotificationId('fard_2026-12-22_dhuhr');

  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.ok(Number.isInteger(a) && a >= 1 && a <= 0x7fff_ffff);
  assert.ok(Number.isInteger(c) && c >= 1 && c <= 0x7fff_ffff);
});

test('resolveNotificationDeliveryPolicy enforces Fard-only DND override, Sunnah restraint, and Masjid Quiet muting', () => {
  const fardBypass = resolveNotificationDeliveryPolicy({
    urgency: 'fard',
    soundMode: 'adhan',
    fardDndBypassEnabled: true,
    fardSilentVibrateOnly: true,
    isMasjidQuiet: false,
  });
  assert.equal(fardBypass.channelId, 'fard_dnd_bypass');
  assert.equal(fardBypass.interruptionLevel, 'timeSensitive');
  assert.equal(fardBypass.soundFile, 'nimat_chime.wav');
  assert.equal(fardBypass.silent, false);

  const sunnahAttemptBypass = resolveNotificationDeliveryPolicy({
    urgency: 'sunnah',
    soundMode: 'chime',
    fardDndBypassEnabled: true,
    fardSilentVibrateOnly: true,
    isMasjidQuiet: false,
  });
  assert.equal(sunnahAttemptBypass.channelId, 'sunnah_gentle');
  assert.equal(sunnahAttemptBypass.interruptionLevel, 'active');

  const fardSilentVibrate = resolveNotificationDeliveryPolicy({
    urgency: 'fard',
    soundMode: 'silent',
    fardDndBypassEnabled: false,
    fardSilentVibrateOnly: true,
    isMasjidQuiet: false,
  });
  assert.equal(fardSilentVibrate.channelId, 'fard_vibrate_only');
  assert.equal(fardSilentVibrate.silent, true);
  assert.equal(fardSilentVibrate.vibrate, true);

  const fardSystem = resolveNotificationDeliveryPolicy({
    urgency: 'fard',
    soundMode: 'system',
    fardDndBypassEnabled: false,
    fardSilentVibrateOnly: true,
    isMasjidQuiet: false,
  });
  assert.equal(fardSystem.channelId, 'fard_system');
  assert.equal(fardSystem.soundFile, undefined);
  assert.equal(fardSystem.silent, false);

  const masjidMutedFard = resolveNotificationDeliveryPolicy({
    urgency: 'fard',
    soundMode: 'adhan',
    fardDndBypassEnabled: true,
    fardSilentVibrateOnly: true,
    isMasjidQuiet: true,
  });
  assert.equal(masjidMutedFard.channelId, 'fard_vibrate_only');
  assert.equal(masjidMutedFard.interruptionLevel, 'passive');
  assert.equal(masjidMutedFard.silent, true);
  assert.equal(masjidMutedFard.vibrate, true);
});

test('generateRollingNotificationPlan respects per-prayer toggles, Jumuah Fard, Ramadan 27 Fitr, Zakat/Qada, and 56-item cap', () => {
  // Choose a Friday with Ramadan 27 nearby so we cover Ramadan Suhoor/Iftar + Zakat al-Fitr
  const ramadan27 = makeLocalDateForHijri(1447, 9, 27, 0, 5);
  const prefs = makePrefs({
    perPrayerAlerts: { fajr: true, dhuhr: true, asr: false, maghrib: true, isha: true },
    fardDutiesAlerts: {
      jumuahFard: true,
      ramadanSuhoorIftar: true,
      zakatHawl: true,
      qadaNudge: true,
    },
  });

  const plan = generateRollingNotificationPlan({
    preferences: prefs,
    dueHifzCount: 4,
    zakatDueNow: true,
    now: ramadan27,
    daysAhead: 7,
    progress: {
      currentStreak: 1,
      longestStreak: 1,
      lastReadDate: '',
      todayVersesRead: 0,
      todayPagesRead: 0,
      todayMinutesRead: 0,
      recentReadDates: [],
      lastSurahNumber: 1,
      lastAyahNumber: 1,
      completedJuz: [],
      masteredNameIds: [],
      aiRecitationCount: 0,
      lastAiRecitationDate: '',
      aiScholarCount: 0,
      lastAiScholarDate: '',
      aiRecitationVoiceCount: 0,
      lastAiRecitationVoiceDate: '',
      qadaCounts: { fajr: 2, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, fasts: 1 },
    },
  });

  assert.ok(plan.length > 0 && plan.length <= 56);
  assert.equal(plan.some((item) => item.prayerKey === 'asr'), false);
  assert.ok(plan.some((item) => item.dedupeKey.startsWith('suhoor_') && item.urgency === 'fard'));
  assert.ok(plan.some((item) => item.dedupeKey.startsWith('iftar_') && item.urgency === 'fard'));
  assert.ok(plan.some((item) => item.dedupeKey.startsWith('zakat_fitr_') && item.urgency === 'fard'));
  assert.ok(plan.some((item) => item.dedupeKey.startsWith('tahajjud_') && item.category === 'tahajjud'));

  // Verify Friday Jumu'ah elevation on a known Friday (2026-12-25)
  const friday = new Date(2026, 11, 25, 0, 5, 0, 0);
  const fridayPlan = generateRollingNotificationPlan({
    preferences: prefs,
    dueHifzCount: 0,
    now: friday,
    daysAhead: 1,
  });
  const dhuhrSlot = fridayPlan.find((i) => i.category === 'fard_salah' && i.prayerKey === 'dhuhr');
  assert.ok(dhuhrSlot?.title.includes("Jumu'ah"));
  assert.ok(fridayPlan.some((i) => i.dedupeKey.startsWith('jumuah_kahf_')));
  assert.ok(fridayPlan.some((i) => i.dedupeKey.startsWith('jumuah_hour_')));
});

test('generateRollingNotificationPlan suppresses White Day / Sunnah fast reminders on Eid al-Fitr', () => {
  const eidAlFitr = makeLocalDateForHijri(1447, 10, 1, 0, 5);
  const prefs = makePrefs();
  const plan = generateRollingNotificationPlan({
    preferences: prefs,
    dueHifzCount: 0,
    now: eidAlFitr,
    daysAhead: 1,
  });
  assert.equal(plan.some((i) => i.dedupeKey.startsWith('white_day_')), false);
  assert.equal(plan.some((i) => i.dedupeKey.startsWith('suhoor_')), false);
});

test('generateRollingNotificationPlan schedules routine-driven bedtime wind-down and personalized Tahajjud alerts', () => {
  const friday = new Date(2026, 11, 25, 0, 5, 0, 0);
  const prefs = makePrefs({
    personalProfile: {
      preferredName: 'Amina',
      wakeTime: '04:45',
      sleepTime: '22:15',
      heightCm: 170,
      weightKg: 70,
      age: 30,
      gender: 'unspecified',
      activityLevel: 'moderate',
      setupCompletedAt: 100,
      welcomeDismissedAt: 0,
      updatedAt: 100,
    },
    reminderCategories: {
      sunnahFasts: false,
      suhoorIftarVoluntary: false,
      jumuah: false,
      jumuahKahfAndHour: false,
      dailyAdhkar: false,
      tahajjud: true,
      bedtimeWindDown: true,
      allCalendarEvents: false,
      quranDailyGoal: false,
      historicalMilestones: false,
    },
  });

  const plan = generateRollingNotificationPlan({
    preferences: prefs,
    dueHifzCount: 0,
    now: friday,
    daysAhead: 1,
  });

  const bedtimeAlert = plan.find((i) => i.category === 'bedtime_winddown');
  assert.ok(bedtimeAlert);
  assert.equal(bedtimeAlert.urgency, 'sunnah');
  assert.ok(bedtimeAlert.title.includes('Bedtime Wind-Down'));
  assert.ok(bedtimeAlert.body.includes('Tasbeeh Fatimah'));
  // 22:15 - 35m = 21:40
  const triggerDate = new Date(bedtimeAlert.triggerAtMs);
  assert.equal(triggerDate.getHours(), 21);
  assert.equal(triggerDate.getMinutes(), 40);

  const tahajjudAlert = plan.find((i) => i.category === 'tahajjud');
  assert.ok(tahajjudAlert);
  assert.ok(tahajjudAlert.body.includes('04:45'));
});

test('buildIcsCalendarExport produces RFC 5545 CRLF VCALENDAR with escaped summaries and VALARM', () => {
  const friday = new Date(2026, 11, 25, 0, 5, 0, 0);
  const plan = generateRollingNotificationPlan({
    preferences: makePrefs(),
    dueHifzCount: 0,
    now: friday,
    daysAhead: 1,
  }).slice(0, 2);

  const ics = buildIcsCalendarExport(plan, 'Nimat; Test, Alerts');
  assert.ok(ics.includes('BEGIN:VCALENDAR\r\nVERSION:2.0'));
  assert.ok(ics.includes('X-WR-CALNAME:Nimat\\; Test\\, Alerts'));
  assert.ok(ics.includes('BEGIN:VEVENT\r\n'));
  assert.ok(ics.includes('BEGIN:VALARM\r\nACTION:DISPLAY'));
  assert.ok(ics.endsWith('END:VCALENDAR'));
});

test('masjidQuietEngine prioritizes manual timer > saved Wi-Fi SSID > GPS pin > OSM cache during prayer windows', () => {
  const makkahPrefs = makePrefs();
  const day = new Date(2026, 11, 25, 12, 0, 0, 0); // Friday
  const schedule = computeDailyPrayerSchedule(makkahPrefs, day);
  const dhuhr = schedule.items.find((p) => p.key === 'dhuhr');
  assert.ok(dhuhr);

  // Within Jumu'ah extended window (e.g. +50 minutes after Dhuhr on Friday)
  const fridayPlus50 = dhuhr.time.getTime() + 50 * 60_000;
  const jumuahWindow = isPrayerOrJumuahQuietWindow(schedule, fridayPlus50, 10, 40, 55);
  assert.equal(jumuahWindow.active, true);
  assert.equal(jumuahWindow.prayerKey, 'dhuhr');

  const distZero = haversineDistanceMeters(21.4225, 39.8262, 21.4225, 39.8262);
  assert.equal(Math.round(distZero), 0);

  const pinEval = evaluateMasjidQuietState({
    enabled: true,
    manualQuietUntilMs: 0,
    nowMs: dhuhr.time.getTime() + 5 * 60_000,
    schedule,
    userCoords: { latitude: 21.4225, longitude: 39.8262 },
    savedPins: [
      {
        id: 'pin_1',
        name: 'Al-Masjid al-Haram',
        latitude: 21.42255,
        longitude: 39.82625,
        radiusMeters: 150,
        source: 'user',
        wifiSsid: 'MasjidGuest',
      },
    ],
    osmPins: [],
  });
  assert.equal(pinEval.quietActive, true);
  assert.equal(pinEval.reason, 'saved_pin');

  const wifiEval = evaluateMasjidQuietState({
    enabled: true,
    manualQuietUntilMs: 0,
    nowMs: dhuhr.time.getTime() + 5 * 60_000,
    schedule,
    userCoords: null,
    savedPins: [
      {
        id: 'pin_1',
        name: 'Neighborhood Masjid',
        latitude: 0,
        longitude: 0,
        radiusMeters: 120,
        source: 'user',
        wifiSsid: 'MasjidGuest',
      },
    ],
    osmPins: [],
    currentWifiSsid: '  masjidguest ',
  });
  assert.equal(wifiEval.quietActive, true);
  assert.equal(wifiEval.reason, 'saved_wifi');

  const manualEval = evaluateMasjidQuietState({
    enabled: false,
    manualQuietUntilMs: dhuhr.time.getTime() + 30 * 60_000,
    nowMs: dhuhr.time.getTime() + 5 * 60_000,
    schedule,
    savedPins: [],
    osmPins: [],
  });
  assert.equal(manualEval.quietActive, true);
  assert.equal(manualEval.reason, 'manual_timer');
});

test('computeActiveDueAlerts surfaces unlogged past Fard prayers, Masjid Quiet notice, and due Hifz cards', () => {
  const prefs = makePrefs();
  const noon = new Date(2026, 11, 22, 13, 0, 0, 0);
  const state: LocalAppState = {
    preferences: prefs,
    progress: {
      currentStreak: 2,
      longestStreak: 2,
      lastReadDate: '2026-12-22',
      todayVersesRead: 1,
      todayPagesRead: 0,
      todayMinutesRead: 1,
      recentReadDates: ['2026-12-22'],
      lastSurahNumber: 1,
      lastAyahNumber: 1,
      completedJuz: [],
      masteredNameIds: [],
      aiRecitationCount: 0,
      lastAiRecitationDate: '',
      aiScholarCount: 0,
      lastAiScholarDate: '',
      aiRecitationVoiceCount: 0,
      lastAiRecitationVoiceDate: '',
      dailySalahLogs: {},
    },
    bookmarks: [],
    hifzCards: [
      {
        id: 'h1',
        type: 'quran',
        referenceKey: '1:1',
        title: 'Al-Fatihah 1',
        arabic: 'بِسْمِ اللَّهِ',
        translation: 'In the name of Allah',
        easeFactor: 2.5,
        intervalDays: 1,
        repetitions: 1,
        nextReviewAt: noon.getTime() - 1000,
        masteryPercent: 40,
        lastReviewedAt: noon.getTime() - 86_400_000,
        createdAt: noon.getTime() - 86_400_000,
      },
    ],
    notes: [],
    dhikrByDate: {},
    updatedAt: noon.getTime(),
  };

  const alerts = computeActiveDueAlerts({
    state,
    masjidQuietActive: true,
    masjidName: 'Masjid Quba',
    zakatDueNow: true,
    now: noon,
  });

  assert.ok(alerts.some((a) => a.id === 'masjid_quiet_active' && a.title.includes('Masjid Quba')));
  assert.ok(alerts.some((a) => a.actionType === 'mark_salah' && a.prayerKey === 'fajr'));
  assert.ok(alerts.some((a) => a.actionType === 'open_hifz'));
  assert.ok(alerts.some((a) => a.worshipSection === 'zakat'));
});

test('parseSalahPrayerKey accepts only the 5 Fard Salah keys and rejects sunrise or invalid values', () => {
  assert.equal(parseSalahPrayerKey('fajr'), 'fajr');
  assert.equal(parseSalahPrayerKey(' DHUHR '), 'dhuhr');
  assert.equal(parseSalahPrayerKey('Asr'), 'asr');
  assert.equal(parseSalahPrayerKey('maghrib'), 'maghrib');
  assert.equal(parseSalahPrayerKey('isha'), 'isha');

  assert.equal(parseSalahPrayerKey('sunrise'), null);
  assert.equal(parseSalahPrayerKey('tahajjud'), null);
  assert.equal(parseSalahPrayerKey(''), null);
  assert.equal(parseSalahPrayerKey(null), null);
  assert.equal(parseSalahPrayerKey(undefined), null);
  assert.equal(parseSalahPrayerKey(42), null);
});

test('resolveNotificationNavigationTarget and resolveLegacyRoute map notification deep links accurately', () => {
  assert.deepEqual(resolveNotificationNavigationTarget({ tab: 'hifz', section: 'hifz' }), {
    tab: 'hifz',
    section: 'hifz',
  });
  assert.deepEqual(resolveNotificationNavigationTarget({ tab: 'quran' }), { tab: 'quran' });
  assert.deepEqual(
    resolveNotificationNavigationTarget({ tab: 'worship', worshipSection: 'zakat' }),
    { tab: 'worship', section: 'zakat' },
  );
  assert.deepEqual(resolveNotificationNavigationTarget({ tab: 'worship', section: 'qada' }), {
    tab: 'worship',
    section: 'qada',
  });
  assert.deepEqual(resolveNotificationNavigationTarget({ tab: 'worship', section: 'calendar' }), {
    tab: 'worship',
    section: 'calendar',
  });
  assert.deepEqual(
    resolveNotificationNavigationTarget({ tab: 'unknown_tab', section: 'bad_section' }),
    { tab: 'worship', section: 'prayer' },
  );

  const qadaRoute = resolveLegacyRoute('worship', 'qada');
  assert.equal(qadaRoute?.tab, 'worship');
  assert.equal(qadaRoute?.worshipTab, 'fasting_zakat');
  assert.equal(qadaRoute?.fastingZakatMode, 'fasting');

  const zakatRoute = resolveLegacyRoute('worship', 'zakat');
  assert.equal(zakatRoute?.tab, 'worship');
  assert.equal(zakatRoute?.worshipTab, 'fasting_zakat');
  assert.equal(zakatRoute?.fastingZakatMode, 'zakat');
});

test('formatTabCountdownTitle displays clean next-prayer countdown and Masjid Quiet status on Web/PWA', () => {
  assert.equal(
    formatTabCountdownTitle('Dhuhr', '18m', { enabled: true, isMasjidQuiet: false }),
    'Dhuhr in 18m · Nimat',
  );
  assert.equal(
    formatTabCountdownTitle('Fajr', '01h 12m', { enabled: true, isMasjidQuiet: true }),
    'Fajr in 01h 12m · Quiet · Nimat',
  );
  assert.equal(
    formatTabCountdownTitle('Asr', '10m', { enabled: false, isMasjidQuiet: false }),
    DEFAULT_APP_TITLE,
  );
  assert.equal(formatTabCountdownTitle('', '10m', { enabled: true }), DEFAULT_APP_TITLE);
});
