import type { HijriDateInfo } from '../services/hijriCalendar';
import type {
  ComputedPrayerData,
  PrayerDailySchedule,
  PrayerScheduleItem,
} from '../services/prayerService';
import type {
  AsrMadhab,
  DailySalahRecord,
  QadaCounts,
  SalahPrayerKey,
} from '../types/app';
import type { DislikedPrayerWindowInfo } from './companionModes';
import type {
  DhikrInlineMode,
  FastingZakatInlineMode,
  PrayerInlineMode,
  WorshipPillarTab,
} from './navigationRoutes';

export type LegalClassification =
  | 'fard'
  | 'wajib'
  | 'sunnah_muakkadah'
  | 'sunnah_ghair_muakkadah'
  | 'nafl'
  | 'mustahabb'
  | 'mubah'
  | 'caution';

export type SchoolGuidanceMode = 'hanafi' | 'majority';

export type CompanionRouteAction =
  | {
      kind: 'worship';
      tab: WorshipPillarTab;
      prayerMode?: PrayerInlineMode;
      dhikrMode?: DhikrInlineMode;
      fastingZakatMode?: FastingZakatInlineMode;
    }
  | { kind: 'surah'; surahNumber: number; ayahNumber: number }
  | { kind: 'hifz' }
  | { kind: 'hadith' }
  | { kind: 'scholar' }
  | { kind: 'learn'; section: 'guides' | 'lessons' | 'topics' }
  | { kind: 'hub'; section: 'goals' | 'reminders' | 'saved' | 'stats' };

export interface CompanionStreamItem {
  id: string;
  band: 'earlier' | 'now' | 'upcoming';
  title: string;
  subtitle: string;
  legalLabel: string;
  classification: LegalClassification;
  timeHint?: string;
  arabicHint?: string;
  reasonHint?: string;
  action: CompanionRouteAction;
}

export interface CurrentNextPrayerSummary {
  currentLabel: string;
  currentArabic: string;
  currentStartTime: string;
  nextLabel: string;
  nextArabic: string;
  nextTime: string;
  nextCountdown: string;
  elapsedPercent: number;
  lastThirdOfNight: string;
  schoolMode: SchoolGuidanceMode;
  schoolLabel: string;
}

export interface CompanionStream {
  earlierMissed: CompanionStreamItem[];
  rightNow: CompanionStreamItem[];
  comingUp: CompanionStreamItem[];
  schoolMode: SchoolGuidanceMode;
  schoolLabel: string;
}

export interface CompanionStreamInput {
  prayerData: ComputedPrayerData;
  dailySchedule: PrayerDailySchedule;
  hijriToday: HijriDateInfo;
  asrMadhab: AsrMadhab;
  isFriday: boolean;
  isRamadan: boolean;
  dislikedWindow: DislikedPrayerWindowInfo;
  todaySalah: DailySalahRecord;
  completedAdhkarCount: number;
  morningAdhkarDone: boolean;
  eveningAdhkarDone: boolean;
  dueHifzCount: number;
  dailyGoalPercent: number;
  hasRestDayToday: boolean;
  qadaCounts?: QadaCounts;
  nowMs: number;
  timeZone?: string;
  wakeTime?: string;
  sleepTime?: string;
  maxEarlier?: number;
  maxUpcoming?: number;
}

function formatRoutineTimeLabel(hhmm: string | undefined): string | undefined {
  if (!hhmm || !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(hhmm)) return undefined;
  const [hRaw, m] = hhmm.split(':').map(Number);
  const suffix = hRaw >= 12 ? 'PM' : 'AM';
  const h12 = hRaw % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

const FARD_ORDER: ReadonlyArray<{ key: SalahPrayerKey; label: string; arabic: string; rakat: number }> = [
  { key: 'fajr', label: 'Fajr', arabic: 'الفجر', rakat: 2 },
  { key: 'dhuhr', label: 'Dhuhr', arabic: 'الظهر', rakat: 4 },
  { key: 'asr', label: 'Asr', arabic: 'العصر', rakat: 4 },
  { key: 'maghrib', label: 'Maghrib', arabic: 'المغرب', rakat: 3 },
  { key: 'isha', label: 'Isha', arabic: 'العشاء', rakat: 4 },
];

export function resolveSchoolGuidance(asrMadhab: AsrMadhab): {
  mode: SchoolGuidanceMode;
  label: string;
} {
  if (asrMadhab === 'hanafi') {
    return { mode: 'hanafi', label: 'Hanafi' };
  }
  return { mode: 'majority', label: "Majority (Shafi'i · Maliki · Hanbali)" };
}

export function getLegalLabelText(classification: LegalClassification): string {
  switch (classification) {
    case 'fard':
      return 'Fard';
    case 'wajib':
      return 'Wajib';
    case 'sunnah_muakkadah':
      return "Sunnah Mu'akkadah";
    case 'sunnah_ghair_muakkadah':
      return "Sunnah Ghair Mu'akkadah";
    case 'nafl':
      return 'Nafl';
    case 'mustahabb':
      return 'Mustahabb';
    case 'mubah':
      return 'Mubah';
    case 'caution':
      return 'Caution';
  }
}

function formatClockTime(date: Date, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  }
}

function formatRelativeWait(targetMs: number, nowMs: number): string {
  const diffMin = Math.round((targetMs - nowMs) / 60_000);
  if (diffMin <= 0) return 'Soon';
  if (diffMin < 60) return `In ${diffMin}m`;
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return mins === 0 ? `In ${hrs}h` : `In ${hrs}h ${mins}m`;
}

/**
 * Summarizes only the active prayer window (with elapsed progress) and next obligatory prayer.
 */
export function buildCurrentNextPrayerSummary(
  prayerData: ComputedPrayerData,
  dailySchedule: PrayerDailySchedule,
  asrMadhab: AsrMadhab,
  nowMs: number,
): CurrentNextPrayerSummary {
  const school = resolveSchoolGuidance(asrMadhab);
  const items = dailySchedule.items;
  const currentItem = items.find((i) => i.label === prayerData.currentPrayerLabel) ?? items[0];
  const nextItem = prayerData.nextPrayer;

  const startMs = currentItem ? currentItem.time.getTime() : nowMs;
  const endMs = nextItem.time.getTime();
  // When currently in Isha after midnight before Fajr, clamp smoothly using a 6h span fallback.
  const effectiveStartMs = endMs > startMs ? startMs : endMs - 6 * 3_600_000;
  const span = Math.max(1, endMs - effectiveStartMs);
  const elapsedPercent = Math.max(0, Math.min(100, Math.round(((nowMs - effectiveStartMs) / span) * 100)));

  return {
    currentLabel: currentItem?.label ?? prayerData.currentPrayerLabel,
    currentArabic: currentItem?.arabicLabel ?? '',
    currentStartTime: currentItem?.formattedTime ?? '',
    nextLabel: nextItem.label,
    nextArabic: nextItem.arabicLabel,
    nextTime: nextItem.formattedTime,
    nextCountdown: nextItem.countdownText,
    elapsedPercent,
    lastThirdOfNight: dailySchedule.lastThirdOfNight,
    schoolMode: school.mode,
    schoolLabel: school.label,
  };
}

function getWindowSunnahSummary(
  item: PrayerScheduleItem,
  schoolMode: SchoolGuidanceMode,
  isFriday: boolean,
): string {
  switch (item.key) {
    case 'fajr':
      return "2 Fard · 2 Sunnah Mu'akkadah before — dawn light & protection (Sahih Muslim 725).";
    case 'sunrise':
      return 'Pause voluntary prayers ~15–20m after sunrise until the sun clears (Sahih Muslim 827).';
    case 'dhuhr':
      if (isFriday) {
        return schoolMode === 'hanafi'
          ? "Jumu'ah 2 Fard · 4 Sunnah before & 4 after — congregational prayer (Hanafi)."
          : "Jumu'ah 2 Fard · 2–4 Sunnah after — congregational prayer (Sahih Muslim 881).";
      }
      return "4 Fard · 4 Sunnah before, 2 after — Rawatib reward (Jami' at-Tirmidhi 415).";
    case 'asr':
      return "4 Fard · 4 Ghair Mu'akkadah before — mercy upon whoever prays it (Tirmidhi 430).";
    case 'maghrib':
      return "3 Fard · 2 Sunnah Mu'akkadah after — sunset remembrance & gratitude (Bukhari 1172).";
    case 'isha':
      return schoolMode === 'hanafi'
        ? '4 Fard · 2 Sunnah · 3 Wajib Witr — close the night in prayer (Hanafi).'
        : "4 Fard · 2 Sunnah · Odd Witr (Sunnah Mu'akkadah) — close the night in prayer (Bukhari 998).";
  }
}

/**
 * Pure real-time 12–24 hour personal companion flow producing 3 calm, ordered bands:
 * 1. earlierMissed (0–9 recent unlogged/overdue/pending items, Fard & Qada prioritized, zero guilt)
 * 2. rightNow (active Fard/Wajib/Sunnah + exact-count Tasbeeh/Surah with benefit & source + Sunnah well-being)
 * 3. comingUp (strictly next 12–24 hours: remaining today windows + rollover into tonight & tomorrow morning)
 *
 * Multi-day Hijri calendar dates (Eid, Muharram, Ashura, Arafah, White Days, weekday fasts)
 * are intentionally excluded so they live strictly inside Worship → Calendar.
 */
export function buildCompanionStream(input: CompanionStreamInput): CompanionStream {
  const {
    prayerData,
    dailySchedule,
    asrMadhab,
    isFriday,
    isRamadan,
    dislikedWindow,
    todaySalah,
    completedAdhkarCount,
    morningAdhkarDone,
    eveningAdhkarDone,
    dueHifzCount,
    dailyGoalPercent,
    hasRestDayToday,
    qadaCounts,
    nowMs,
    timeZone,
    wakeTime,
    sleepTime,
    maxEarlier = 9,
    maxUpcoming = 10,
  } = input;

  const school = resolveSchoolGuidance(asrMadhab);
  const currentLabel = prayerData.currentPrayerLabel;
  const itemByKey = new Map(dailySchedule.items.map((item) => [item.key, item]));
  const tomorrowFajrFormatted = formatClockTime(dailySchedule.tomorrowFajr, timeZone);
  const sleepTimeLabel = formatRoutineTimeLabel(sleepTime);
  const wakeTimeLabel = formatRoutineTimeLabel(wakeTime);

  /* --------------------------------------------------------------------------
     BAND 1 — EARLIER / MISSED (Compassionate, Fard & Qada first, capped at 9)
     -------------------------------------------------------------------------- */
  const earlierMissed: CompanionStreamItem[] = [];

  const elapsedUnlogged = FARD_ORDER.filter((p) => {
    const scheduleItem = itemByKey.get(p.key);
    if (!scheduleItem) return false;
    // Exclude the currently active prayer — it sits cleanly inside Right Now.
    if (scheduleItem.label === currentLabel) return false;
    return nowMs > scheduleItem.time.getTime() && !todaySalah.prayers[p.key];
  }).reverse();

  for (const prayer of elapsedUnlogged) {
    const scheduleItem = itemByKey.get(prayer.key);
    earlierMissed.push({
      id: `missed-prayer-${prayer.key}`,
      band: 'earlier',
      title: `${prayer.label} not yet logged`,
      subtitle: `${prayer.rakat} rak'at Fard — open Prayer to log or review calmly.`,
      legalLabel: 'Fard',
      classification: 'fard',
      timeHint: scheduleItem?.formattedTime,
      arabicHint: prayer.arabic,
      reasonHint: 'Earlier today',
      action: { kind: 'worship', tab: 'prayer', prayerMode: 'times' },
    });
  }

  // Pending Qada counts (Fard obligations prioritized ahead of voluntary reminders)
  if (qadaCounts) {
    const qadaPrayersTotal =
      (qadaCounts.fajr || 0) +
      (qadaCounts.dhuhr || 0) +
      (qadaCounts.asr || 0) +
      (qadaCounts.maghrib || 0) +
      (qadaCounts.isha || 0);
    if (qadaPrayersTotal > 0) {
      earlierMissed.push({
        id: 'pending-qada-prayers',
        band: 'earlier',
        title: `Qada prayers (${qadaPrayersTotal} tracked)`,
        subtitle: 'Make up missed obligatory prayers steadily at your pace in Fasting & Qada.',
        legalLabel: 'Fard',
        classification: 'fard',
        reasonHint: 'Saved Qada log',
        action: { kind: 'worship', tab: 'fasting_zakat', fastingZakatMode: 'fasting' },
      });
    }
    if ((qadaCounts.fasts || 0) > 0) {
      earlierMissed.push({
        id: 'pending-qada-fasts',
        band: 'earlier',
        title: `Qada fasts (${qadaCounts.fasts} remaining)`,
        subtitle: 'Plan make-up Ramadan fasts outside Eid & Tashreeq days.',
        legalLabel: 'Fard',
        classification: 'fard',
        reasonHint: 'Saved Qada log',
        action: { kind: 'worship', tab: 'fasting_zakat', fastingZakatMode: 'fasting' },
      });
    }
  }

  const dhuhrMs = itemByKey.get('dhuhr')?.time.getTime() ?? Infinity;
  if (!morningAdhkarDone && nowMs >= dhuhrMs) {
    earlierMissed.push({
      id: 'missed-morning-adhkar',
      band: 'earlier',
      title: 'Morning Adhkar',
      subtitle: 'Ayat al-Kursi (1×) & protection duas (3×) can still be read quietly (Sahih Muslim 2723).',
      legalLabel: 'Mustahabb',
      classification: 'mustahabb',
      reasonHint: 'Best after Fajr',
      action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'adhkar' },
    });
  }

  const ishaMs = itemByKey.get('isha')?.time.getTime() ?? Infinity;
  if (!eveningAdhkarDone && nowMs >= ishaMs) {
    earlierMissed.push({
      id: 'missed-evening-adhkar',
      band: 'earlier',
      title: 'Evening Adhkar',
      subtitle: 'Closing remembrance (1×–3× each) for calm & protection before sleep (Sahih Muslim 2723).',
      legalLabel: 'Mustahabb',
      classification: 'mustahabb',
      reasonHint: 'Best after Asr',
      action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'adhkar' },
    });
  }

  if (dueHifzCount > 0) {
    earlierMissed.push({
      id: 'missed-hifz-due',
      band: 'earlier',
      title: `${dueHifzCount} Hifz ${dueHifzCount === 1 ? 'card' : 'cards'} waiting`,
      subtitle: 'Short active-recall review keeps memorized verses steady in your heart.',
      legalLabel: 'Mustahabb',
      classification: 'mustahabb',
      reasonHint: 'Spaced repetition',
      action: { kind: 'hifz' },
    });
  }

  const asrMs = itemByKey.get('asr')?.time.getTime() ?? Infinity;
  if (dailyGoalPercent < 100 && !hasRestDayToday && nowMs >= asrMs) {
    earlierMissed.push({
      id: 'missed-reading-goal',
      band: 'earlier',
      title: 'Daily Quran goal open',
      subtitle: `${dailyGoalPercent}% complete today — even a few calm verses earn tenfold reward per letter (Tirmidhi 2910).`,
      legalLabel: 'Mustahabb',
      classification: 'mustahabb',
      reasonHint: 'Today’s goal',
      action: { kind: 'hub', section: 'goals' },
    });
  }

  /* --------------------------------------------------------------------------
     BAND 2 — RIGHT NOW (Active prayer, verified counts/benefits & Sunnah habits)
     Disliked window notice is single-owned inside the Current Prayer card;
     dislikedWindow.active remains used below strictly for authentic Nafl suppression.
     -------------------------------------------------------------------------- */
  const rightNow: CompanionStreamItem[] = [];

  switch (currentLabel) {
    case 'Fajr': {
      rightNow.push(
        {
          id: 'now-fajr-fard',
          band: 'now',
          title: 'Fajr · 2 rak’at',
          subtitle: todaySalah.prayers.fajr
            ? 'Logged in Prayer — enter the morning with serenity and gratitude.'
            : 'Primary dawn obligation — whoever prays Fajr is under Allah’s protection (Sahih Muslim 657).',
          legalLabel: 'Fard',
          classification: 'fard',
          timeHint: itemByKey.get('fajr')?.formattedTime,
          arabicHint: 'الفجر',
          action: { kind: 'worship', tab: 'prayer', prayerMode: 'times' },
        },
        {
          id: 'now-fajr-sunnah',
          band: 'now',
          title: '2 rak’at before Fajr',
          subtitle: "Emphasized Sunnah better than the world and what it contains (Sahih Muslim 725).",
          legalLabel: "Sunnah Mu'akkadah",
          classification: 'sunnah_muakkadah',
          action: { kind: 'learn', section: 'guides' },
        },
        {
          id: 'now-morning-adhkar',
          band: 'now',
          title: completedAdhkarCount > 0 ? 'Continue Morning Adhkar' : 'Morning Adhkar · Ayat al-Kursi & 3 Quls',
          subtitle: '1× Ayat al-Kursi & 3× each Qul — morning protection & serenity (Abi Dawud 5082 · Sahih).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'adhkar' },
        },
        {
          id: 'now-morning-tasbeeh',
          band: 'now',
          title: 'SubhanAllahi wa bihamdihi · 100×',
          subtitle: '100 times in the morning — sins forgiven even if like sea foam (Sahih al-Bukhari 6405).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          arabicHint: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
          action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'tasbeeh' },
        },
        {
          id: 'now-morning-hydration',
          band: 'now',
          title: 'Drink Water & Light Breakfast',
          subtitle: 'Sit, say Bismillah, drink in 3 calm sips & finish with Alhamdulillah (Sahih Muslim 2028).',
          legalLabel: 'Mubah',
          classification: 'mubah',
          reasonHint: 'Sunnah etiquette',
          action: { kind: 'learn', section: 'topics' },
        },
      );
      break;
    }
    case 'Sunrise': {
      if (!dislikedWindow.active) {
        rightNow.push({
          id: 'now-duha',
          band: 'now',
          title: 'Ishraq / Duha · 2–8 rak’at',
          subtitle: '2 rak’at fulfills charity due upon every joint of your body (Sahih Muslim 720).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          action: { kind: 'learn', section: 'guides' },
        });
      }
      rightNow.push(
        {
          id: 'now-sunrise-tasbeeh',
          band: 'now',
          title: 'SubhanAllahi wa bihamdihi · 100×',
          subtitle: '100 times this morning — unmatched weight in the Scale & forgiveness (Sahih al-Bukhari 6405).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          arabicHint: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
          action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'tasbeeh' },
        },
        {
          id: 'now-sunrise-khairat',
          band: 'now',
          title: 'Morning Khairat / Sadaqah',
          subtitle: 'A kind word, smile, or small charity protects and blesses your day (Sahih Muslim 1009).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          action: { kind: 'worship', tab: 'fasting_zakat', fastingZakatMode: 'zakat' },
        },
        {
          id: 'now-sunrise-hydration',
          band: 'now',
          title: 'Morning Hydration & Stretch',
          subtitle: 'Pause for a glass of water seated with Bismillah to stay steady before midday work (Muslim 2028).',
          legalLabel: 'Mubah',
          classification: 'mubah',
          reasonHint: 'Well-being',
          action: { kind: 'learn', section: 'topics' },
        },
      );
      break;
    }
    case 'Dhuhr': {
      rightNow.push(
        {
          id: 'now-dhuhr-fard',
          band: 'now',
          title: isFriday ? "Jumu'ah (2) or Dhuhr (4)" : 'Dhuhr · 4 rak’at',
          subtitle: todaySalah.prayers.dhuhr
            ? 'Logged in Prayer — continue calmly with remembrance & rest.'
            : isFriday
              ? "Congregational Jumu'ah 2 rak'at Fard; Dhuhr 4 if praying alone (Sahih al-Bukhari 883)."
              : 'Midday obligation — opens the gates of mercy & renews focus (Log in Worship → Prayer).',
          legalLabel: 'Fard',
          classification: 'fard',
          timeHint: itemByKey.get('dhuhr')?.formattedTime,
          arabicHint: isFriday ? 'الجمعة' : 'الظهر',
          action: { kind: 'worship', tab: 'prayer', prayerMode: 'times' },
        },
        {
          id: 'now-dhuhr-sunnah',
          band: 'now',
          title: isFriday
            ? school.mode === 'hanafi'
              ? '4 before & 4 after Jumu’ah'
              : '2–4 after Jumu’ah'
            : '4 before & 2 after Dhuhr',
          subtitle: isFriday
            ? `Emphasized Sunnah Rawatib (${school.label}) · 4 after Jumu'ah (Sahih Muslim 881).`
            : `Emphasized Sunnah Rawatib (${school.label}) — shields from the Fire (Tirmidhi 428).`,
          legalLabel: "Sunnah Mu'akkadah",
          classification: 'sunnah_muakkadah',
          action: { kind: 'learn', section: 'guides' },
        },
        {
          id: 'now-dhuhr-istighfar',
          band: 'now',
          title: 'Astaghfirullah · 100×',
          subtitle: '100 times — the Prophet ﷺ sought forgiveness over 70 times daily (Sahih al-Bukhari 6307).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          arabicHint: 'أَسْتَغْفِرُ اللَّهَ',
          action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'tasbeeh' },
        },
        {
          id: 'now-dhuhr-meal',
          band: 'now',
          title: 'Midday Meal, Water & Short Rest',
          subtitle: 'Eat with Bismillah leaving one-third for food, water & breath (Tirmidhi 2380); brief Qaylulah restores focus.',
          legalLabel: 'Mubah',
          classification: 'mubah',
          reasonHint: 'Sunnah etiquette',
          action: { kind: 'learn', section: 'topics' },
        },
      );
      break;
    }
    case 'Asr': {
      rightNow.push(
        {
          id: 'now-asr-fard',
          band: 'now',
          title: 'Asr · 4 rak’at',
          subtitle: todaySalah.prayers.asr
            ? 'Logged in Prayer — pause voluntary prayers until Maghrib (Sahih al-Bukhari 586).'
            : 'Afternoon obligation — the angels gather during Asr & Fajr (Sahih al-Bukhari 555).',
          legalLabel: 'Fard',
          classification: 'fard',
          timeHint: itemByKey.get('asr')?.formattedTime,
          arabicHint: 'العصر',
          action: { kind: 'worship', tab: 'prayer', prayerMode: 'times' },
        },
        {
          id: 'now-asr-adhkar',
          band: 'now',
          title: 'Evening Adhkar · Ayat al-Kursi & 3 Quls',
          subtitle: '1× Ayat al-Kursi & 3× each Qul after Asr — protection through the night (Abi Dawud 5082).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'adhkar' },
        },
        {
          id: 'now-asr-tahlil',
          band: 'now',
          title: 'La ilaha illallah · 100×',
          subtitle: '100 times daily — reward like freeing ten slaves & shield from Shaytan (Bukhari 3293 · Muslim 2691).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          arabicHint: 'لَا إِلَٰهَ إِلَّا اللَّهُ',
          action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'tasbeeh' },
        },
        {
          id: 'now-asr-water',
          band: 'now',
          title: 'Afternoon Water & Quiet Break',
          subtitle: 'Rehydrate seated in 3 calm sips with gratitude before evening sets in (Sahih Muslim 2028).',
          legalLabel: 'Mubah',
          classification: 'mubah',
          reasonHint: 'Well-being',
          action: { kind: 'learn', section: 'topics' },
        },
      );
      break;
    }
    case 'Maghrib': {
      rightNow.push(
        {
          id: 'now-maghrib-fard',
          band: 'now',
          title: 'Maghrib · 3 rak’at',
          subtitle: todaySalah.prayers.maghrib
            ? 'Logged in Prayer — evening Sunnah & family warmth ahead.'
            : 'Sunset obligation — pray promptly as the day closes (Sahih al-Bukhari 559).',
          legalLabel: 'Fard',
          classification: 'fard',
          timeHint: itemByKey.get('maghrib')?.formattedTime,
          arabicHint: 'المغرب',
          action: { kind: 'worship', tab: 'prayer', prayerMode: 'times' },
        },
        {
          id: 'now-maghrib-sunnah',
          band: 'now',
          title: '2 rak’at after Maghrib',
          subtitle: 'Emphasized Sunnah Rawatib immediately after Fard (Sahih al-Bukhari 1172).',
          legalLabel: "Sunnah Mu'akkadah",
          classification: 'sunnah_muakkadah',
          action: { kind: 'learn', section: 'guides' },
        },
      );
      if (!dislikedWindow.active) {
        rightNow.push({
          id: 'now-maghrib-awwabin',
          band: 'now',
          title: 'Awwabin · 2–6 rak’at',
          subtitle: 'Voluntary prayer of the penitent between Maghrib and Isha (Sunan al-Tirmidhi 435).',
          legalLabel: 'Nafl',
          classification: 'nafl',
          action: { kind: 'learn', section: 'guides' },
        });
      }
      rightNow.push(
        {
          id: 'now-maghrib-waqiah',
          band: 'now',
          title: 'Surah Al-Waqiah · 96 verses',
          subtitle: 'Evening reflection on provision, gratitude, and the Hereafter (Quran 56).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          arabicHint: 'سُورَةُ الْوَاقِعَةِ',
          action: { kind: 'surah', surahNumber: 56, ayahNumber: 1 },
        },
        {
          id: 'now-maghrib-dinner',
          band: 'now',
          title: 'Balanced Dinner & Gratitude',
          subtitle: 'Begin with Bismillah, share with family, eat moderately & end with Alhamdulillah (Muslim 2038).',
          legalLabel: 'Mubah',
          classification: 'mubah',
          reasonHint: 'Sunnah etiquette',
          action: { kind: 'learn', section: 'topics' },
        },
      );
      break;
    }
    default: {
      // Isha & Night (e.g., 10:00 PM)
      rightNow.push(
        {
          id: 'now-isha-fard',
          band: 'now',
          title: 'Isha · 4 rak’at',
          subtitle: todaySalah.prayers.isha
            ? 'Logged in Prayer — close your night peacefully with Witr & Surah Al-Mulk.'
            : 'Night obligation — praying Isha in congregation equals half the night in worship (Muslim 656).',
          legalLabel: 'Fard',
          classification: 'fard',
          timeHint: itemByKey.get('isha')?.formattedTime,
          arabicHint: 'العشاء',
          action: { kind: 'worship', tab: 'prayer', prayerMode: 'times' },
        },
        {
          id: 'now-isha-sunnah',
          band: 'now',
          title: '2 rak’at after Isha',
          subtitle: 'Emphasized Sunnah Rawatib before closing the night with Witr (Bukhari 1172).',
          legalLabel: "Sunnah Mu'akkadah",
          classification: 'sunnah_muakkadah',
          action: { kind: 'learn', section: 'guides' },
        },
        school.mode === 'hanafi'
          ? {
              id: 'now-witr-hanafi',
              band: 'now',
              title: 'Witr · 3 rak’at',
              subtitle: 'Wajib closing prayer of the night in the Hanafi school — pray before sleep if waking late.',
              legalLabel: 'Wajib',
              classification: 'wajib',
              action: { kind: 'learn', section: 'guides' },
            }
          : {
              id: 'now-witr-majority',
              band: 'now',
              title: 'Witr · 1–3+ odd rak’at',
              subtitle: "Emphasized Sunnah closing prayer — make your last prayer of the night odd (Bukhari 998).",
              legalLabel: "Sunnah Mu'akkadah",
              classification: 'sunnah_muakkadah',
              action: { kind: 'learn', section: 'guides' },
            },
        {
          id: 'now-surah-mulk',
          band: 'now',
          title: 'Surah Al-Mulk · 30 verses',
          subtitle: '30 verses before sleep — intercedes for its reciter nightly (Jami’ at-Tirmidhi 2891 · Hasan).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          arabicHint: 'سُورَةُ الْمُلْكِ',
          action: { kind: 'surah', surahNumber: 67, ayahNumber: 1 },
        },
        {
          id: 'now-night-tasbeeh',
          band: 'now',
          title: 'Tasbeeh Fatimah · 33 · 33 · 34',
          subtitle: '33× SubhanAllah, 33× Alhamdulillah, 34× Allahu Akbar before sleep — renewed strength (Bukhari 3113).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'tasbeeh' },
        },
        {
          id: 'now-night-winddown',
          band: 'now',
          title: 'Water, Wudu & Rest on Right Side',
          subtitle: 'Sip water seated, perform Wudu, recite 3 Quls & sleep early to wake refreshed for Fajr (Bukhari 247 & 568).',
          legalLabel: 'Mubah',
          classification: 'mubah',
          reasonHint: 'Night Sunnah',
          action: { kind: 'learn', section: 'topics' },
        },
      );
      if (!dislikedWindow.active) {
        rightNow.push({
          id: 'now-tahajjud',
          band: 'now',
          title: 'Tahajjud / Qiyam · 2+ rak’at',
          subtitle: `Best during the last third of night (${dailySchedule.lastThirdOfNight}) — time of answered dua (Bukhari 1145).`,
          legalLabel: 'Nafl',
          classification: 'nafl',
          timeHint: dailySchedule.lastThirdOfNight,
          action: { kind: 'learn', section: 'guides' },
        });
      }
      break;
    }
  }

  // Friday daytime Surah Al-Kahf & Salawat (active right now — not a future date!)
  if (
    isFriday &&
    (currentLabel === 'Fajr' ||
      currentLabel === 'Sunrise' ||
      currentLabel === 'Dhuhr' ||
      currentLabel === 'Asr')
  ) {
    rightNow.push(
      {
        id: 'now-friday-kahf',
        band: 'now',
        title: 'Surah Al-Kahf · 110 verses',
        subtitle: 'Read before Maghrib on Friday — light between the two Fridays (Al-Hakim 3392 · Sahih).',
        legalLabel: 'Mustahabb',
        classification: 'mustahabb',
        arabicHint: 'سُورَةُ الْكَهْفِ',
        action: { kind: 'surah', surahNumber: 18, ayahNumber: 1 },
      },
      {
        id: 'now-friday-salawat',
        band: 'now',
        title: 'Salawat / Durood · 100×',
        subtitle: 'Each blessing sent returns tenfold from Allah — abundant on Friday (Sahih Muslim 408 · Abi Dawud 1047).',
        legalLabel: 'Mustahabb',
        classification: 'mustahabb',
        arabicHint: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ',
        action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'tasbeeh' },
      },
    );
  }

  // Ramadan active fast reminder (only while actually in Ramadan right now)
  if (isRamadan) {
    rightNow.push({
      id: 'now-ramadan-focus',
      band: 'now',
      title: 'Ramadan Fast & Tarawih',
      subtitle: 'Check Suhoor/Iftar timing, log your fast & keep a steady Quran pace (Worship → Fasting).',
      legalLabel: 'Fard',
      classification: 'fard',
      action: { kind: 'worship', tab: 'fasting_zakat', fastingZakatMode: 'fasting' },
    });
  }

  // Daytime Tasbeeh Fatimah (Isha already shows bedtime 33·33·34 above)
  if (currentLabel !== 'Isha') {
    rightNow.push({
      id: 'now-tasbeeh-fatimah',
      band: 'now',
      title: 'Tasbeeh Fatimah · 33 · 33 · 34',
      subtitle: '33× SubhanAllah, 33× Alhamdulillah, 34× Allahu Akbar after Salah — fills the Scale (Sahih Muslim 223 & 597).',
      legalLabel: 'Mustahabb',
      classification: 'mustahabb',
      action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'tasbeeh' },
    });
  }

  /* --------------------------------------------------------------------------
     BAND 3 — COMING UP NEXT (Strictly next 12–24 hours; rolls into tomorrow morning!)
     Zero multi-day Hijri calendar dates (kept exclusively in Worship → Calendar).
     -------------------------------------------------------------------------- */
  const comingUp: CompanionStreamItem[] = [];

  // 1. All remaining prayer windows later today
  for (const item of dailySchedule.items) {
    if (item.time.getTime() > nowMs) {
      const classification: LegalClassification = item.isObligatory ? 'fard' : 'caution';
      comingUp.push({
        id: `upcoming-prayer-${item.key}`,
        band: 'upcoming',
        title: item.label,
        subtitle: getWindowSunnahSummary(item, school.mode, isFriday),
        legalLabel: item.isObligatory ? 'Fard' : 'Caution',
        classification,
        timeHint: item.formattedTime,
        arabicHint: item.arabicLabel,
        reasonHint: formatRelativeWait(item.time.getTime(), nowMs),
        action: { kind: 'worship', tab: 'prayer', prayerMode: 'times' },
      });
    }
  }

  // 2. Time-aware live flow items + tomorrow morning rollover when evening/night
  switch (currentLabel) {
    case 'Fajr': {
      comingUp.push(
        {
          id: 'next-duha',
          band: 'upcoming',
          title: 'Ishraq / Duha · 2–8 rak’at',
          subtitle: '15–20m after sunrise — 2 rak’at fulfills daily charity of every joint (Sahih Muslim 720).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          reasonHint: 'After sunrise',
          action: { kind: 'learn', section: 'guides' },
        },
        {
          id: 'next-midday-qaylulah',
          band: 'upcoming',
          title: 'Midday Meal & Qaylulah Rest',
          subtitle: 'Balanced lunch with Bismillah & a short afternoon rest to renew energy for Dhuhr & night worship.',
          legalLabel: 'Mubah',
          classification: 'mubah',
          reasonHint: 'Around midday',
          action: { kind: 'learn', section: 'topics' },
        },
        {
          id: 'next-charity-check',
          band: 'upcoming',
          title: 'Daily Khairat / Zakat Check',
          subtitle: 'Give even a small Sadaqah — charity extinguishes sin as water extinguishes fire (Tirmidhi 2616).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          reasonHint: 'Later today',
          action: { kind: 'worship', tab: 'fasting_zakat', fastingZakatMode: 'zakat' },
        },
      );
      break;
    }
    case 'Sunrise':
    case 'Dhuhr': {
      comingUp.push(
        {
          id: 'next-evening-adhkar',
          band: 'upcoming',
          title: 'Evening Adhkar · Ayat al-Kursi & 3 Quls',
          subtitle: 'Best after Asr — 1× Ayat al-Kursi & 3× each Qul for nightly protection (Abi Dawud 5082).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          reasonHint: 'After Asr',
          action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'adhkar' },
        },
        {
          id: 'next-salawat-100',
          band: 'upcoming',
          title: 'Durood / Salawat · 100×',
          subtitle: '100 times — Allah sends tenfold blessings for each single Salawat (Sahih Muslim 408).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          arabicHint: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ',
          reasonHint: 'Later today',
          action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'tasbeeh' },
        },
        {
          id: 'next-sadaqah-evening',
          band: 'upcoming',
          title: 'Sadaqah / Khairat & Zakat Check',
          subtitle: 'A kind deed, meal shared, or small charity never decreases wealth (Sahih Muslim 2588).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          reasonHint: 'Before evening',
          action: { kind: 'worship', tab: 'fasting_zakat', fastingZakatMode: 'zakat' },
        },
        {
          id: 'next-surah-mulk',
          band: 'upcoming',
          title: 'Surah Al-Mulk · 30 verses',
          subtitle: 'Tonight before sleep — intercedes nightly for its reciter (Jami’ at-Tirmidhi 2891).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          arabicHint: 'سُورَةُ الْمُلْكِ',
          reasonHint: 'Tonight',
          action: { kind: 'surah', surahNumber: 67, ayahNumber: 1 },
        },
      );
      break;
    }
    case 'Asr': {
      comingUp.push(
        {
          id: 'next-dinner-gratitude',
          band: 'upcoming',
          title: 'Evening Meal & Water',
          subtitle: 'Eat calmly after Maghrib with Bismillah and share gratitude with family (Sahih Muslim 2038).',
          legalLabel: 'Mubah',
          classification: 'mubah',
          reasonHint: 'After Maghrib',
          action: { kind: 'learn', section: 'topics' },
        },
        {
          id: 'next-surah-mulk-tonight',
          band: 'upcoming',
          title: 'Surah Al-Mulk · 30 verses',
          subtitle: 'Tonight before sleep — 30 verses that intercede nightly (Jami’ at-Tirmidhi 2891).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          arabicHint: 'سُورَةُ الْمُلْكِ',
          reasonHint: 'Tonight',
          action: { kind: 'surah', surahNumber: 67, ayahNumber: 1 },
        },
        {
          id: 'next-sleeping-sunnah',
          band: 'upcoming',
          title: 'Sleeping Sunnah & Hydration',
          subtitle: 'Make Wudu, sip water seated, recite 3 Quls & Tasbeeh Fatimah (33·33·34) (Bukhari 247 & 3113).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          timeHint: sleepTimeLabel,
          reasonHint: sleepTimeLabel ? `Wind down by ${sleepTimeLabel}` : 'Before sleep',
          action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'tasbeeh' },
        },
      );
      break;
    }
    case 'Maghrib': {
      comingUp.push(
        {
          id: 'next-surah-mulk-maghrib',
          band: 'upcoming',
          title: 'Surah Al-Mulk · 30 verses',
          subtitle: 'Tonight after Isha — intercedes nightly for its reciter (Jami’ at-Tirmidhi 2891).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          arabicHint: 'سُورَةُ الْمُلْكِ',
          reasonHint: 'Tonight',
          action: { kind: 'surah', surahNumber: 67, ayahNumber: 1 },
        },
        {
          id: 'next-sleep-prep',
          band: 'upcoming',
          title: 'Water, Wudu & Early Sleep',
          subtitle: `Rest ${sleepTimeLabel ? `by ${sleepTimeLabel}` : 'early after Isha'} with 3 Quls & Tasbeeh Fatimah (33·33·34) to wake fresh for Fajr (Bukhari 568).`,
          legalLabel: 'Mubah',
          classification: 'mubah',
          timeHint: sleepTimeLabel,
          reasonHint: sleepTimeLabel ? 'Your sleep goal' : 'After Isha',
          action: { kind: 'learn', section: 'topics' },
        },
        {
          id: 'next-tahajjud-tonight',
          band: 'upcoming',
          title: 'Tahajjud / Qiyam · 2+ rak’at',
          subtitle: `Last third of night (${dailySchedule.lastThirdOfNight}) — blessed time of answered dua (Bukhari 1145).`,
          legalLabel: 'Nafl',
          classification: 'nafl',
          timeHint: dailySchedule.lastThirdOfNight,
          reasonHint: 'Overnight',
          action: { kind: 'learn', section: 'guides' },
        },
        {
          id: 'next-tomorrow-fajr',
          band: 'upcoming',
          title: "Tomorrow's Fajr · 2 rak'at",
          subtitle: "2 Fard · 2 Sunnah Mu'akkadah before — start tomorrow under Allah's protection (Muslim 657).",
          legalLabel: 'Fard',
          classification: 'fard',
          timeHint: tomorrowFajrFormatted,
          arabicHint: 'الفجر',
          reasonHint: 'Tomorrow morning',
          action: { kind: 'worship', tab: 'prayer', prayerMode: 'times' },
        },
      );
      break;
    }
    default: {
      // Isha / Late Night (e.g., 10:00 PM) — smooth rollover through overnight into tomorrow morning!
      comingUp.push(
        {
          id: 'next-night-sleep-checklist',
          band: 'upcoming',
          title: 'Early Sleep & Hydration',
          subtitle: `Dim screens, sip water seated, set your ${wakeTimeLabel ? `${wakeTimeLabel} ` : ''}Fajr alarm & avoid idle late talk (Bukhari 568 & Muslim 2028).`,
          legalLabel: 'Mubah',
          classification: 'mubah',
          timeHint: sleepTimeLabel,
          reasonHint: sleepTimeLabel ? `Target ${sleepTimeLabel}` : 'Tonight',
          action: { kind: 'learn', section: 'topics' },
        },
        {
          id: 'next-night-tahajjud',
          band: 'upcoming',
          title: 'Tahajjud / Qiyam · 2+ rak’at',
          subtitle: `Last third of night (${dailySchedule.lastThirdOfNight}) — ask Allah earnestly while the night is quiet (Bukhari 1145).`,
          legalLabel: 'Nafl',
          classification: 'nafl',
          timeHint: dailySchedule.lastThirdOfNight,
          reasonHint: 'Last third',
          action: { kind: 'learn', section: 'guides' },
        },
        {
          id: 'next-tomorrow-fajr',
          band: 'upcoming',
          title: "Tomorrow's Fajr · 2 rak'at",
          subtitle: 'Primary dawn obligation — whoever prays Fajr is under Allah’s protection (Sahih Muslim 657).',
          legalLabel: 'Fard',
          classification: 'fard',
          timeHint: tomorrowFajrFormatted,
          arabicHint: 'الفجر',
          reasonHint: 'Tomorrow morning',
          action: { kind: 'worship', tab: 'prayer', prayerMode: 'times' },
        },
        {
          id: 'next-tomorrow-fajr-sunnah',
          band: 'upcoming',
          title: "Tomorrow's 2 rak'at before Fajr",
          subtitle: 'Emphasized Sunnah better than the world and what it contains (Sahih Muslim 725).',
          legalLabel: "Sunnah Mu'akkadah",
          classification: 'sunnah_muakkadah',
          timeHint: tomorrowFajrFormatted,
          reasonHint: 'Tomorrow morning',
          action: { kind: 'learn', section: 'guides' },
        },
        {
          id: 'next-tomorrow-morning-adhkar',
          band: 'upcoming',
          title: "Tomorrow's Morning Adhkar & 100× Tasbeeh",
          subtitle: '1× Ayat al-Kursi, 3× Quls & 100× SubhanAllahi wa bihamdihi — forgiveness & protection (Bukhari 6405).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          reasonHint: 'After Fajr',
          action: { kind: 'worship', tab: 'dhikr', dhikrMode: 'adhkar' },
        },
        {
          id: 'next-tomorrow-hydration-breakfast',
          band: 'upcoming',
          title: "Tomorrow's Water & Breakfast",
          subtitle: 'Begin tomorrow with Bismillah, water in 3 calm sips & a balanced breakfast (Muslim 2028 · Tirmidhi 2380).',
          legalLabel: 'Mubah',
          classification: 'mubah',
          timeHint: wakeTimeLabel,
          reasonHint: wakeTimeLabel ? `Wake target ${wakeTimeLabel}` : 'Tomorrow morning',
          action: { kind: 'learn', section: 'topics' },
        },
        {
          id: 'next-tomorrow-duha',
          band: 'upcoming',
          title: "Tomorrow's Ishraq / Duha · 2–8 rak'at",
          subtitle: '15–20m after sunrise — fulfills daily charity for every joint of your body (Sahih Muslim 720).',
          legalLabel: 'Mustahabb',
          classification: 'mustahabb',
          reasonHint: 'Tomorrow forenoon',
          action: { kind: 'learn', section: 'guides' },
        },
      );
      break;
    }
  }

  return {
    earlierMissed: earlierMissed.slice(0, maxEarlier),
    rightNow,
    comingUp: comingUp.slice(0, maxUpcoming),
    schoolMode: school.mode,
    schoolLabel: school.label,
  };
}
