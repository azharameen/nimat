import type { LocalAppState, SalahPrayerKey } from '../types/app';
import { getCityDateKey, resolveLocationTimeZone } from './prayerService';

const SALAH_KEYS: ReadonlyArray<SalahPrayerKey> = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export interface DailyInsightPoint {
  dateKey: string;
  label: string;
  prayersLogged: number; // 0..5
  sunnahCount: number;
  dhikrCount: number;
  fasted: boolean;
}

export interface IbadahInsightsSummary {
  windowDays: 7 | 30;
  prayersCompleted: number;
  prayersPossible: number;
  salahCompletionPercent: number;
  totalSunnahPrayers: number;
  fastingDaysCount: number;
  totalDhikrCount: number;
  todayVersesRead: number;
  totalHasanatEstimate: number;
  hifzCardCount: number;
  hifzRetentionPercent: number;
  hifzDueCount: number;
  currentStreak: number;
  longestStreak: number;
  dailyPoints: DailyInsightPoint[];
}

function getPastDateKeys(days: number, now: Date, timeZone?: string): Array<{ dateKey: string; label: string }> {
  const result: Array<{ dateKey: string; label: string }> = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000);
    const dateKey = getCityDateKey(d, timeZone);
    let label = dateKey.slice(5);
    try {
      label = new Intl.DateTimeFormat(undefined, {
        weekday: days <= 7 ? 'short' : undefined,
        month: days > 7 ? 'short' : undefined,
        day: days > 7 ? 'numeric' : undefined,
        ...(timeZone ? { timeZone } : {}),
      }).format(d);
    } catch {
      // keep YYYY-MM-DD tail fallback
    }
    result.push({ dateKey, label });
  }
  return result;
}

export function computeIbadahInsights(
  state: LocalAppState,
  windowDays: 7 | 30,
  now: Date = new Date(),
): IbadahInsightsSummary {
  const timeZone = resolveLocationTimeZone(state.preferences.location);
  const dates = getPastDateKeys(windowDays, now, timeZone);

  const salahLogs = state.progress.dailySalahLogs ?? {};
  const fastingLogs = state.progress.fastingLog ?? {};

  let prayersCompleted = 0;
  let totalSunnahPrayers = 0;
  let fastingDaysCount = 0;
  let totalDhikrCount = 0;

  const dailyPoints: DailyInsightPoint[] = dates.map(({ dateKey, label }) => {
    const sLog = salahLogs[dateKey];
    const prayersLogged = sLog
      ? SALAH_KEYS.reduce((acc, k) => acc + (sLog.prayers?.[k] ? 1 : 0), 0)
      : 0;
    const sunnahCount = sLog?.sunnahCount ?? 0;
    const dhikrCount = state.dhikrByDate[dateKey]?.totalCount ?? 0;
    const fasted = Boolean(fastingLogs[dateKey]);

    prayersCompleted += prayersLogged;
    totalSunnahPrayers += sunnahCount;
    totalDhikrCount += dhikrCount;
    if (fasted) fastingDaysCount += 1;

    return {
      dateKey,
      label,
      prayersLogged,
      sunnahCount,
      dhikrCount,
      fasted,
    };
  });

  const prayersPossible = windowDays * 5;
  const salahCompletionPercent =
    prayersPossible > 0 ? Math.round((prayersCompleted / prayersPossible) * 100) : 0;

  const hifzCards = state.hifzCards;
  const nowMs = now.getTime();
  const hifzCardCount = hifzCards.length;
  const hifzDueCount = hifzCards.filter((c) => c.nextReviewAt <= nowMs).length;
  const hifzRetentionPercent =
    hifzCardCount > 0
      ? Math.round(hifzCards.reduce((sum, c) => sum + c.masteryPercent, 0) / hifzCardCount)
      : 0;

  return {
    windowDays,
    prayersCompleted,
    prayersPossible,
    salahCompletionPercent,
    totalSunnahPrayers,
    fastingDaysCount,
    totalDhikrCount,
    todayVersesRead: state.progress.todayVersesRead,
    totalHasanatEstimate: state.progress.totalHasanatEstimate ?? 0,
    hifzCardCount,
    hifzRetentionPercent,
    hifzDueCount,
    currentStreak: state.progress.currentStreak,
    longestStreak: state.progress.longestStreak,
    dailyPoints,
  };
}
