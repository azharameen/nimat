import { getCityDateParts } from './prayerService';

export interface HijriMonthMeta {
  number: number;
  name: string;
  arabic: string;
}

export const HIJRI_MONTHS: ReadonlyArray<HijriMonthMeta> = [
  { number: 1, name: 'Muharram', arabic: 'مُحَرَّم' },
  { number: 2, name: 'Safar', arabic: 'صَفَر' },
  { number: 3, name: "Rabi' al-Awwal", arabic: 'رَبِيع الأَوَّل' },
  { number: 4, name: "Rabi' al-Thani", arabic: 'رَبِيع الثَّانِي' },
  { number: 5, name: 'Jumada al-Ula', arabic: 'جُمَادَى الأُولَى' },
  { number: 6, name: 'Jumada al-Akhirah', arabic: 'جُمَادَى الآخِرَة' },
  { number: 7, name: 'Rajab', arabic: 'رَجَب' },
  { number: 8, name: "Sha'ban", arabic: 'شَعْبَان' },
  { number: 9, name: 'Ramadan', arabic: 'رَمَضَان' },
  { number: 10, name: 'Shawwal', arabic: 'شَوَّال' },
  { number: 11, name: "Dhu al-Qi'dah", arabic: 'ذُو الْقَعْدَة' },
  { number: 12, name: 'Dhu al-Hijjah', arabic: 'ذُو الْحِجَّة' },
];

export interface HijriDateInfo {
  year: number;
  month: number;
  day: number;
  monthName: string;
  monthArabic: string;
  formatted: string;
  gregorianYear: number;
  gregorianMonth: number;
  gregorianDay: number;
  dateKey: string;
  weekdayIndex: number; // 0=Sun..6=Sat
  weekdayShort: string;
  isFriday: boolean;
  isMonThu: boolean;
  isWhiteDay: boolean; // 13, 14, 15 of Hijri month
  isRamadan: boolean;
  isAshura: boolean; // 9 or 10 Muharram
  isArafah: boolean; // 9 Dhu al-Hijjah
  eidName: string | null;
  specialEvents: string[];
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function clampHijriOffset(offset?: number): number {
  if (typeof offset !== 'number' || !Number.isFinite(offset)) return 0;
  return Math.max(-2, Math.min(2, Math.round(offset)));
}

export function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function jdnToGregorian(jdn: number): { year: number; month: number; day: number } {
  const f =
    jdn +
    1401 +
    Math.floor((Math.floor((4 * jdn + 274277) / 146097) * 3) / 4) -
    38;
  const e = 4 * f + 3;
  const g = Math.floor((e % 1461) / 4);
  const h = 5 * g + 2;
  const day = Math.floor((h % 153) / 5) + 1;
  const month = ((Math.floor(h / 153) + 2) % 12) + 1;
  const year = Math.floor(e / 1461) - 4716 + Math.floor((12 + 2 - month) / 12);
  return { year, month, day };
}

export function jdnToHijri(jdn: number): { year: number; month: number; day: number } {
  let l = jdn - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.floor((24 * l) / 709);
  const day = l - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { year, month, day };
}

export function hijriToJdn(year: number, month: number, day: number): number {
  return (
    Math.floor((11 * year + 3) / 30) +
    354 * year +
    30 * month -
    Math.floor((month - 1) / 2) +
    day +
    1948440 -
    385
  );
}

export function getHijriMonthLength(hYear: number, hMonth: number): number {
  const nextYear = hMonth === 12 ? hYear + 1 : hYear;
  const nextMonth = hMonth === 12 ? 1 : hMonth + 1;
  return hijriToJdn(nextYear, nextMonth, 1) - hijriToJdn(hYear, hMonth, 1);
}

function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function buildHijriInfoFromGregorian(
  gregorian: { year: number; month: number; day: number },
  offsetDays = 0,
): HijriDateInfo {
  const safeOffset = clampHijriOffset(offsetDays);
  const gJdn = gregorianToJdn(gregorian.year, gregorian.month, gregorian.day);
  const hijri = jdnToHijri(gJdn + safeOffset);
  const monthMeta = HIJRI_MONTHS[hijri.month - 1] ?? HIJRI_MONTHS[0];

  // JDN 0 was Monday, so (gJdn + 1) % 7 maps 0=Sun..6=Sat
  const weekdayIndex = ((gJdn + 1) % 7 + 7) % 7;
  const weekdayShort = WEEKDAY_SHORT[weekdayIndex];

  const isFriday = weekdayIndex === 5;
  const isProhibitedFasting =
    (hijri.month === 10 && hijri.day === 1) ||
    (hijri.month === 12 && hijri.day >= 10 && hijri.day <= 13);
  const isMonThu = (weekdayIndex === 1 || weekdayIndex === 4) && !isProhibitedFasting;
  const isWhiteDay =
    hijri.day >= 13 && hijri.day <= 15 && !(hijri.month === 12 && hijri.day === 13);
  const isRamadan = hijri.month === 9;
  const isAshura = hijri.month === 1 && (hijri.day === 9 || hijri.day === 10);
  const isArafah = hijri.month === 12 && hijri.day === 9;

  let eidName: string | null = null;
  if (hijri.month === 10 && hijri.day === 1) eidName = 'Eid al-Fitr';
  else if (hijri.month === 12 && hijri.day === 10) eidName = 'Eid al-Adha';

  const specialEvents: string[] = [];
  if (hijri.month === 1 && hijri.day === 1) specialEvents.push('Islamic New Year');
  if (hijri.month === 1 && hijri.day === 9) specialEvents.push("Tasu'a Sunnah Fast");
  if (hijri.month === 1 && hijri.day === 10) specialEvents.push("Day of 'Ashura");
  if (hijri.month === 3 && hijri.day === 12) specialEvents.push('Rabi al-Awwal 12');
  if (hijri.month === 7 && hijri.day === 27) specialEvents.push('Isra & Miraj Night');
  if (hijri.month === 8 && hijri.day === 15) specialEvents.push("Mid-Sha'ban");
  if (isRamadan && hijri.day === 1) specialEvents.push('1st of Ramadan');
  if (isRamadan && hijri.day >= 21 && hijri.day % 2 === 1) {
    specialEvents.push('Odd Night (Laylatul Qadr)');
  }
  if (eidName) specialEvents.push(eidName);
  if (hijri.month === 12 && hijri.day >= 11 && hijri.day <= 13) {
    specialEvents.push('Days of Tashreeq (Fasting Prohibited)');
  }
  if (hijri.month === 12 && hijri.day >= 1 && hijri.day <= 8) {
    specialEvents.push('Best 10 Days of Dhu al-Hijjah');
  }
  if (isArafah) specialEvents.push('Day of Arafah (Sunnah Fast)');
  if (isWhiteDay) specialEvents.push('Ayyam al-Bid (White Day Fast)');
  if (isMonThu) specialEvents.push('Mon/Thu Sunnah Fast');
  if (isFriday) specialEvents.push("Jumu'ah · Al-Kahf");

  return {
    year: hijri.year,
    month: hijri.month,
    day: hijri.day,
    monthName: monthMeta.name,
    monthArabic: monthMeta.arabic,
    formatted: `${hijri.day} ${monthMeta.name} ${hijri.year} AH`,
    gregorianYear: gregorian.year,
    gregorianMonth: gregorian.month,
    gregorianDay: gregorian.day,
    dateKey: formatDateKey(gregorian.year, gregorian.month, gregorian.day),
    weekdayIndex,
    weekdayShort,
    isFriday,
    isMonThu,
    isWhiteDay,
    isRamadan,
    isAshura,
    isArafah,
    eidName,
    specialEvents,
  };
}

export function getHijriDate(
  date: Date = new Date(),
  timeZone?: string,
  offsetDays = 0,
): HijriDateInfo {
  const gParts = getCityDateParts(date, timeZone);
  return buildHijriInfoFromGregorian(gParts, offsetDays);
}

export function getHijriMonthCalendar(
  hYear: number,
  hMonth: number,
  offsetDays = 0,
): {
  year: number;
  month: number;
  monthMeta: HijriMonthMeta;
  days: HijriDateInfo[];
  leadingBlanks: number;
} {
  const safeOffset = clampHijriOffset(offsetDays);
  const length = getHijriMonthLength(hYear, hMonth);
  const firstHijriJdn = hijriToJdn(hYear, hMonth, 1);
  const days: HijriDateInfo[] = [];

  for (let d = 1; d <= length; d++) {
    const targetGregorianJdn = firstHijriJdn + (d - 1) - safeOffset;
    const gParts = jdnToGregorian(targetGregorianJdn);
    days.push(buildHijriInfoFromGregorian(gParts, safeOffset));
  }

  const leadingBlanks = days[0]?.weekdayIndex ?? 0;
  return {
    year: hYear,
    month: hMonth,
    monthMeta: HIJRI_MONTHS[hMonth - 1] ?? HIJRI_MONTHS[0],
    days,
    leadingBlanks,
  };
}

/**
 * Computes a deterministic weekly key anchored to Friday (or the upcoming Friday
 * of the current Sat–Fri Islamic cycle) in the user's selected city timezone.
 */
export function getIslamicWeekKey(date: Date = new Date(), timeZone?: string): string {
  const gParts = getCityDateParts(date, timeZone);
  const gJdn = gregorianToJdn(gParts.year, gParts.month, gParts.day);
  const weekdayIndex = ((gJdn + 1) % 7 + 7) % 7; // 0=Sun..5=Fri..6=Sat
  // Map Sat(6)->+6, Sun(0)->+5, Mon(1)->+4, Tue(2)->+3, Wed(3)->+2, Thu(4)->+1, Fri(5)->0
  const daysUntilFriday = (5 - weekdayIndex + 7) % 7;
  const fridayG = jdnToGregorian(gJdn + daysUntilFriday);
  return formatDateKey(fridayG.year, fridayG.month, fridayG.day);
}
