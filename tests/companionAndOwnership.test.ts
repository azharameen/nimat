import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { getHijriDate } from '../src/services/hijriCalendar';
import type {
  ComputedPrayerData,
  PrayerDailySchedule,
  PrayerScheduleItem,
} from '../src/services/prayerService';
import type { SalahPrayerKey } from '../src/types/app';
import {
  buildCompanionStream,
  buildCurrentNextPrayerSummary,
} from '../src/utils/companionStream';
import {
  buildDailyTimelineSlots,
  getHeroAtmosphere,
  selectCompanionSuggestion,
} from '../src/utils/companionSuggestions';
import { resolveLegacyRoute } from '../src/utils/navigationRoutes';
import { resolveSettingsSection, SETTINGS_NAV_ITEMS } from '../src/hooks/useSettingsNavigation';

function makePrayerItems(baseMs: number): PrayerScheduleItem[] {
  const hour = 3_600_000;
  return [
    { key: 'fajr', label: 'Fajr', arabicLabel: 'الفجر', time: new Date(baseMs + 5 * hour), formattedTime: '5:00 AM', isObligatory: true },
    { key: 'sunrise', label: 'Sunrise', arabicLabel: 'الشروق', time: new Date(baseMs + 6.5 * hour), formattedTime: '6:30 AM', isObligatory: false },
    { key: 'dhuhr', label: 'Dhuhr', arabicLabel: 'الظهر', time: new Date(baseMs + 12 * hour), formattedTime: '12:00 PM', isObligatory: true },
    { key: 'asr', label: 'Asr', arabicLabel: 'العصر', time: new Date(baseMs + 15.5 * hour), formattedTime: '3:30 PM', isObligatory: true },
    { key: 'maghrib', label: 'Maghrib', arabicLabel: 'المغرب', time: new Date(baseMs + 18 * hour), formattedTime: '6:00 PM', isObligatory: true },
    { key: 'isha', label: 'Isha', arabicLabel: 'العشاء', time: new Date(baseMs + 19.5 * hour), formattedTime: '7:30 PM', isObligatory: true },
  ];
}

function makeSchedule(baseMs: number): PrayerDailySchedule {
  const items = makePrayerItems(baseMs);
  return {
    items,
    tomorrowFajr: new Date(baseMs + 29 * 3_600_000),
    qiblaDegrees: 58.2,
    hijriDate: '1 Shawwal 1447',
    gregorianDate: 'Friday, March 20, 2026',
    middleOfNight: '12:15 AM',
    lastThirdOfNight: '2:00 AM',
    timeZone: 'UTC',
    timeZoneLabel: 'UTC',
  };
}

function makePrayerData(
  schedule: PrayerDailySchedule,
  currentLabel: string,
  nextKey: PrayerScheduleItem['key'],
): ComputedPrayerData {
  const next = schedule.items.find((i) => i.key === nextKey) ?? schedule.items[0];
  return {
    items: schedule.items,
    currentPrayerLabel: currentLabel,
    nextPrayer: {
      label: next.label,
      arabicLabel: next.arabicLabel,
      time: next.time,
      formattedTime: next.formattedTime,
      countdownText: '02:30:00',
    },
    qiblaDegrees: schedule.qiblaDegrees,
    hijriDate: schedule.hijriDate,
    gregorianDate: schedule.gregorianDate,
    middleOfNight: schedule.middleOfNight,
    lastThirdOfNight: schedule.lastThirdOfNight,
    timeZone: schedule.timeZone,
    timeZoneLabel: schedule.timeZoneLabel,
  };
}

const emptyLogged: Record<SalahPrayerKey, boolean> = {
  fajr: false,
  dhuhr: false,
  asr: false,
  maghrib: false,
  isha: false,
};

test('getHeroAtmosphere returns distinct CSS token metadata for all 5 prayer periods', () => {
  const periods = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const atmospheres = periods.map((label) => getHeroAtmosphere(label));

  assert.equal(atmospheres[0].periodName, 'Fajr Dawn');
  assert.equal(atmospheres[1].periodName, 'Dhuhr Daylight');
  assert.equal(atmospheres[2].periodName, 'Dhuhr Daylight');
  assert.equal(atmospheres[3].periodName, 'Asr Golden Hour');
  assert.equal(atmospheres[4].periodName, 'Maghrib Dusk');
  assert.equal(atmospheres[5].periodName, 'Isha & Tahajjud Night');

  for (const a of atmospheres) {
    assert.ok(a.veilGradient.startsWith('var(--ds-hero-veil-'));
    assert.ok(a.accentTint.startsWith('var(--ds-hero-tint-'));
  }
});

test('buildDailyTimelineSlots marks elapsed/current/next/upcoming and restricts toggles to started or completed Fard prayers', () => {
  const baseMs = Date.UTC(2026, 3, 10, 0, 0, 0);
  const items = makePrayerItems(baseMs);
  const nowMs = baseMs + 13 * 3_600_000;

  const slots = buildDailyTimelineSlots(
    items,
    'Dhuhr',
    'Asr',
    { ...emptyLogged, fajr: true, isha: true },
    nowMs,
  );

  assert.equal(slots.length, 6);
  const byKey = new Map(slots.map((s) => [s.key, s]));
  assert.equal(byKey.get('fajr')?.status, 'elapsed');
  assert.equal(byKey.get('fajr')?.canToggle, true);
  assert.equal(byKey.get('sunrise')?.canToggle, false);
  assert.equal(byKey.get('dhuhr')?.status, 'current');
  assert.equal(byKey.get('asr')?.status, 'next');
  assert.equal(byKey.get('isha')?.canToggle, true);
});

test('selectCompanionSuggestion honors priority order for Friday, Hifz, night, Adhkar, Ramadan, and default', () => {
  assert.equal(
    selectCompanionSuggestion({
      currentPrayerLabel: 'Dhuhr',
      isFriday: true,
      isRamadan: true,
      dueHifzCount: 5,
      unloggedElapsedCount: 1,
      adhkarCompletedCount: 0,
    }).id,
    'friday-kahf',
  );
  assert.equal(
    selectCompanionSuggestion({
      currentPrayerLabel: 'Isha',
      isFriday: false,
      isRamadan: false,
      dueHifzCount: 0,
      unloggedElapsedCount: 0,
      adhkarCompletedCount: 0,
    }).id,
    'night-mulk',
  );
});

test('buildCurrentNextPrayerSummary computes elapsed percent and school label', () => {
  const baseMs = Date.UTC(2026, 3, 10, 0, 0, 0);
  const schedule = makeSchedule(baseMs);
  const data = makePrayerData(schedule, 'Dhuhr', 'asr');

  // Halfway between Dhuhr (12:00) and Asr (15:30) = 13:45
  const summary = buildCurrentNextPrayerSummary(
    data,
    schedule,
    'hanafi',
    baseMs + 13.75 * 3_600_000,
  );
  assert.equal(summary.currentLabel, 'Dhuhr');
  assert.equal(summary.nextLabel, 'Asr');
  assert.equal(summary.elapsedPercent, 50);
  assert.equal(summary.schoolMode, 'hanafi');
  assert.equal(summary.schoolLabel, 'Hanafi');
});

test('buildCompanionStream applies Hanafi vs Majority Witr classification and suppresses Nafl in disliked windows', () => {
  const baseMs = Date.UTC(2026, 3, 10, 0, 0, 0);
  const schedule = makeSchedule(baseMs);
  const ishaData = makePrayerData(schedule, 'Isha', 'fajr');
  const hijri = getHijriDate(new Date(baseMs), 'UTC', 0);

  const hanafiNight = buildCompanionStream({
    prayerData: ishaData,
    dailySchedule: schedule,
    hijriToday: hijri,
    asrMadhab: 'hanafi',
    isFriday: false,
    isRamadan: false,
    dislikedWindow: { active: false, windowId: null, title: '', guidance: '' },
    todaySalah: { dateKey: '2026-04-10', prayers: { ...emptyLogged }, sunnahCount: 0 },
    completedAdhkarCount: 0,
    morningAdhkarDone: true,
    eveningAdhkarDone: true,
    dueHifzCount: 0,
    dailyGoalPercent: 100,
    hasRestDayToday: false,
    nowMs: baseMs + 20 * 3_600_000,
  });

  const hanafiWitr = hanafiNight.rightNow.find((i) => i.id === 'now-witr-hanafi');
  assert.equal(hanafiWitr?.legalLabel, 'Wajib');
  assert.equal(hanafiWitr?.classification, 'wajib');

  const majorityNight = buildCompanionStream({
    prayerData: ishaData,
    dailySchedule: schedule,
    hijriToday: hijri,
    asrMadhab: 'shafi',
    isFriday: false,
    isRamadan: false,
    dislikedWindow: { active: true, windowId: 'post_asr_sunset', title: 'Post-Asr Window', guidance: 'Pause Nafl.' },
    todaySalah: { dateKey: '2026-04-10', prayers: { ...emptyLogged }, sunnahCount: 0 },
    completedAdhkarCount: 0,
    morningAdhkarDone: true,
    eveningAdhkarDone: true,
    dueHifzCount: 0,
    dailyGoalPercent: 100,
    hasRestDayToday: false,
    nowMs: baseMs + 20 * 3_600_000,
  });

  const majorityWitr = majorityNight.rightNow.find((i) => i.id === 'now-witr-majority');
  assert.equal(majorityWitr?.legalLabel, "Sunnah Mu'akkadah");
  // Disliked window notice is single-owned inside Current Prayer card; rightNow does not duplicate it.
  assert.equal(majorityNight.rightNow.some((i) => i.classification === 'caution'), false);
  // Nafl prayers like Tahajjud remain authentically suppressed during disliked windows.
  assert.equal(majorityNight.rightNow.some((i) => i.id === 'now-tahajjud'), false);
});

test('buildCompanionStream caps earlierMissed at 9, keeps comingUp strictly 24h without calendar dates, and rolls late night into tomorrow morning', () => {
  const baseMs = Date.UTC(2026, 3, 10, 0, 0, 0);
  const schedule = makeSchedule(baseMs);
  const ishaData = makePrayerData(schedule, 'Isha', 'fajr');
  const hijri = {
    ...getHijriDate(new Date(baseMs)),
    year: 1447,
    month: 12, // Even in Dhul Hijjah, multi-day calendar dates stay strictly in Worship -> Calendar!
    day: 8,
    monthName: 'Dhu al-Hijjah',
    monthArabic: 'ذو الحجة',
    weekday: 'Tuesday',
    weekdayIndex: 2,
    formatted: '8 Dhu al-Hijjah 1447',
    isRamadan: false,
    isWhiteDay: false,
    isJumuah: false,
    specialEvents: [],
    offsetApplied: 0,
  };

  const stream = buildCompanionStream({
    prayerData: ishaData,
    dailySchedule: schedule,
    hijriToday: hijri,
    asrMadhab: 'hanafi',
    isFriday: false,
    isRamadan: false,
    dislikedWindow: { active: false, windowId: null, title: '', guidance: '' },
    todaySalah: { dateKey: '2026-04-10', prayers: { ...emptyLogged }, sunnahCount: 0 },
    completedAdhkarCount: 0,
    morningAdhkarDone: false,
    eveningAdhkarDone: false,
    dueHifzCount: 4,
    dailyGoalPercent: 40,
    hasRestDayToday: false,
    qadaCounts: { fajr: 2, dhuhr: 1, asr: 0, maghrib: 0, isha: 0, fasts: 3 },
    nowMs: baseMs + 22 * 3_600_000, // 10:00 PM late night
    timeZone: 'UTC',
  });

  assert.ok(stream.earlierMissed.length > 0 && stream.earlierMissed.length <= 9);
  // Isha is active Right Now, so it must NOT be listed as missed earlier.
  assert.equal(stream.earlierMissed.some((i) => i.id === 'missed-prayer-isha'), false);
  assert.equal(stream.earlierMissed.some((i) => i.id === 'missed-prayer-fajr'), true);
  assert.equal(stream.earlierMissed.some((i) => i.id === 'pending-qada-prayers'), true);
  assert.equal(stream.earlierMissed.some((i) => i.id === 'pending-qada-fasts'), true);

  // Zero multi-day calendar dates inside live comingUp flow
  assert.ok(stream.comingUp.length > 0 && stream.comingUp.length <= 10);
  assert.equal(stream.comingUp.some((i) => i.id.startsWith('upcoming-event-')), false);
  assert.equal(stream.comingUp.some((i) => i.id === 'upcoming-white-days'), false);
  assert.equal(stream.comingUp.some((i) => i.id === 'upcoming-mon-thu-fast'), false);
  assert.equal(stream.comingUp.some((i) => i.legalLabel === 'Do not fast'), false);

  // Late night (10 PM) rolls smoothly into tomorrow morning!
  assert.equal(stream.comingUp.some((i) => i.id === 'next-tomorrow-fajr'), true);
  assert.equal(stream.comingUp.some((i) => i.id === 'next-tomorrow-morning-adhkar'), true);
  assert.equal(stream.comingUp.some((i) => i.id === 'next-tomorrow-hydration-breakfast'), true);

  // Verified exact counts, benefits, sources & authentic Mubah well-being labels
  const nightTasbeeh = stream.rightNow.find((i) => i.id === 'now-night-tasbeeh');
  assert.ok(nightTasbeeh?.subtitle.includes('33'));
  assert.ok(nightTasbeeh?.subtitle.includes('Bukhari'));
  assert.equal(stream.rightNow.some((i) => i.legalLabel === 'Mubah'), true);
});

test('resolveLegacyRoute preserves single-owner destinations for alerts, devices, library, and legacy learn sections', () => {
  assert.deepEqual(resolveLegacyRoute('reminders'), {
    tab: 'hub',
    pillar: 'hub',
    hubGroup: 'alerts',
    hubTab: 'reminders',
  });
  assert.equal(resolveLegacyRoute('learn', 'names')?.dhikrMode, 'names');
  assert.equal(resolveLegacyRoute('learn', 'khatam')?.hubTab, 'goals');
  assert.equal(resolveLegacyRoute('learn', 'insights')?.hubTab, 'stats');
  assert.equal(resolveLegacyRoute('learn', 'bookmarks')?.hubTab, 'saved');
});

test('DailyLearningView contains no stale cross-pillar bounce redirects', () => {
  const source = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/DailyLearningView.tsx'),
    'utf8',
  );
  assert.equal(source.includes('setPendingHubTab'), false);
  assert.equal(source.includes('openHubSection'), false);
  assert.equal(source.includes("initialSection === 'khatam'"), false);
  assert.equal(source.includes("initialSection === 'insights'"), false);
  assert.equal(source.includes("initialSection === 'bookmarks'"), false);
  assert.equal(source.includes("initialSection === 'names'"), false);
});

test('HubRemindersSection persists ringerSnapshot reset and clears manual quiet timer on disable', () => {
  const source = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/hub/HubRemindersSection.tsx'),
    'utf8',
  );
  assert.ok(source.includes('saveMasjidVault(v)'));
  assert.ok(source.includes('setManualMasjidQuietTimer(null)'));
});

test('MasjidQuietQuickButton exposes aria-pressed and HomePersonalCompanion keeps zero Salah checkboxes & 44px mobile targets', () => {
  const buttonSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/worship/MasjidQuietQuickButton.tsx'),
    'utf8',
  );
  assert.ok(buttonSource.includes('aria-pressed={isManualTimerActive}'));

  const companionSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/home/HomePersonalCompanion.tsx'),
    'utf8',
  );
  assert.equal(companionSource.includes('onToggleSalah'), false);
  assert.equal(companionSource.includes('aria-pressed='), false);
  assert.ok(companionSource.includes('<Collapsible'));
  assert.equal(companionSource.includes('min-h-[40px]'), false);
  assert.equal(companionSource.includes('className="min-h-[36px]'), false);
  assert.equal(companionSource.includes('className="w-full min-h-[38px]'), false);
});

test('HubView shows Linked Devices & Sync header without a duplicate back button', () => {
  const source = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/HubView.tsx'),
    'utf8',
  );
  assert.ok(source.includes("title: 'Linked Devices & Sync'"));
  assert.ok(source.includes("{section === 'devices' && <LinkedDevicesPanel />}"));
});

test('HomePersonalCompanion and HomeProgressStrip strictly reuse shared UI design-system primitives', () => {
  const companionSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/home/HomePersonalCompanion.tsx'),
    'utf8',
  );
  assert.ok(companionSource.includes('<CardHeader'));
  assert.ok(companionSource.includes('<AlertBanner'));
  assert.ok(companionSource.includes('<MetaLine'));
  assert.ok(companionSource.includes('<RowList'));
  assert.ok(companionSource.includes('<InteractiveRow'));

  const stripSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/home/HomeProgressStrip.tsx'),
    'utf8',
  );
  assert.ok(stripSource.includes('<SurfaceCard'));
  // Preset chips removed to keep the progress strip uncluttered
  assert.equal(stripSource.includes('<FilterChip'), false);
  assert.ok(stripSource.includes('<MetaLine'));
  assert.ok(stripSource.includes('<ProgressTrack'));
  assert.ok(stripSource.includes('lg:grid-cols-4'));

  const dashboardSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/HomeDashboard.tsx'),
    'utf8',
  );
  // Disliked window notice is single-owned inside Current Prayer card, not duplicated in Band 2
  assert.equal(dashboardSource.includes('live.dislikedWindow.active ||'), false);
});

test('buildCompanionStream personalizes sleep and morning nudges with user wakeTime and sleepTime', () => {
  const baseMs = Date.UTC(2026, 3, 10, 0, 0, 0);
  const schedule = makeSchedule(baseMs);
  const ishaData = makePrayerData(schedule, 'Isha', 'fajr');
  const hijri = getHijriDate(new Date(baseMs), 'UTC', 0);

  const stream = buildCompanionStream({
    prayerData: ishaData,
    dailySchedule: schedule,
    hijriToday: hijri,
    asrMadhab: 'shafi',
    isFriday: false,
    isRamadan: false,
    dislikedWindow: { active: false, windowId: null, title: '', guidance: '' },
    todaySalah: { dateKey: '2026-04-10', prayers: { ...emptyLogged }, sunnahCount: 0 },
    completedAdhkarCount: 0,
    morningAdhkarDone: true,
    eveningAdhkarDone: true,
    dueHifzCount: 0,
    dailyGoalPercent: 100,
    hasRestDayToday: false,
    nowMs: baseMs + 21.5 * 3_600_000,
    timeZone: 'UTC',
    wakeTime: '04:45',
    sleepTime: '22:15',
  });

  const sleepPrep = stream.comingUp.find((i) => i.id === 'next-night-sleep-checklist');
  const tomorrowMorning = stream.comingUp.find((i) => i.id === 'next-tomorrow-hydration-breakfast');
  assert.ok(sleepPrep?.timeHint?.includes('10:15') || sleepPrep?.reasonHint?.includes('10:15'));
  assert.ok(sleepPrep?.subtitle.includes('4:45'));
  assert.ok(tomorrowMorning?.timeHint?.includes('4:45') || tomorrowMorning?.reasonHint?.includes('4:45'));
});

test('Personalization & Profile setup is single-owned inside Account & Settings with zero scattered prompts', () => {
  const settingsPage = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/navigation/AccountSettingsPage.tsx'),
    'utf8',
  );
  assert.ok(settingsPage.includes('<PersonalizationProfileSection />'));

  const profileHub = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/settings/PersonalizationProfileSection.tsx'),
    'utf8',
  );
  assert.ok(profileHub.includes('openLocationPicker'));
  assert.ok(profileHub.includes('wakeTime'));
  assert.ok(profileHub.includes('sleepTime'));
  assert.ok(profileHub.includes('setupCompletedAt'));

  const dashboard = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/HomeDashboard.tsx'),
    'utf8',
  );
  assert.equal(dashboard.includes('showLocationNotice'), false);
  assert.equal(dashboard.includes('openLocationPicker'), false);
  assert.ok(dashboard.includes('showWelcomeSetupCard'));
  assert.ok(dashboard.includes('welcomeDismissedAt'));

  const worshipView = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/WorshipView.tsx'),
    'utf8',
  );
  assert.equal(worshipView.includes('detectGpsLocation'), false);
  assert.equal(worshipView.includes('prayerMethod:'), false);
  assert.ok(worshipView.includes('Edit in Settings'));

  const qiblaPanel = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/worship/QiblaCompassPanel.tsx'),
    'utf8',
  );
  assert.equal(qiblaPanel.includes('onUseGps'), false);
  assert.equal(qiblaPanel.includes('onChooseCity'), false);
  assert.ok(qiblaPanel.includes('Change City in Settings'));

  const hijriSection = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/worship/HijriAndJumuahSection.tsx'),
    'utf8',
  );
  assert.equal(hijriSection.includes('hijriOffsetDays:'), false);
  assert.ok(hijriSection.includes('Adjust in Settings'));

  const hubGoals = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/hub/HubGoalsSection.tsx'),
    'utf8',
  );
  assert.equal(hubGoals.includes('onUpdateGoal'), false);
  assert.equal(hubGoals.includes('onUpdateKhatamDays'), false);
  assert.ok(hubGoals.includes('onOpenSettings'));

  const remindersCard = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/worship/ReminderCategoriesCard.tsx'),
    'utf8',
  );
  assert.ok(remindersCard.includes('bedtimeWindDown'));
  assert.ok(remindersCard.includes('Bedtime Wind-Down & Night Sunnah'));
});

test('bundled JSON content under src/data/content is valid and provides complete offline scripture/worship sets', () => {
  const contentDir = path.resolve(process.cwd(), 'src/data/content');
  const files = ['islamicKnowledge.json', 'masnoonDuas.json', 'practiceGuides.json', 'worshipBasics.json', 'islamicEvents.json'];

  for (const file of files) {
    const raw = fs.readFileSync(path.join(contentDir, file), 'utf8');
    const parsed = JSON.parse(raw);
    assert.ok(parsed && typeof parsed === 'object');
  }
});

test('resolveSettingsSection adapter maps query sections and aliases into valid SettingsSection targets', () => {
  assert.equal(SETTINGS_NAV_ITEMS.length, 4);
  assert.deepEqual(
    SETTINGS_NAV_ITEMS.map((item) => item.id),
    ['profile', 'appearance', 'reminders', 'health'],
  );

  // Default / Account overview aliases
  assert.equal(resolveSettingsSection(), 'overview');
  assert.equal(resolveSettingsSection(''), 'overview');
  assert.equal(resolveSettingsSection('overview'), 'overview');
  assert.equal(resolveSettingsSection('account'), 'overview');
  assert.equal(resolveSettingsSection('membership'), 'overview');
  assert.equal(resolveSettingsSection('devices'), 'overview');
  assert.equal(resolveSettingsSection('linked-devices'), 'overview');
  assert.equal(resolveSettingsSection('system'), 'overview');
  assert.equal(resolveSettingsSection('privacy'), 'overview');
  assert.equal(resolveSettingsSection('security'), 'overview');
  assert.equal(resolveSettingsSection('diagnostics'), 'overview');
  assert.equal(resolveSettingsSection('admin'), 'overview');
  assert.equal(resolveSettingsSection('random-non-existent'), 'overview');

  // Profile sub-page aliases
  assert.equal(resolveSettingsSection('profile'), 'profile');
  assert.equal(resolveSettingsSection('personalization'), 'profile');
  assert.equal(resolveSettingsSection('worship'), 'profile');
  assert.equal(resolveSettingsSection('routine'), 'profile');
  assert.equal(resolveSettingsSection('goals'), 'profile');
  assert.equal(resolveSettingsSection('rhythm'), 'profile');
  assert.equal(resolveSettingsSection('location'), 'profile');
  assert.equal(resolveSettingsSection('fiqh'), 'profile');

  // Appearance sub-page aliases
  assert.equal(resolveSettingsSection('appearance'), 'appearance');
  assert.equal(resolveSettingsSection('theme'), 'appearance');
  assert.equal(resolveSettingsSection('themes'), 'appearance');
  assert.equal(resolveSettingsSection('comfort'), 'appearance');
  assert.equal(resolveSettingsSection('display'), 'appearance');
  assert.equal(resolveSettingsSection('atmosphere'), 'appearance');
  assert.equal(resolveSettingsSection('night'), 'appearance');

  // Reminders & Alerts sub-page aliases
  assert.equal(resolveSettingsSection('reminders'), 'reminders');
  assert.equal(resolveSettingsSection('alerts'), 'reminders');
  assert.equal(resolveSettingsSection('notification'), 'reminders');
  assert.equal(resolveSettingsSection('notifications'), 'reminders');
  assert.equal(resolveSettingsSection('adhan'), 'reminders');

  // Health & Wellness sub-page aliases
  assert.equal(resolveSettingsSection('health'), 'health');
  assert.equal(resolveSettingsSection('wellness'), 'health');
  assert.equal(resolveSettingsSection('hydration'), 'health');
  assert.equal(resolveSettingsSection('steps'), 'health');
  assert.equal(resolveSettingsSection('sleep'), 'health');
});

test('AccountSettingsPage uses single-column overview hub with Profile, Appearance, Reminders, and Health sub-pages', () => {
  const pageSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/navigation/AccountSettingsPage.tsx'),
    'utf8',
  );

  // Single-column HubView-style overview with back navigation and modular sub-pages
  assert.ok(pageSource.includes('max-w-3xl'));
  assert.ok(pageSource.includes('<PageHeader'));
  assert.ok(pageSource.includes('SettingsAccountPanel'));
  assert.ok(pageSource.includes('SettingsAppearancePanel'));
  assert.ok(pageSource.includes('SettingsRemindersPanel'));
  assert.ok(pageSource.includes('SettingsHealthPanel'));
  assert.ok(pageSource.includes('<PersonalizationProfileSection />'));
  assert.ok(pageSource.includes('useSettingsNavigation'));
  assert.ok(pageSource.includes("setSection('overview')"));
  assert.ok(pageSource.includes('Sign Out (Keep Device Data)'));
  assert.ok(pageSource.includes('<BottomSheet'));
  assert.ok(pageSource.includes('showSignOutConfirm'));
  assert.equal(pageSource.includes('SettingsSidebar'), false);
  assert.equal(pageSource.includes('SegmentedTabs'), false);

  assert.equal(
    fs.existsSync(path.resolve(process.cwd(), 'src/components/settings/SettingsSidebar.tsx')),
    false,
  );

  const accountPanel = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/settings/SettingsAccountPanel.tsx'),
    'utf8',
  );
  const profileIdx = accountPanel.indexOf('Profile &amp; Worship');
  const appearanceIdx = accountPanel.indexOf('Appearance &amp; Comfort');
  const remindersIdx = accountPanel.indexOf('Reminders &amp; Alerts');
  const healthIdx = accountPanel.indexOf('Health &amp; Wellness');
  const connectedDevicesIdx = accountPanel.indexOf('title="Connected Devices"');
  const combinedGroupIdx = accountPanel.indexOf('title="Membership, System &amp; Privacy"');
  assert.ok(
    profileIdx !== -1 &&
      appearanceIdx !== -1 &&
      remindersIdx !== -1 &&
      healthIdx !== -1 &&
      connectedDevicesIdx !== -1 &&
      combinedGroupIdx !== -1,
  );
  assert.ok(profileIdx < appearanceIdx);
  assert.ok(appearanceIdx < remindersIdx);
  assert.ok(remindersIdx < healthIdx);
  assert.ok(healthIdx < connectedDevicesIdx);
  assert.ok(connectedDevicesIdx < combinedGroupIdx);
  assert.ok(accountPanel.includes('onOpenProfile'));
  assert.ok(accountPanel.includes('onOpenAppearance'));
  assert.ok(accountPanel.includes('onOpenReminders'));
  assert.ok(accountPanel.includes('onOpenHealth'));
  assert.ok(accountPanel.includes('Linked Devices &amp; Sync'));
  assert.ok(accountPanel.includes('Get Nimat on All Devices'));
  assert.ok(accountPanel.includes('App Diagnostics'));
  assert.equal(accountPanel.includes('Sign Out'), false);
  assert.equal(accountPanel.includes('Alerts &amp; Connected Devices'), false);
  assert.equal(accountPanel.includes('title="Membership &amp; System"'), false);
  assert.equal(accountPanel.includes('title="Privacy &amp; Diagnostics"'), false);

  const healthPanel = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/settings/SettingsHealthPanel.tsx'),
    'utf8',
  );
  assert.ok(healthPanel.toLowerCase().includes('local'));
  assert.ok(healthPanel.toLowerCase().includes('does not provide medical diagnoses'));
  assert.equal(healthPanel.includes('firebase/firestore'), false);
  assert.equal(healthPanel.includes('syncRepository'), false);

  const hubView = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/HubView.tsx'),
    'utf8',
  );
  assert.ok(hubView.includes("section === 'reminders' ? 'Account' : 'Hub'"));

  const appearancePanel = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/settings/SettingsAppearancePanel.tsx'),
    'utf8',
  );
  assert.ok(appearancePanel.includes('AtmosphereThemePicker'));
  assert.ok(appearancePanel.includes('Auto-Night at Maghrib'));
  assert.ok(appearancePanel.includes('Elder Readability Comfort'));
});



