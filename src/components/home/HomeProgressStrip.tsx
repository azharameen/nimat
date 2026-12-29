import React from 'react';
import { BookOpen, Brain, Compass, Flame } from '@phosphor-icons/react';
import type { DailyGoalUnit } from '../../types/app';
import type { SanctuaryProgressSummary } from '../../hooks/useSanctuaryProgress';
import { MetaLine, ProgressTrack, SurfaceCard } from '../ui';

export interface HomeProgressStripProps {
  progress: SanctuaryProgressSummary;
  dailyGoalUnit?: DailyGoalUnit;
  dailyGoalTarget?: number;
  currentStreak: number;
  totalHasanatEstimate: number;
  bookmarksCount: number;
  hifzCardsCount: number;
  todayTasbeehCount: number;
  completedAdhkarCount: number;
  onUpdateGoal?: (unit: 'minutes' | 'verses', target: number) => void;
  onUseGraceDay?: () => void;
  onContinueReading: () => void;
  onOpenKhatam: () => void;
  onOpenHifz: () => void;
  onOpenTasbeeh: () => void;
}

/**
 * Full-width adaptive 4-column progress card strip built strictly from Nimat
 * design-system primitives (`SurfaceCard`, `FilterChip`, `MetaLine`, `ProgressTrack`).
 *
 * - Mobile (`< 640px`): single-column stack with horizontal hairline dividers
 * - Tablet (`640px–1023px`): balanced 2×2 grid with crosshair hairline dividers
 * - Desktop (`>= 1024px`): crisp 4-column single-elevation strip
 */
export const HomeProgressStrip: React.FC<HomeProgressStripProps> = React.memo(
  ({
    progress,
    dailyGoalUnit,
    dailyGoalTarget,
    currentStreak,
    totalHasanatEstimate,
    bookmarksCount,
    hifzCardsCount,
    todayTasbeehCount,
    completedAdhkarCount,
    onUpdateGoal,
    onUseGraceDay,
    onContinueReading,
    onOpenKhatam,
    onOpenHifz,
    onOpenTasbeeh,
  }) => {
    const streakLabel = `${currentStreak} ${currentStreak === 1 ? 'Day' : 'Days'}`;
    const goalLine =
      progress.dailyGoal.percent >= 100
        ? 'Daily goal met'
        : `${progress.dailyGoal.current}/${progress.dailyGoal.target} ${progress.dailyGoal.unit} today`;

    return (
      <SurfaceCard
        as="section"
        aria-label="Daily Worship & Reading Progress"
        padding="none"
        className="overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
      >
        {/* 1. READING STREAK */}
        <div className="min-w-0 p-4 sm:p-5 flex flex-col justify-between gap-3 border-b border-hairline sm:border-r lg:border-b-0">
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={onContinueReading}
              className="w-full text-left rounded-[var(--ds-radius-inset)] -m-1 p-1 transition-colors hover:bg-subtle/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="type-meta font-medium truncate">Reading Streak</span>
                <Flame className="w-4 h-4 text-gold shrink-0" weight="duotone" aria-hidden="true" />
              </div>
              <p className="mt-1 font-display text-2xl sm:text-[1.75rem] font-semibold text-ink tabular-nums leading-tight">
                {streakLabel}
              </p>
              <MetaLine
                size="micro"
                className="mt-1"
                items={[
                  `Best ${progress.bestStreak}d`,
                  `${Math.max(0, Math.round(totalHasanatEstimate)).toLocaleString()} Hasanat est.`,
                ]}
              />
              <p className="mt-0.5 type-micro tabular-nums">{goalLine}</p>
            </button>
          </div>

          <div className="space-y-2">
            <ProgressTrack value={progress.dailyGoal.percent} className="w-full h-1.5" />

            <div className="flex items-center gap-1" aria-hidden="true">
              {progress.last7Days.map((day) => (
                <div key={day.key} className="flex-1 flex flex-col items-center gap-1">
                  <span
                    className={`w-full h-1.5 rounded-full transition-colors ${
                      day.active
                        ? 'bg-accent'
                        : day.isToday
                          ? 'bg-accent/25 ring-1 ring-inset ring-accent/50'
                          : 'bg-subtle'
                    }`}
                  />
                  <span
                    className={`type-micro leading-none ${
                      day.isToday ? 'font-semibold text-ink' : 'text-ink-muted'
                    }`}
                  >
                    {day.shortLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 2. KHATAM PLANNER */}
        <button
          type="button"
          onClick={onOpenKhatam}
          className="min-w-0 p-4 sm:p-5 flex flex-col justify-between gap-3 text-left border-b border-hairline lg:border-b-0 lg:border-r transition-colors hover:bg-subtle/40 active:bg-subtle/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
        >
          <div className="w-full space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="type-meta font-medium truncate">Khatam Planner</span>
              <BookOpen className="w-4 h-4 text-accent shrink-0" weight="duotone" aria-hidden="true" />
            </div>
            <p className="font-display text-2xl sm:text-[1.75rem] font-semibold text-ink tabular-nums leading-tight">
              {progress.completedJuzCount} / 30
            </p>
            <MetaLine
              size="micro"
              items={[
                'Juz done',
                `${bookmarksCount} ${bookmarksCount === 1 ? 'bookmark' : 'bookmarks'}`,
              ]}
            />
          </div>
          <ProgressTrack value={progress.khatamPercent} className="w-full h-1.5" />
        </button>

        {/* 3. HIFZ STUDIO */}
        <button
          type="button"
          onClick={onOpenHifz}
          className="min-w-0 p-4 sm:p-5 flex flex-col justify-between gap-3 text-left border-b border-hairline sm:border-b-0 sm:border-r transition-colors hover:bg-subtle/40 active:bg-subtle/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
        >
          <div className="w-full space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="type-meta font-medium truncate">Hifz Studio</span>
              <Brain className="w-4 h-4 text-accent shrink-0" weight="duotone" aria-hidden="true" />
            </div>
            <p className="font-display text-2xl sm:text-[1.75rem] font-semibold text-ink tabular-nums leading-tight">
              {progress.dueHifzCount} Due
            </p>
            <p className="type-micro tabular-nums">
              {hifzCardsCount} {hifzCardsCount === 1 ? 'card' : 'cards'} in deck
            </p>
          </div>
        </button>

        {/* 4. TODAY'S TASBEEH */}
        <button
          type="button"
          onClick={onOpenTasbeeh}
          className="min-w-0 p-4 sm:p-5 flex flex-col justify-between gap-3 text-left transition-colors hover:bg-subtle/40 active:bg-subtle/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
        >
          <div className="w-full space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="type-meta font-medium truncate">Today&rsquo;s Tasbeeh</span>
              <Compass className="w-4 h-4 text-gold shrink-0" weight="duotone" aria-hidden="true" />
            </div>
            <p className="font-display text-2xl sm:text-[1.75rem] font-semibold text-ink tabular-nums leading-tight">
              {todayTasbeehCount.toLocaleString()}
            </p>
            <p className="type-micro tabular-nums">
              {completedAdhkarCount} Adhkar completed
            </p>
          </div>
        </button>
      </SurfaceCard>
    );
  },
);
