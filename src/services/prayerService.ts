import {
  CalculationMethod,
  Coordinates,
  Madhab,
  PrayerTimes,
  Qibla,
  SunnahTimes,
  type CalculationParameters,
} from 'adhan';
import { GLOBAL_CITIES } from '../data/islamicKnowledge';
import type { AsrMadhab, CityLocation, PrayerMethodKey, UserPreferences } from '../types/app';

export interface PrayerScheduleItem {
  key: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  label: string;
  arabicLabel: string;
  time: Date;
  formattedTime: string;
  isObligatory: boolean;
}

export interface PrayerDailySchedule {
  items: PrayerScheduleItem[];
  tomorrowFajr: Date;
  qiblaDegrees: number;
  hijriDate: string;
  gregorianDate: string;
  middleOfNight: string;
  lastThirdOfNight: string;
  timeZone?: string;
  timeZoneLabel: string;
}

export interface ComputedPrayerData {
  items: PrayerScheduleItem[];
  nextPrayer: {
    label: string;
    arabicLabel: string;
    time: Date;
    formattedTime: string;
    countdownText: string;
  };
  currentPrayerLabel: string;
  qiblaDegrees: number;
  hijriDate: string;
  gregorianDate: string;
  middleOfNight: string;
  lastThirdOfNight: string;
  timeZone?: string;
  timeZoneLabel: string;
}

export const PRAYER_METHODS: Array<{ key: PrayerMethodKey; label: string; region: string }> = [
  { key: 'MuslimWorldLeague', label: 'Muslim World League', region: 'Europe, Global' },
  { key: 'NorthAmerica', label: 'ISNA (North America)', region: 'USA, Canada' },
  { key: 'UmmAlQura', label: 'Umm al-Qura University', region: 'Makkah, Saudi Arabia' },
  { key: 'Egyptian', label: 'Egyptian General Authority', region: 'Africa, Middle East' },
  { key: 'Karachi', label: 'University of Islamic Sciences', region: 'Pakistan, India, Bangladesh' },
  { key: 'MoonsightingCommittee', label: 'Moonsighting Committee', region: 'Worldwide High-Latitude' },
  { key: 'Singapore', label: 'MUIS Singapore', region: 'SE Asia, Malaysia, Indonesia' },
  { key: 'Turkey', label: 'Diyanet İşleri', region: 'Turkey & Balkans' },
  { key: 'Tehran', label: 'Institute of Geophysics', region: 'Tehran' },
];

function createSafeFormatter(
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat | null {
  try {
    return new Intl.DateTimeFormat(locale, options);
  } catch {
    return null;
  }
}

const timeFormatterCache = new Map<string, Intl.DateTimeFormat | null>();
const gregorianFormatterCache = new Map<string, Intl.DateTimeFormat | null>();

const TIMEZONE_ALIASES: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Dacca': 'Asia/Dhaka',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Ujung_Pandang': 'Asia/Makassar',
  'Europe/Kiev': 'Europe/Kyiv',
};

const CITY_SEARCH_ALIASES: Record<string, string[]> = {
  makkah: ['mecca'],
  madinah: ['medina'],
  mumbai: ['bombay'],
  chennai: ['madras'],
  kolkata: ['calcutta'],
  bengaluru: ['bangalore'],
  kochi: ['cochin'],
  kozhikode: ['calicut'],
  'united kingdom': ['uk', 'britain', 'england', 'scotland'],
  usa: ['us', 'united states', 'america'],
  uae: ['emirates', 'united arab emirates'],
};

export function resolveSafeTimeZone(timeZone?: string): string | undefined {
  if (!timeZone || typeof timeZone !== 'string') return undefined;
  const trimmed = timeZone.trim();
  if (!trimmed) return undefined;
  const canonical = TIMEZONE_ALIASES[trimmed] ?? trimmed;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: canonical });
    return canonical;
  } catch {
    return undefined;
  }
}

export function getBrowserTimeZone(): string | undefined {
  try {
    return resolveSafeTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return undefined;
  }
}

export function resolveLocationTimeZone(
  location?: Pick<CityLocation, 'name' | 'country' | 'timeZone'> | null,
): string | undefined {
  if (!location) return undefined;
  const explicit = resolveSafeTimeZone(location.timeZone);
  if (explicit) return explicit;
  if (location.name === 'Current Location') return undefined;
  const match = GLOBAL_CITIES.find(
    (city) =>
      city.name.toLowerCase() === location.name.toLowerCase() &&
      (!location.country || city.country.toLowerCase() === location.country.toLowerCase()),
  );
  return resolveSafeTimeZone(match?.timeZone);
}

function getTimeFormatter(timeZone?: string): Intl.DateTimeFormat | null {
  const safeTz = resolveSafeTimeZone(timeZone);
  const key = safeTz ?? '__local__';
  if (!timeFormatterCache.has(key)) {
    timeFormatterCache.set(
      key,
      createSafeFormatter(undefined, {
        hour: 'numeric',
        minute: '2-digit',
        ...(safeTz ? { timeZone: safeTz } : {}),
      }),
    );
  }
  return timeFormatterCache.get(key) ?? null;
}

function getGregorianFormatter(timeZone?: string): Intl.DateTimeFormat | null {
  const safeTz = resolveSafeTimeZone(timeZone);
  const key = safeTz ?? '__local__';
  if (!gregorianFormatterCache.has(key)) {
    gregorianFormatterCache.set(
      key,
      createSafeFormatter(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        ...(safeTz ? { timeZone: safeTz } : {}),
      }),
    );
  }
  return gregorianFormatterCache.get(key) ?? null;
}

export function getCityDateParts(
  date: Date = new Date(),
  timeZone?: string,
): { year: number; month: number; day: number } {
  const validDate = isValidDate(date) ? date : new Date();
  const safeTz = resolveSafeTimeZone(timeZone);
  if (safeTz) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: safeTz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(validDate);
      const year = Number(parts.find((p) => p.type === 'year')?.value);
      const month = Number(parts.find((p) => p.type === 'month')?.value);
      const day = Number(parts.find((p) => p.type === 'day')?.value);
      if (Number.isInteger(year) && Number.isInteger(month) && Number.isInteger(day)) {
        return { year, month, day };
      }
    } catch {
      // Fallback to browser local date below
    }
  }
  return {
    year: validDate.getFullYear(),
    month: validDate.getMonth() + 1,
    day: validDate.getDate(),
  };
}

export function getCityDateKey(date: Date = new Date(), timeZone?: string): string {
  const { year, month, day } = getCityDateParts(date, timeZone);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function formatTimeZoneShort(timeZone?: string, date: Date = new Date()): string {
  const safeTz = resolveSafeTimeZone(timeZone);
  const validDate = isValidDate(date) ? date : new Date();
  try {
    const fmt = new Intl.DateTimeFormat(undefined, {
      ...(safeTz ? { timeZone: safeTz } : {}),
      timeZoneName: 'short',
    });
    const tzName = fmt.formatToParts(validDate).find((p) => p.type === 'timeZoneName')?.value;
    if (tzName) return tzName;
  } catch {
    // Ignore Intl errors
  }
  if (!safeTz) return 'Local';
  return safeTz.split('/').pop()?.replace(/_/g, ' ') || safeTz;
}

export function getUtcOffsetMinutes(timeZone?: string, date: Date = new Date()): number | null {
  const safeTz = resolveSafeTimeZone(timeZone);
  if (!safeTz) return null;
  const validDate = isValidDate(date) ? date : new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: safeTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(validDate);
    const y = Number(parts.find((p) => p.type === 'year')?.value);
    const m = Number(parts.find((p) => p.type === 'month')?.value);
    const d = Number(parts.find((p) => p.type === 'day')?.value);
    const rawH = Number(parts.find((p) => p.type === 'hour')?.value);
    const min = Number(parts.find((p) => p.type === 'minute')?.value);
    if (![y, m, d, rawH, min].every(Number.isFinite)) return null;
    const tzWallMs = Date.UTC(y, m - 1, d, rawH % 24, min);
    const utcMinuteMs = Math.floor(validDate.getTime() / 60000) * 60000;
    return Math.round((tzWallMs - utcMinuteMs) / 60000);
  } catch {
    return null;
  }
}

export function getSuggestedCitiesForBrowserTimeZone(
  cities: CityLocation[],
  date: Date = new Date(),
): { browserTimeZone?: string; browserTzLabel: string; cities: CityLocation[] } {
  const browserTz = getBrowserTimeZone();
  const browserTzLabel = formatTimeZoneShort(browserTz, date);
  if (!browserTz) {
    return { browserTimeZone: undefined, browserTzLabel, cities: [] };
  }

  const exactMatches = cities.filter((c) => resolveSafeTimeZone(c.timeZone) === browserTz);
  if (exactMatches.length > 0) {
    return { browserTimeZone: browserTz, browserTzLabel, cities: exactMatches };
  }

  const browserOffset = getUtcOffsetMinutes(browserTz, date);
  if (browserOffset === null) {
    return { browserTimeZone: browserTz, browserTzLabel, cities: [] };
  }

  const offsetMatches = cities.filter((c) => {
    const cityOffset = getUtcOffsetMinutes(c.timeZone, date);
    return cityOffset !== null && cityOffset === browserOffset;
  });

  return { browserTimeZone: browserTz, browserTzLabel, cities: offsetMatches };
}

export function matchesCitySearchQuery(
  city: CityLocation,
  rawQuery: string,
  date: Date = new Date(),
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const nameLower = city.name.toLowerCase();
  const countryLower = city.country.toLowerCase();
  const tzLower = (city.timeZone ?? '').toLowerCase();
  const tzShortLower = formatTimeZoneShort(city.timeZone, date).toLowerCase();

  if (
    nameLower.includes(q) ||
    countryLower.includes(q) ||
    tzLower.includes(q) ||
    tzShortLower.includes(q)
  ) {
    return true;
  }

  const nameAliases = CITY_SEARCH_ALIASES[nameLower] ?? [];
  const countryAliases = CITY_SEARCH_ALIASES[countryLower] ?? [];
  return [...nameAliases, ...countryAliases].some((alias) => alias.includes(q));
}

function getParams(
  method: PrayerMethodKey,
  madhab: AsrMadhab,
  offsets: UserPreferences['prayerOffsets'],
): CalculationParameters {
  let params: CalculationParameters;
  switch (method) {
    case 'NorthAmerica':
      params = CalculationMethod.NorthAmerica();
      break;
    case 'UmmAlQura':
      params = CalculationMethod.UmmAlQura();
      break;
    case 'Egyptian':
      params = CalculationMethod.Egyptian();
      break;
    case 'Karachi':
      params = CalculationMethod.Karachi();
      break;
    case 'MoonsightingCommittee':
      params = CalculationMethod.MoonsightingCommittee();
      break;
    case 'Singapore':
      params = CalculationMethod.Singapore();
      break;
    case 'Turkey':
      params = CalculationMethod.Turkey();
      break;
    case 'Tehran':
      params = CalculationMethod.Tehran();
      break;
    case 'MuslimWorldLeague':
    default:
      params = CalculationMethod.MuslimWorldLeague();
      break;
  }

  params.madhab = madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  params.adjustments.fajr = Number.isFinite(offsets.fajr) ? offsets.fajr : 0;
  params.adjustments.dhuhr = Number.isFinite(offsets.dhuhr) ? offsets.dhuhr : 0;
  params.adjustments.asr = Number.isFinite(offsets.asr) ? offsets.asr : 0;
  params.adjustments.maghrib = Number.isFinite(offsets.maghrib) ? offsets.maghrib : 0;
  params.adjustments.isha = Number.isFinite(offsets.isha) ? offsets.isha : 0;
  return params;
}

function isValidDate(date: Date): boolean {
  return date instanceof Date && !Number.isNaN(date.getTime());
}

export function formatTime(date: Date, timeZone?: string): string {
  if (!isValidDate(date)) return '--:--';
  const safeTz = resolveSafeTimeZone(timeZone);
  try {
    const formatter = getTimeFormatter(safeTz);
    if (formatter) return formatter.format(date);
    return date.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      ...(safeTz ? { timeZone: safeTz } : {}),
    });
  } catch {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
}

export function formatCountdown(target: Date, now: Date): string {
  if (!isValidDate(target) || !isValidDate(now)) return '--:--:--';
  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const totalSec = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function formatHijriDate(date: Date, timeZone?: string): string {
  if (!isValidDate(date)) return '';
  const safeTz = resolveSafeTimeZone(timeZone);
  try {
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      ...(safeTz ? { timeZone: safeTz } : {}),
    }).format(date);
  } catch {
    try {
      return new Intl.DateTimeFormat('en-u-ca-islamic', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        ...(safeTz ? { timeZone: safeTz } : {}),
      }).format(date);
    } catch {
      try {
        return date.toLocaleDateString();
      } catch {
        return '';
      }
    }
  }
}

/**
 * Computes daily astronomical prayer times, Qibla bearing, and Hijri/Gregorian labels
 * in the selected location's IANA timezone (falling back to device local time for GPS).
 * Memoize this by city dayKey + preferences; use resolvePrayerSnapshot() for 1-second countdown ticks.
 */
export function computeDailyPrayerSchedule(
  preferences: UserPreferences,
  dayDate: Date = new Date(),
): PrayerDailySchedule {
  const lat = Number.isFinite(preferences.location.latitude)
    ? Math.max(-89.9, Math.min(89.9, preferences.location.latitude))
    : 21.4225;
  const lng = Number.isFinite(preferences.location.longitude)
    ? Math.max(-180, Math.min(180, preferences.location.longitude))
    : 39.8262;

  const resolvedTz = resolveLocationTimeZone(preferences.location);
  const { year, month, day } = getCityDateParts(dayDate, resolvedTz);

  // adhan reads local Y/M/D from the passed Date object and returns exact UTC timestamps
  const targetDate = new Date(year, month - 1, day, 12, 0, 0);
  const tomorrowDate = new Date(year, month - 1, day + 1, 12, 0, 0);

  const coords = new Coordinates(lat, lng);
  const params = getParams(
    preferences.prayerMethod,
    preferences.asrMadhab,
    preferences.prayerOffsets,
  );

  const pt = new PrayerTimes(coords, targetDate, params);
  const sunnah = new SunnahTimes(pt);
  const qiblaDegrees = Qibla(coords);
  const tomorrowPt = new PrayerTimes(coords, tomorrowDate, params);

  const items: PrayerScheduleItem[] = [
    { key: 'fajr', label: 'Fajr', arabicLabel: 'الفجر', time: pt.fajr, formattedTime: formatTime(pt.fajr, resolvedTz), isObligatory: true },
    { key: 'sunrise', label: 'Sunrise', arabicLabel: 'الشروق', time: pt.sunrise, formattedTime: formatTime(pt.sunrise, resolvedTz), isObligatory: false },
    { key: 'dhuhr', label: 'Dhuhr', arabicLabel: 'الظهر', time: pt.dhuhr, formattedTime: formatTime(pt.dhuhr, resolvedTz), isObligatory: true },
    { key: 'asr', label: 'Asr', arabicLabel: 'العصر', time: pt.asr, formattedTime: formatTime(pt.asr, resolvedTz), isObligatory: true },
    { key: 'maghrib', label: 'Maghrib', arabicLabel: 'المغرب', time: pt.maghrib, formattedTime: formatTime(pt.maghrib, resolvedTz), isObligatory: true },
    { key: 'isha', label: 'Isha', arabicLabel: 'العشاء', time: pt.isha, formattedTime: formatTime(pt.isha, resolvedTz), isObligatory: true },
  ];

  const gregorianFmt = getGregorianFormatter(resolvedTz);

  return {
    items,
    tomorrowFajr: tomorrowPt.fajr,
    qiblaDegrees: Number.isFinite(qiblaDegrees) ? qiblaDegrees : 0,
    hijriDate: formatHijriDate(dayDate, resolvedTz),
    gregorianDate: isValidDate(dayDate)
      ? (gregorianFmt ? gregorianFmt.format(dayDate) : dayDate.toDateString())
      : '',
    middleOfNight: formatTime(sunnah.middleOfTheNight, resolvedTz),
    lastThirdOfNight: formatTime(sunnah.lastThirdOfTheNight, resolvedTz),
    timeZone: resolvedTz,
    timeZoneLabel: formatTimeZoneShort(resolvedTz, dayDate),
  };
}

/**
 * Fast, lightweight per-second projection from a precomputed daily schedule.
 */
export function resolvePrayerSnapshot(
  schedule: PrayerDailySchedule,
  now: Date = new Date(),
): ComputedPrayerData {
  const nowMs = now.getTime();
  const obligatory = schedule.items.filter((i) => i.isObligatory);
  const nextItem = obligatory.find((i) => isValidDate(i.time) && i.time.getTime() > nowMs);

  let nextTime: Date;
  let nextLabel: string;
  let nextArabic: string;

  if (nextItem) {
    nextTime = nextItem.time;
    nextLabel = nextItem.label;
    nextArabic = nextItem.arabicLabel;
  } else {
    nextTime = schedule.tomorrowFajr;
    nextLabel = 'Fajr';
    nextArabic = 'الفجر';
  }

  let currentPrayerLabel = 'Isha';
  for (const item of schedule.items) {
    if (isValidDate(item.time) && nowMs >= item.time.getTime()) {
      currentPrayerLabel = item.label;
    }
  }

  return {
    items: schedule.items,
    nextPrayer: {
      label: nextLabel,
      arabicLabel: nextArabic,
      time: nextTime,
      formattedTime: formatTime(nextTime, schedule.timeZone),
      countdownText: formatCountdown(nextTime, now),
    },
    currentPrayerLabel,
    qiblaDegrees: schedule.qiblaDegrees,
    hijriDate: schedule.hijriDate,
    gregorianDate: schedule.gregorianDate,
    middleOfNight: schedule.middleOfNight,
    lastThirdOfNight: schedule.lastThirdOfNight,
    timeZone: schedule.timeZone,
    timeZoneLabel: schedule.timeZoneLabel,
  };
}

export function computePrayerData(
  preferences: UserPreferences,
  now: Date = new Date(),
): ComputedPrayerData {
  return resolvePrayerSnapshot(computeDailyPrayerSchedule(preferences, now), now);
}

export function getCardinalDirection(degrees: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const normalized = ((degrees % 360) + 360) % 360;
  return dirs[Math.round(normalized / 45) % 8];
}

export interface AutoNightWindow {
  isNight: boolean;
  untilLabel: string;
}

/**
 * Determines whether local time in the configured city falls between Maghrib and Fajr.
 * Handles both pre-Fajr (after midnight) and post-Maghrib evening hours cleanly.
 */
export function isWithinMaghribToFajr(
  preferences: UserPreferences,
  now: Date = new Date(),
): AutoNightWindow {
  const schedule = computeDailyPrayerSchedule(preferences, now);
  const fajr = schedule.items.find((item) => item.key === 'fajr');
  const maghrib = schedule.items.find((item) => item.key === 'maghrib');
  const nowMs = now.getTime();

  if (!fajr || !maghrib || !isValidDate(fajr.time) || !isValidDate(maghrib.time)) {
    const h = now.getHours();
    return { isNight: h >= 19 || h < 5, untilLabel: h >= 19 || h < 5 ? 'Fajr' : 'Maghrib' };
  }

  if (nowMs < fajr.time.getTime()) {
    return { isNight: true, untilLabel: fajr.formattedTime };
  }

  if (nowMs >= maghrib.time.getTime()) {
    return { isNight: true, untilLabel: formatTime(schedule.tomorrowFajr, schedule.timeZone) };
  }

  return { isNight: false, untilLabel: maghrib.formattedTime };
}
