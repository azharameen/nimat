import { SURAHS } from '../data/surahs';
import type {
  DailyGoalUnit,
  ReadingLayout,
  ReadingProgress,
  UserPreferences,
} from '../types/app';

export const QURAN_LAYOUT_OPTIONS: ReadonlyArray<{ id: ReadingLayout; label: string }> = [
  { id: 'verseByVerse', label: 'Verse by Verse' },
  { id: 'wordByWord', label: 'Word-by-Word' },
  { id: 'mushaf', label: 'Mushaf' },
];

export const DAILY_GOAL_UNIT_OPTIONS: ReadonlyArray<{ id: DailyGoalUnit; label: string }> = [
  { id: 'verses', label: 'Verses' },
  { id: 'pages', label: 'Pages' },
  { id: 'minutes', label: 'Minutes' },
];

export function getDefaultDailyGoalTarget(unit: DailyGoalUnit): number {
  if (unit === 'pages') return 4;
  if (unit === 'minutes') return 15;
  return 10;
}

export function getDailyGoalPresets(unit: DailyGoalUnit): number[] {
  if (unit === 'pages') return [1, 2, 4, 10, 20];
  if (unit === 'minutes') return [5, 10, 15, 30, 45];
  return [5, 10, 20, 30, 50];
}

export interface DailyGoalSummary {
  unit: DailyGoalUnit;
  target: number;
  current: number;
  percent: number;
}

export function computeDailyGoalProgress(
  preferences: Pick<UserPreferences, 'dailyGoalUnit' | 'dailyGoalTarget'>,
  progress: Pick<ReadingProgress, 'todayVersesRead' | 'todayPagesRead' | 'todayMinutesRead'>,
): DailyGoalSummary {
  const unit: DailyGoalUnit = preferences.dailyGoalUnit ?? 'verses';
  const target = Math.max(1, preferences.dailyGoalTarget || getDefaultDailyGoalTarget(unit));
  const current =
    unit === 'pages'
      ? progress.todayPagesRead || 0
      : unit === 'minutes'
        ? progress.todayMinutesRead || 0
        : progress.todayVersesRead || 0;
  const percent = Math.min(100, Math.round((current / target) * 100));
  return { unit, target, current, percent };
}

export function parseQuranVerseKey(
  referenceKey: string,
): { surahNumber: number; ayahNumber: number } | null {
  const match = referenceKey.trim().match(/^(\d{1,3}):(\d{1,3})$/);
  if (!match) return null;
  const surahNumber = Number(match[1]);
  const ayahNumber = Number(match[2]);
  const surah = SURAHS.find((s) => s.number === surahNumber);
  if (!surah || ayahNumber < 1 || ayahNumber > surah.ayahCount) return null;
  return { surahNumber, ayahNumber };
}

export type CitationSegment =
  | { kind: 'text'; text: string }
  | { kind: 'verse'; text: string; surahNumber: number; ayahNumber: number; surahName: string };

/**
 * Splits prose into plain text and verified Quranic Surah:Ayah citation links
 * (e.g. "2:255", "18:10-12") while rejecting clock times (e.g. "5:30 AM", "12:00:00").
 */
export function splitVerseCitations(input: string): CitationSegment[] {
  const regex = /\b(\d{1,3}):(\d{1,3})(?:-\d{1,3})?\b(?!\s*(?:am|pm|a\.m\.|p\.m\.|:))/gi;
  const segments: CitationSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    const surahNumber = Number(match[1]);
    const ayahNumber = Number(match[2]);
    const surah = SURAHS.find((s) => s.number === surahNumber);
    if (!surah || ayahNumber < 1 || ayahNumber > surah.ayahCount) {
      continue;
    }

    if (match.index > lastIndex) {
      segments.push({ kind: 'text', text: input.slice(lastIndex, match.index) });
    }
    segments.push({
      kind: 'verse',
      text: match[0],
      surahNumber,
      ayahNumber,
      surahName: surah.englishName,
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < input.length) {
    segments.push({ kind: 'text', text: input.slice(lastIndex) });
  }
  return segments;
}
