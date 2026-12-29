import type { HijriDateInfo } from '../services/hijriCalendar';
import type { PrayerDailySchedule } from '../services/prayerService';

export interface RamadanSanctuaryInfo {
  isRamadan: boolean;
  ramadanDay: number;
  isLastTenNights: boolean;
  isOddNight: boolean;
  nextMilestoneLabel: 'Suhoor ends (Fajr)' | 'Iftar (Maghrib)';
  minutesRemaining: number;
  khatamTargetJuz: number;
  completedJuzCount: number;
  khatamStatusLabel: string;
}

export interface DislikedPrayerWindowInfo {
  active: boolean;
  windowId: 'post_fajr_sunrise' | 'zawal' | 'post_asr_sunset' | null;
  title: string;
  guidance: string;
}

/**
 * Computes Ramadan Suhoor/Iftar countdown, Last-10-Nights status, and merciful 30-Juz Khatam pace.
 */
export function getRamadanSanctuaryInfo(
  hijri: HijriDateInfo,
  schedule: PrayerDailySchedule,
  completedJuzCount: number,
  now: Date = new Date(),
): RamadanSanctuaryInfo | null {
  if (!hijri.isRamadan) return null;

  const fajr = schedule.items.find((p) => p.key === 'fajr');
  const maghrib = schedule.items.find((p) => p.key === 'maghrib');
  const nowMs = now.getTime();

  let nextMilestoneLabel: RamadanSanctuaryInfo['nextMilestoneLabel'] = 'Iftar (Maghrib)';
  let targetMs = maghrib ? maghrib.time.getTime() : nowMs;

  if (fajr && nowMs < fajr.time.getTime()) {
    nextMilestoneLabel = 'Suhoor ends (Fajr)';
    targetMs = fajr.time.getTime();
  } else if (maghrib && nowMs >= maghrib.time.getTime()) {
    nextMilestoneLabel = 'Suhoor ends (Fajr)';
    targetMs = schedule.tomorrowFajr.getTime();
  }

  const minutesRemaining = Math.max(0, Math.round((targetMs - nowMs) / 60_000));
  const ramadanDay = Math.max(1, Math.min(30, hijri.day));
  const completed = Math.max(0, Math.min(30, Math.round(completedJuzCount)));
  const isLastTenNights = ramadanDay >= 21;
  const isOddNight = isLastTenNights && ramadanDay % 2 === 1;

  const khatamStatusLabel =
    completed >= ramadanDay
      ? `${completed}/30 Juz complete — steady pace`
      : `${completed}/30 Juz complete · Day ${ramadanDay} pace`;

  return {
    isRamadan: true,
    ramadanDay,
    isLastTenNights,
    isOddNight,
    nextMilestoneLabel,
    minutesRemaining,
    khatamTargetJuz: ramadanDay,
    completedJuzCount: completed,
    khatamStatusLabel,
  };
}

/**
 * Identifies Makruh / prohibited windows for general voluntary (Nafl) prayers per Fiqh standards:
 * 1) Sunrise to ~15m after sunrise, 2) Solar zenith (Zawal, ~10m before Dhuhr), 3) Post-Asr until Maghrib.
 */
export function getDislikedPrayerWindow(
  schedule: PrayerDailySchedule,
  now: Date = new Date(),
): DislikedPrayerWindowInfo {
  const nowMs = now.getTime();
  const sunrise = schedule.items.find((p) => p.key === 'sunrise')?.time.getTime();
  const dhuhr = schedule.items.find((p) => p.key === 'dhuhr')?.time.getTime();
  const asr = schedule.items.find((p) => p.key === 'asr')?.time.getTime();
  const maghrib = schedule.items.find((p) => p.key === 'maghrib')?.time.getTime();

  if (sunrise && nowMs >= sunrise && nowMs < sunrise + 15 * 60_000) {
    return {
      active: true,
      windowId: 'post_fajr_sunrise',
      title: 'Sunrise Window (Shuruq)',
      guidance:
        'General voluntary (Nafl) prayers pause for ~15–20m after sunrise. Missed Fard or Funeral prayers remain valid.',
    };
  }

  if (dhuhr && nowMs >= dhuhr - 10 * 60_000 && nowMs < dhuhr) {
    return {
      active: true,
      windowId: 'zawal',
      title: 'Solar Zenith (Zawal)',
      guidance:
        'General voluntary (Nafl) prayers pause briefly (~10m) before Dhuhr until the sun passes zenith.',
    };
  }

  if (asr && maghrib && nowMs >= asr && nowMs < maghrib) {
    return {
      active: true,
      windowId: 'post_asr_sunset',
      title: 'Post-Asr Window',
      guidance:
        'Unrestricted voluntary (Nafl) prayers pause after Asr until Maghrib; Dhikr, Quran, and Duas are encouraged.',
    };
  }

  return {
    active: false,
    windowId: null,
    title: '',
    guidance: '',
  };
}

/**
 * Formats a concise Desktop system tray tooltip: `"Nimat · Asr in 24m (15:46)"`.
 */
export function formatDesktopTrayTooltip(
  nextPrayerLabel: string,
  formattedTime: string,
  nextPrayerTimeMs: number,
  nowMs: number = Date.now(),
): string {
  const diffMin = Math.max(0, Math.round((nextPrayerTimeMs - nowMs) / 60_000));
  const countdown =
    diffMin >= 60 ? `${Math.floor(diffMin / 60)}h ${diffMin % 60}m` : `${diffMin}m`;
  return `Nimat · ${nextPrayerLabel} in ${countdown} (${formattedTime})`;
}
