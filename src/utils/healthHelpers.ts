import masnoonDuasRaw from '../data/content/masnoonDuas.json';
import type {
  HealthAlertPrefs,
  HealthDailyRecord,
  HealthDuaSuggestion,
  HealthGoals,
} from '../types/health';
import { parseTimeOfDayMinutes } from './syncStateSanitizers';

interface BundledDua {
  id: string;
  title: string;
  arabic: string;
  transliteration: string;
  translation: string;
  source: string;
  grade: string;
  repeatCount?: number;
}

const BUNDLED_DUAS: ReadonlyArray<BundledDua> = Array.isArray(masnoonDuasRaw)
  ? (masnoonDuasRaw as BundledDua[])
  : [];

function findDua(id: string): BundledDua {
  const match = BUNDLED_DUAS.find((d) => d.id === id);
  if (match) return match;
  return (
    BUNDLED_DUAS.find((d) => d.id === 'dua_m_5') ?? {
      id: 'dua_m_5',
      title: 'Health in Body, Hearing & Sight',
      arabic: 'اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي',
      transliteration: 'Allahumma afini fi badani, Allahumma afini fi sam-i, Allahumma afini fi basari.',
      translation: 'O Allah, grant me health in my body, in my hearing, and in my sight.',
      source: 'Sunan Abi Dawud 5090',
      grade: 'Hasan',
      repeatCount: 3,
    }
  );
}

export interface FastingHydrationStatus {
  isFastingActiveNow: boolean;
  hydrationAlertsPaused: boolean;
  reason: 'active_fast' | 'sleep_window' | 'disabled' | 'allowed';
  message: string;
  resumeAtMs: number | null;
}

function getMinutesInTimeZone(date: Date, timeZone?: string): number {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: timeZone || undefined,
    });
    const parts = formatter.formatToParts(date);
    const hourRaw = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
    const hour = hourRaw === 24 ? 0 : hourRaw;
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    return hour * 60 + minute;
  } catch {
    return date.getHours() * 60 + date.getMinutes();
  }
}

export function isMinuteWithinWakeWindow(
  currentMinute: number,
  wakeTime: string,
  sleepTime: string,
): boolean {
  const wake = parseTimeOfDayMinutes(wakeTime, 6 * 60 + 30);
  const sleep = parseTimeOfDayMinutes(sleepTime, 22 * 60 + 30);
  if (wake === sleep) return true;
  if (wake < sleep) {
    return currentMinute >= wake && currentMinute < sleep;
  }
  // Overnight awake window (e.g. wake 14:00, sleep 02:00)
  return currentMinute >= wake || currentMinute < sleep;
}

/**
 * Evaluates whether hydration nudges are permitted right now:
 * - Never nudges while hydration alerts are disabled.
 * - Strictly pauses water nudges between Fajr and Maghrib when fasting
 *   (Ramadan or user-logged fast for today) and pauseHydrationDuringFast is enabled.
 * - Respects the user's configured wake–sleep rhythm outside fasting.
 */
export function evaluateFastingHydrationWindow(params: {
  nowMs: number;
  alerts: HealthAlertPrefs;
  isRamadan: boolean;
  isTodayFastLogged: boolean;
  fajrMs: number | null;
  maghribMs: number | null;
  wakeTime: string;
  sleepTime: string;
  timeZone?: string;
}): FastingHydrationStatus {
  const {
    nowMs,
    alerts,
    isRamadan,
    isTodayFastLogged,
    fajrMs,
    maghribMs,
    wakeTime,
    sleepTime,
    timeZone,
  } = params;

  const isFastingDay = isRamadan || isTodayFastLogged;
  const inFastDaylight =
    isFastingDay &&
    fajrMs !== null &&
    maghribMs !== null &&
    nowMs >= fajrMs &&
    nowMs < maghribMs;

  if (!alerts.hydrationAlertsEnabled) {
    return {
      isFastingActiveNow: inFastDaylight,
      hydrationAlertsPaused: true,
      reason: 'disabled',
      message: 'Hydration alerts are paused in your settings.',
      resumeAtMs: null,
    };
  }

  if (alerts.pauseHydrationDuringFast && inFastDaylight) {
    return {
      isFastingActiveNow: true,
      hydrationAlertsPaused: true,
      reason: 'active_fast',
      message: 'Hydration alerts are paused until Maghrib (Iftar) while you are fasting.',
      resumeAtMs: maghribMs,
    };
  }

  const currentMinute = getMinutesInTimeZone(new Date(nowMs), timeZone);
  const awake = isMinuteWithinWakeWindow(currentMinute, wakeTime, sleepTime);
  if (!awake) {
    return {
      isFastingActiveNow: false,
      hydrationAlertsPaused: true,
      reason: 'sleep_window',
      message: 'Hydration nudges rest quietly during your sleep window.',
      resumeAtMs: null,
    };
  }

  return {
    isFastingActiveNow: inFastDaylight,
    hydrationAlertsPaused: false,
    reason: 'allowed',
    message: isFastingDay
      ? 'Night eating window active — hydrate steadily before Fajr.'
      : 'Sip water seated in three calm sips following the Sunnah.',
    resumeAtMs: null,
  };
}

export function computeSittingStreakMinutes(
  anchorAtMs: number,
  nowMs: number,
  isTracking: boolean,
): number {
  if (!isTracking || anchorAtMs <= 0 || nowMs <= anchorAtMs) return 0;
  return Math.max(0, Math.min(720, Math.floor((nowMs - anchorAtMs) / 60_000)));
}

export function selectHealthDuaSuggestions(params: {
  record: HealthDailyRecord;
  goals: HealthGoals;
  sittingStreakMinutes: number;
  isFastingActiveNow: boolean;
}): HealthDuaSuggestion[] {
  const { record, goals, sittingStreakMinutes, isFastingActiveNow } = params;
  const suggestions: HealthDuaSuggestion[] = [];

  const push = (
    id: string,
    reasonLabel: string,
    duaId: string,
    tasbeeh: HealthDuaSuggestion['tasbeeh'],
  ) => {
    const dua = findDua(duaId);
    suggestions.push({
      id,
      reasonLabel,
      duaId: dua.id,
      title: dua.title,
      arabic: dua.arabic,
      transliteration: dua.transliteration,
      translation: dua.translation,
      source: dua.source,
      grade: dua.grade,
      repeatCount: dua.repeatCount ?? 1,
      tasbeeh,
    });
  };

  // 1. Active fast priority
  if (isFastingActiveNow) {
    push('health-fasting', 'While fasting today', 'dua_di_4', {
      arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
      label: 'SubhanAllahi wa bihamdihi',
      targetCount: 33,
      source: 'Sahih al-Bukhari 6405',
    });
  }

  // 2. Sitting too long
  if (sittingStreakMinutes >= goals.sittingBreakMinutes) {
    push('health-sitting', 'Time for a stand & stretch break', 'dua_mw_3', {
      arabic: 'الْحَمْدُ لِلَّهِ',
      label: 'Alhamdulillah (gratitude for mobility)',
      targetCount: 33,
      source: 'Sahih Muslim 597',
    });
  }

  // 3. Low sleep / fatigue
  if (record.sleepMinutes > 0 && record.sleepMinutes < goals.dailySleepHours * 60 - 45) {
    push('health-sleep', 'Low sleep — ask for strength & rest', 'dua_e_4', {
      arabic: 'سُبْحَانَ اللَّهِ 33 · الْحَمْدُ لِلَّهِ 33 · اللَّهُ أَكْبَرُ 34',
      label: 'Tasbeeh Fatimah (Prophetic energy dhikr)',
      targetCount: 34,
      source: 'Sahih al-Bukhari 6318',
    });
  }

  // 4. Low hydration outside active fast
  if (!isFastingActiveNow && record.hydrationMl < goals.dailyWaterMl * 0.5) {
    push('health-hydration', 'Gentle hydration reminder (Sunnah of drinking)', 'dua_ht_3', {
      arabic: 'بِسْمِ اللَّهِ',
      label: 'Begin every cup with Bismillah (3 seated sips)',
      targetCount: 3,
      source: 'Sahih Muslim 2024',
    });
  }

  // 5. Elevated resting heart rate -> calm remembrance
  if (record.heartRateBpm !== null && record.heartRateBpm >= 95) {
    push('health-calm', 'Slow your breathing & settle the heart', 'dua_di_2', {
      arabic: 'لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ',
      label: 'Tasbeeh of Yunus (AS)',
      targetCount: 11,
      source: 'At-Tirmidhi 3505',
    });
  }

  // Always include foundational daily wellness Dua (Afiyah) & grateful reflection
  if (!suggestions.some((s) => s.duaId === 'dua_m_5')) {
    push('health-afiyah', 'Daily stewardship & bodily well-being (Afiyah)', 'dua_m_5', {
      arabic: 'اللَّهُمَّ عَافِنِي فِي بَدَنِي',
      label: 'Ask for bodily Afiyah',
      targetCount: 3,
      source: 'Sunan Abi Dawud 5090',
    });
  }

  if (suggestions.length < 2) {
    push('health-gratitude', 'Gratitude for movement & strength', 'dua_s_2', {
      arabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
      label: 'Alhamdulillahi Rabbil Alamin',
      targetCount: 33,
      source: 'Sahih Muslim 223',
    });
  }

  return suggestions.slice(0, 3);
}

export function formatSleepDuration(minutes: number): string {
  if (minutes <= 0) return 'Not logged';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

export function formatSittingDuration(minutes: number): string {
  if (minutes <= 0) return '0m';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}
