import React, { useCallback } from 'react';
import {
  DEFAULT_QADA_COUNTS,
  getTodayDateKey,
  sanitizeFastingLog,
  sanitizeQadaCounts,
  toSafeFirestoreId,
} from '../services/syncRepository';
import { triggerNativeHaptic } from '../services/nativePlatform';
import type {
  DailyDhikrStat,
  DailySalahRecord,
  FastingCategory,
  FastingEntry,
  LocalAppState,
  QadaCounts,
  QadaKey,
  ReadingProgress,
  RecitationCorrection,
  RecitationMistakeEntry,
  RecitationPracticeTarget,
  SalahPrayerKey,
  UserPreferences,
} from '../types/app';
import type { ShowToastOptions } from './ToastContext';

interface UseAppWorshipAndProgressSliceOptions {
  stateRef: React.MutableRefObject<LocalAppState>;
  setState: React.Dispatch<React.SetStateAction<LocalAppState>>;
  scheduleProfileCloudSync: (prefs: UserPreferences, progress: ReadingProgress) => void;
  scheduleDhikrCloudSync: (stat: DailyDhikrStat) => void;
  showToast: (toast: string | ShowToastOptions) => void;
}

export function useAppWorshipAndProgressSlice({
  stateRef,
  setState,
  scheduleProfileCloudSync,
  scheduleDhikrCloudSync,
  showToast,
}: UseAppWorshipAndProgressSliceOptions) {
  const recordReadingActivity = useCallback(
    (surahNumber: number, ayahNumber: number, versesIncrement = 0) => {
      const prev = stateRef.current;
      const today = getTodayDateKey();
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yesterday = getTodayDateKey(yesterdayDate);
      const twoDaysAgoDate = new Date();
      twoDaysAgoDate.setDate(twoDaysAgoDate.getDate() - 2);
      const twoDaysAgo = getTodayDateKey(twoDaysAgoDate);

      const p = prev.progress;
      const merciful = prev.preferences.mercifulConsistencyEnabled !== false;
      const existingGrace = p.graceDates ?? [];
      let nextGraceDates = existingGrace;
      let currentStreak = p.currentStreak;
      let todayVersesRead = p.todayVersesRead;
      let todayPagesRead = p.todayPagesRead || 0;
      let todayMinutesRead = p.todayMinutesRead || 0;

      if (p.lastReadDate === today) {
        todayVersesRead += versesIncrement;
      } else if (p.lastReadDate === yesterday || existingGrace.includes(yesterday)) {
        currentStreak = Math.max(1, p.currentStreak + 1);
        todayVersesRead = versesIncrement;
        todayPagesRead = 0;
        todayMinutesRead = 0;
      } else if (merciful && p.lastReadDate === twoDaysAgo) {
        // Merciful 1-day rest grace protects consistency rather than punishing a missed day
        currentStreak = Math.max(1, p.currentStreak + 1);
        nextGraceDates = Array.from(new Set([...existingGrace, yesterday])).sort().slice(-14);
        todayVersesRead = versesIncrement;
        todayPagesRead = 0;
        todayMinutesRead = 0;
      } else {
        currentStreak = 1;
        todayVersesRead = versesIncrement;
        todayPagesRead = 0;
        todayMinutesRead = 0;
      }

      const longestStreak = Math.max(p.longestStreak, currentStreak);
      const recentReadDates = Array.from(new Set([...p.recentReadDates, today])).sort().slice(-14);
      const hasanatDelta = Math.max(0, Math.round(versesIncrement)) * 280;

      const nextProgress: ReadingProgress = {
        ...p,
        currentStreak,
        longestStreak,
        lastReadDate: today,
        todayVersesRead,
        todayPagesRead,
        todayMinutesRead,
        recentReadDates,
        graceDates: nextGraceDates,
        totalHasanatEstimate: (p.totalHasanatEstimate ?? 0) + hasanatDelta,
        lastSurahNumber: surahNumber,
        lastAyahNumber: ayahNumber,
      };

      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync, setState, stateRef],
  );

  const recordPagesRead = useCallback(
    (pagesIncrement = 1) => {
      if (pagesIncrement <= 0) return;
      const prev = stateRef.current;
      const today = getTodayDateKey();
      const p = prev.progress;
      const isSameDay = p.lastReadDate === today;
      const nextProgress: ReadingProgress = {
        ...p,
        lastReadDate: today,
        todayPagesRead: (isSameDay ? p.todayPagesRead || 0 : 0) + pagesIncrement,
        todayVersesRead: isSameDay ? p.todayVersesRead : 0,
        todayMinutesRead: isSameDay ? p.todayMinutesRead || 0 : 0,
        recentReadDates: Array.from(new Set([...p.recentReadDates, today])).sort().slice(-14),
      };
      const nextState: LocalAppState = { ...prev, progress: nextProgress, updatedAt: Date.now() };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync, setState, stateRef],
  );

  const recordReadingMinutes = useCallback(
    (minutesIncrement = 1) => {
      if (minutesIncrement <= 0) return;
      const prev = stateRef.current;
      const today = getTodayDateKey();
      const p = prev.progress;
      const isSameDay = p.lastReadDate === today;
      const nextProgress: ReadingProgress = {
        ...p,
        lastReadDate: today,
        todayMinutesRead: (isSameDay ? p.todayMinutesRead || 0 : 0) + minutesIncrement,
        todayVersesRead: isSameDay ? p.todayVersesRead : 0,
        todayPagesRead: isSameDay ? p.todayPagesRead || 0 : 0,
        recentReadDates: Array.from(new Set([...p.recentReadDates, today])).sort().slice(-14),
      };
      const nextState: LocalAppState = { ...prev, progress: nextProgress, updatedAt: Date.now() };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync, setState, stateRef],
  );

  const recordRecitationUsage = useCallback(() => {
    const prev = stateRef.current;
    const today = getTodayDateKey();
    const isSameDay = prev.progress.lastAiRecitationDate === today;
    const nextCount = (isSameDay ? prev.progress.aiRecitationCount || 0 : 0) + 1;
    const nextProgress: ReadingProgress = {
      ...prev.progress,
      aiRecitationCount: nextCount,
      lastAiRecitationDate: today,
    };
    const nextState: LocalAppState = {
      ...prev,
      progress: nextProgress,
      updatedAt: Date.now(),
    };
    stateRef.current = nextState;
    setState(nextState);
    scheduleProfileCloudSync(prev.preferences, nextProgress);
  }, [scheduleProfileCloudSync, setState, stateRef]);

  const recordScholarUsage = useCallback(() => {
    const prev = stateRef.current;
    const today = getTodayDateKey();
    const isSameDay = prev.progress.lastAiScholarDate === today;
    const nextCount = (isSameDay ? prev.progress.aiScholarCount || 0 : 0) + 1;
    const nextProgress: ReadingProgress = {
      ...prev.progress,
      aiScholarCount: nextCount,
      lastAiScholarDate: today,
    };
    const nextState: LocalAppState = {
      ...prev,
      progress: nextProgress,
      updatedAt: Date.now(),
    };
    stateRef.current = nextState;
    setState(nextState);
    scheduleProfileCloudSync(prev.preferences, nextProgress);
  }, [scheduleProfileCloudSync, setState, stateRef]);

  const recordRecitationVoiceUsage = useCallback(() => {
    const prev = stateRef.current;
    const today = getTodayDateKey();
    const isSameDay = prev.progress.lastAiRecitationVoiceDate === today;
    const nextCount = (isSameDay ? prev.progress.aiRecitationVoiceCount || 0 : 0) + 1;
    const nextProgress: ReadingProgress = {
      ...prev.progress,
      aiRecitationVoiceCount: nextCount,
      lastAiRecitationVoiceDate: today,
    };
    const nextState: LocalAppState = {
      ...prev,
      progress: nextProgress,
      updatedAt: Date.now(),
    };
    stateRef.current = nextState;
    setState(nextState);
    scheduleProfileCloudSync(prev.preferences, nextProgress);
  }, [scheduleProfileCloudSync, setState, stateRef]);

  const toggleJuzComplete = useCallback(
    (juzNumber: number) => {
      const prev = stateRef.current;
      const set = new Set(prev.progress.completedJuz);
      const added = !set.has(juzNumber);
      if (added) set.add(juzNumber);
      else set.delete(juzNumber);
      void triggerNativeHaptic(added && set.size === 30 ? 'success' : 'light');
      const nextProgress: ReadingProgress = {
        ...prev.progress,
        completedJuz: Array.from(set).sort((a, b) => a - b),
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync, setState, stateRef],
  );

  const toggleMasteredName = useCallback(
    (nameNumber: number) => {
      const prev = stateRef.current;
      const set = new Set(prev.progress.masteredNameIds);
      if (set.has(nameNumber)) set.delete(nameNumber);
      else set.add(nameNumber);
      const nextProgress: ReadingProgress = {
        ...prev.progress,
        masteredNameIds: Array.from(set).sort((a, b) => a - b),
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync, setState, stateRef],
  );

  const incrementDhikr = useCallback(
    (presetId: string, amount = 1) => {
      const todayKey = getTodayDateKey();
      const prev = stateRef.current;
      const existing: DailyDhikrStat = prev.dhikrByDate[todayKey] ?? {
        dateKey: todayKey,
        totalCount: 0,
        countsByPreset: {},
        completedAdhkarIds: [],
      };
      const nextStat: DailyDhikrStat = {
        ...existing,
        totalCount: existing.totalCount + amount,
        countsByPreset: {
          ...existing.countsByPreset,
          [presetId]: (existing.countsByPreset[presetId] ?? 0) + amount,
        },
      };
      const nextState: LocalAppState = {
        ...prev,
        dhikrByDate: { ...prev.dhikrByDate, [todayKey]: nextStat },
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleDhikrCloudSync(nextStat);
    },
    [scheduleDhikrCloudSync, setState, stateRef],
  );

  const resetPresetDhikr = useCallback(
    (presetId: string) => {
      const todayKey = getTodayDateKey();
      const prev = stateRef.current;
      const existing: DailyDhikrStat = prev.dhikrByDate[todayKey] ?? {
        dateKey: todayKey,
        totalCount: 0,
        countsByPreset: {},
        completedAdhkarIds: [],
      };
      const nextStat: DailyDhikrStat = {
        ...existing,
        countsByPreset: { ...existing.countsByPreset, [presetId]: 0 },
      };
      const nextState: LocalAppState = {
        ...prev,
        dhikrByDate: { ...prev.dhikrByDate, [todayKey]: nextStat },
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleDhikrCloudSync(nextStat);
    },
    [scheduleDhikrCloudSync, setState, stateRef],
  );

  const toggleAdhkarComplete = useCallback(
    (adhkarId: string) => {
      const todayKey = getTodayDateKey();
      const prev = stateRef.current;
      const existing: DailyDhikrStat = prev.dhikrByDate[todayKey] ?? {
        dateKey: todayKey,
        totalCount: 0,
        countsByPreset: {},
        completedAdhkarIds: [],
      };
      const set = new Set(existing.completedAdhkarIds);
      if (set.has(adhkarId)) set.delete(adhkarId);
      else set.add(adhkarId);
      const nextStat: DailyDhikrStat = {
        ...existing,
        completedAdhkarIds: Array.from(set),
      };
      const nextState: LocalAppState = {
        ...prev,
        dhikrByDate: { ...prev.dhikrByDate, [todayKey]: nextStat },
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleDhikrCloudSync(nextStat);
    },
    [scheduleDhikrCloudSync, setState, stateRef],
  );

  const toggleSalahPrayer = useCallback(
    (prayer: SalahPrayerKey, dateKey: string = getTodayDateKey()) => {
      const prev = stateRef.current;
      const logs = prev.progress.dailySalahLogs ?? {};
      const existing: DailySalahRecord = logs[dateKey] ?? {
        dateKey,
        prayers: { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false },
        sunnahCount: 0,
      };
      const nextDone = !existing.prayers[prayer];
      const nextPrayers = {
        ...existing.prayers,
        [prayer]: nextDone,
      };
      const allFiveDone =
        nextPrayers.fajr &&
        nextPrayers.dhuhr &&
        nextPrayers.asr &&
        nextPrayers.maghrib &&
        nextPrayers.isha;
      if (nextDone) {
        void triggerNativeHaptic(allFiveDone ? 'success' : 'medium');
      } else {
        void triggerNativeHaptic('light');
      }
      const updatedRecord: DailySalahRecord = {
        ...existing,
        prayers: nextPrayers,
      };
      const mergedEntries = Object.entries({ ...logs, [dateKey]: updatedRecord })
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-14);
      const nextProgress: ReadingProgress = {
        ...prev.progress,
        dailySalahLogs: Object.fromEntries(mergedEntries),
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync, setState, stateRef],
  );

  const adjustSunnahCount = useCallback(
    (delta: number, dateKey: string = getTodayDateKey()) => {
      const prev = stateRef.current;
      const logs = prev.progress.dailySalahLogs ?? {};
      const existing: DailySalahRecord = logs[dateKey] ?? {
        dateKey,
        prayers: { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false },
        sunnahCount: 0,
      };
      const updatedRecord: DailySalahRecord = {
        ...existing,
        sunnahCount: Math.max(0, Math.min(30, existing.sunnahCount + delta)),
      };
      const mergedEntries = Object.entries({ ...logs, [dateKey]: updatedRecord })
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-14);
      const nextProgress: ReadingProgress = {
        ...prev.progress,
        dailySalahLogs: Object.fromEntries(mergedEntries),
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync, setState, stateRef],
  );

  const toggleFastingDay = useCallback(
    (dateKey: string, category: FastingCategory, note?: string) => {
      if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateKey)) return;
      const prev = stateRef.current;
      const currentLog = prev.progress.fastingLog ?? {};
      const existing = currentLog[dateKey];
      const nextLog: Record<string, FastingEntry> = { ...currentLog };
      if (existing && existing.category === category && !note) {
        delete nextLog[dateKey];
      } else {
        const trimmedNote = note?.trim().slice(0, 120);
        nextLog[dateKey] = trimmedNote
          ? { dateKey, category, note: trimmedNote }
          : { dateKey, category };
      }
      const nextProgress: ReadingProgress = {
        ...prev.progress,
        fastingLog: sanitizeFastingLog(nextLog),
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync, setState, stateRef],
  );

  const adjustQadaCount = useCallback(
    (key: QadaKey, value: number, mode: 'delta' | 'set' = 'delta') => {
      const prev = stateRef.current;
      const currentCounts: QadaCounts = {
        ...DEFAULT_QADA_COUNTS,
        ...(prev.progress.qadaCounts ?? {}),
      };
      const rawNext = mode === 'set' ? value : currentCounts[key] + value;
      const nextCounts = sanitizeQadaCounts({
        ...currentCounts,
        [key]: Math.max(0, Math.min(50000, Math.round(rawNext))),
      });
      const nextProgress: ReadingProgress = {
        ...prev.progress,
        qadaCounts: nextCounts,
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync, setState, stateRef],
  );

  const toggleJumuahItem = useCallback(
    (itemId: string, weekKey: string) => {
      if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(weekKey)) return;
      const prev = stateRef.current;
      const existing = prev.progress.jumuahCheck;
      const activeIds = existing && existing.weekKey === weekKey ? existing.completedIds : [];
      const set = new Set(activeIds);
      if (set.has(itemId)) set.delete(itemId);
      else set.add(itemId);
      const nextProgress: ReadingProgress = {
        ...prev.progress,
        jumuahCheck: {
          weekKey,
          completedIds: Array.from(set).slice(0, 16),
        },
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync, setState, stateRef],
  );

  const logRecitationMistakes = useCallback(
    (target: RecitationPracticeTarget, corrections: RecitationCorrection[]) => {
      if (!corrections || corrections.length === 0) return;
      const prev = stateRef.current;
      const current = prev.progress.recitationMistakeLog ?? [];
      const now = Date.now();
      const incoming: RecitationMistakeEntry[] = corrections.slice(0, 6).map((c, idx) => ({
        id: `m_${toSafeFirestoreId(target.referenceKey)}_${now}_${idx}`.slice(0, 72),
        referenceKey: target.referenceKey.slice(0, 40),
        referenceLabel: target.referenceLabel.slice(0, 120),
        kind: target.kind,
        word: c.word.trim().slice(0, 120),
        category: (c.category || 'tajweed').slice(0, 32),
        tip: (c.tip || c.issue || '').slice(0, 260),
        createdAt: now,
      }));
      // Deduplicate by referenceKey + word, keeping newest
      const deduped = [...incoming];
      for (const old of current) {
        if (
          !deduped.some(
            (n) => n.referenceKey === old.referenceKey && n.word === old.word,
          )
        ) {
          deduped.push(old);
        }
      }
      const nextProgress: ReadingProgress = {
        ...prev.progress,
        recitationMistakeLog: deduped.slice(0, 30),
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync, setState, stateRef],
  );

  const removeRecitationMistake = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      const nextProgress: ReadingProgress = {
        ...prev.progress,
        recitationMistakeLog: (prev.progress.recitationMistakeLog ?? []).filter((m) => m.id !== id),
      };
      const nextState: LocalAppState = {
        ...prev,
        progress: nextProgress,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      scheduleProfileCloudSync(prev.preferences, nextProgress);
    },
    [scheduleProfileCloudSync, setState, stateRef],
  );

  const useGraceDayForToday = useCallback(() => {
    const prev = stateRef.current;
    const today = getTodayDateKey();
    const graceDates = Array.from(new Set([...(prev.progress.graceDates ?? []), today]))
      .sort()
      .slice(-14);
    const nextProgress: ReadingProgress = {
      ...prev.progress,
      graceDates,
    };
    const nextState: LocalAppState = {
      ...prev,
      progress: nextProgress,
      updatedAt: Date.now(),
    };
    stateRef.current = nextState;
    setState(nextState);
    scheduleProfileCloudSync(prev.preferences, nextProgress);
    showToast({
      title: 'Merciful rest day marked',
      description: 'Your reading consistency stays intact while you rest.',
      variant: 'success',
    });
  }, [scheduleProfileCloudSync, setState, showToast, stateRef]);

  return {
    recordReadingActivity,
    recordPagesRead,
    recordReadingMinutes,
    recordRecitationUsage,
    recordScholarUsage,
    recordRecitationVoiceUsage,
    toggleJuzComplete,
    toggleMasteredName,
    incrementDhikr,
    resetPresetDhikr,
    toggleAdhkarComplete,
    toggleSalahPrayer,
    adjustSunnahCount,
    toggleFastingDay,
    adjustQadaCount,
    toggleJumuahItem,
    logRecitationMistakes,
    removeRecitationMistake,
    useGraceDayForToday,
  };
}
