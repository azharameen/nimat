import { useMemo } from 'react';
import { SURAHS } from '../data/surahs';
import { computeDailyGoalProgress, type DailyGoalSummary } from '../services/readingHelpers';
import { getTodayDateKey } from '../services/syncRepository';
import type { DailySalahRecord, LocalAppState } from '../types/app';
import { SALAH_FARD_KEYS } from '../utils/companionSuggestions';

export interface SanctuaryDayIndicator {
  key: string;
  shortLabel: string;
  active: boolean;
  isToday: boolean;
}

export interface SanctuaryProgressSummary {
  dailyGoal: DailyGoalSummary;
  bestStreak: number;
  last7Days: SanctuaryDayIndicator[];
  activeDaysLast7: number;
  dueHifzCount: number;
  completedJuzCount: number;
  khatamPercent: number;
  savedTotalCount: number;
  completedSalahCount: number;
  lastSurahName: string;
  hasRestDayToday: boolean;
}

/**
 * Shared derived progress summary used across Home, Hub Overview, and library views.
 */
export function useSanctuaryProgress(
  state: LocalAppState,
  todaySalah: DailySalahRecord,
  now: Date,
): SanctuaryProgressSummary {
  const dayKey = getTodayDateKey(now);
  const minuteBucket = Math.floor(now.getTime() / 60_000);

  const dailyGoal = useMemo(
    () => computeDailyGoalProgress(state.preferences, state.progress),
    [state.preferences, state.progress],
  );

  const bestStreak = Math.max(
    state.progress.longestStreak || 0,
    state.progress.currentStreak || 0,
  );

  const last7Days = useMemo<SanctuaryDayIndicator[]>(() => {
    const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const recentSet = new Set(state.progress.recentReadDates ?? []);
    const items: SanctuaryDayIndicator[] = [];

    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(now);
      d.setDate(d.getDate() - offset);
      const key = getTodayDateKey(d);
      const isToday = offset === 0;
      const active =
        recentSet.has(key) ||
        (isToday && (state.progress.lastReadDate === dayKey || dailyGoal.current > 0));
      items.push({ key, shortLabel: dayLetters[d.getDay()], active, isToday });
    }
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayKey, dailyGoal.current, state.progress.lastReadDate, state.progress.recentReadDates]);

  const activeDaysLast7 = useMemo(
    () => last7Days.filter((day) => day.active).length,
    [last7Days],
  );

  const dueHifzCount = useMemo(
    () => state.hifzCards.filter((c) => c.nextReviewAt <= now.getTime()).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.hifzCards, minuteBucket],
  );

  const completedJuzCount = state.progress.completedJuz.length;
  const khatamPercent = Math.round((completedJuzCount / 30) * 100);
  const savedTotalCount = state.bookmarks.length + state.notes.length;
  const completedSalahCount = useMemo(
    () => SALAH_FARD_KEYS.filter((k) => todaySalah.prayers[k]).length,
    [todaySalah],
  );

  const lastSurahName = useMemo(
    () => (SURAHS.find((s) => s.number === state.progress.lastSurahNumber) ?? SURAHS[0]).englishName,
    [state.progress.lastSurahNumber],
  );

  const hasRestDayToday = (state.progress.graceDates ?? []).includes(dayKey);

  return {
    dailyGoal,
    bestStreak,
    last7Days,
    activeDaysLast7,
    dueHifzCount,
    completedJuzCount,
    khatamPercent,
    savedTotalCount,
    completedSalahCount,
    lastSurahName,
    hasRestDayToday,
  };
}
