import type { HifzCard } from '../types/app';

export type ReviewQuality = 1 | 3 | 4 | 5; // 1=Again, 3=Hard, 4=Good, 5=Easy

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_EASE_FACTOR = 1.3;
const MAX_EASE_FACTOR = 5.0;
const MAX_INTERVAL_DAYS = 36500;
const MAX_REPETITIONS = 10000;

export function createInitialHifzCard(params: {
  id: string;
  type: 'quran' | 'hadith';
  referenceKey: string;
  title: string;
  arabic: string;
  textTajweed?: string;
  translation: string;
  audioUrl?: string;
  surahNumber?: number;
  ayahNumber?: number;
}): HifzCard {
  const now = Date.now();
  return {
    ...params,
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    nextReviewAt: now,
    masteryPercent: 10,
    createdAt: now,
  };
}

export function reviewHifzCard(card: HifzCard, quality: ReviewQuality): HifzCard {
  const now = Date.now();
  let { easeFactor, intervalDays, repetitions } = card;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    repetitions = Math.min(MAX_REPETITIONS, repetitions + 1);
    if (repetitions === 1) {
      intervalDays = 1;
    } else if (repetitions === 2) {
      intervalDays = 6;
    } else {
      intervalDays = Math.min(MAX_INTERVAL_DAYS, Math.max(1, Math.round(intervalDays * easeFactor)));
    }
  }

  const rawEase = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  easeFactor = Math.min(MAX_EASE_FACTOR, Math.max(MIN_EASE_FACTOR, Number(rawEase.toFixed(2))));

  const masteryTarget =
    quality < 3
      ? Math.max(15, card.masteryPercent - 20)
      : Math.min(100, Math.round(20 + repetitions * 14 + Math.min(30, intervalDays)));

  const nextReviewAt = quality === 1 ? now + 10 * 60 * 1000 : now + intervalDays * DAY_MS;

  return {
    ...card,
    easeFactor,
    intervalDays,
    repetitions,
    nextReviewAt,
    lastReviewedAt: now,
    masteryPercent: masteryTarget,
  };
}

export function formatNextReviewLabel(nextReviewAt: number, nowMs: number = Date.now()): string {
  const diff = nextReviewAt - nowMs;
  if (diff <= 0) return 'Due now';
  const mins = Math.round(diff / 60000);
  if (mins < 60) return `In ${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `In ${hours}h`;
  const days = Math.round(hours / 24);
  return `In ${days}d`;
}
