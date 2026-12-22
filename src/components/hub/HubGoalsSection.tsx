import React from 'react';
import {
  DAILY_GOAL_UNIT_OPTIONS,
  getDailyGoalPresets,
  getDefaultDailyGoalTarget,
  type DailyGoalSummary,
} from '../../services/readingHelpers';
import type { UserPreferences } from '../../types/app';
import { FilterChip, ProgressTrack, SegmentedTabs, SurfaceCard } from '../ui';

export interface HubGoalsSectionProps {
  dailyGoal: DailyGoalSummary;
  completedJuz: number[];
  khatamTargetDays: number;
  khatamPercent: number;
  remainingJuz: number;
  pagesPerDay: number;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onToggleJuzComplete: (juz: number) => void;
}

export const HubGoalsSection: React.FC<HubGoalsSectionProps> = ({
  dailyGoal,
  completedJuz,
  khatamTargetDays,
  khatamPercent,
  remainingJuz,
  pagesPerDay,
  onUpdatePreferences,
  onToggleJuzComplete,
}) => (
  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <SurfaceCard padding="md" className="lg:col-span-5 space-y-3.5 min-w-0">
      <div className="space-y-2.5">
        <div>
          <p className="type-micro">Daily Reading Goal</p>
          <h2 className="mt-0.5 type-heading font-semibold text-ink tabular-nums">
            {dailyGoal.current} / {dailyGoal.target} {dailyGoal.unit} today ({dailyGoal.percent}%)
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Track daily verses read, Madani Mushaf pages, or quiet reading minutes.
          </p>
        </div>
        <SegmentedTabs
          ariaLabel="Daily reading goal unit"
          options={DAILY_GOAL_UNIT_OPTIONS}
          value={dailyGoal.unit}
          onChange={(unit) => {
            onUpdatePreferences({
              dailyGoalUnit: unit,
              dailyGoalTarget: getDefaultDailyGoalTarget(unit),
            });
          }}
        />
      </div>

      <ProgressTrack value={dailyGoal.percent} className="h-2" />

      <div className="flex items-center flex-wrap gap-1.5">
        <span className="text-xs text-ink-muted mr-1">Daily Target:</span>
        {getDailyGoalPresets(dailyGoal.unit).map((val) => (
          <FilterChip
            key={val}
            size="sm"
            active={dailyGoal.target === val}
            onClick={() => onUpdatePreferences({ dailyGoalTarget: val })}
            className="tabular-nums"
          >
            {val} {dailyGoal.unit}
          </FilterChip>
        ))}
      </div>
    </SurfaceCard>

    <SurfaceCard padding="md" className="lg:col-span-7 space-y-3.5 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="type-micro">
            Quran Completion Goal (30 Juz · 604 Pages)
          </p>
          <h2 className="mt-0.5 type-heading font-semibold text-ink tabular-nums">
            {completedJuz.length} of 30 Juz Complete ({khatamPercent}%)
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-ink-muted tabular-nums">
            {remainingJuz === 0 ? (
              <strong className="text-accent">
                Alhamdulillah — All 30 Juz completed! Tap any Juz to start your next Khatam cycle.
              </strong>
            ) : (
              <>
                Recommended pace:{' '}
                <strong className="text-accent">
                  {pagesPerDay} {pagesPerDay === 1 ? 'page' : 'pages'}/day
                </strong>{' '}
                (≈ {Math.ceil(pagesPerDay / 5)} after each Salah)
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <span className="text-xs text-ink-muted mr-0.5">Target:</span>
          {[30, 60, 90, 180].map((d) => (
            <FilterChip
              key={d}
              size="sm"
              active={khatamTargetDays === d}
              onClick={() => onUpdatePreferences({ khatamTargetDays: d })}
              className="tabular-nums"
            >
              {d}d
            </FilterChip>
          ))}
        </div>
      </div>

      <ProgressTrack value={khatamPercent} className="h-2" />

      <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2 pt-1">
        {Array.from({ length: 30 }, (_, idx) => idx + 1).map((juz) => {
          const done = completedJuz.includes(juz);
          return (
            <button
              key={juz}
              type="button"
              onClick={() => onToggleJuzComplete(juz)}
              className={`min-h-[54px] p-2.5 rounded-[var(--ds-radius-control)] border text-center transition-all active:scale-[0.97] ${
                done
                  ? 'bg-accent text-accent-ink border-transparent'
                  : 'bg-canvas border-hairline hover:border-accent/40'
              }`}
            >
              <p className="text-xs font-semibold tabular-nums">Juz {juz}</p>
              <p
                className={`mt-0.5 type-micro text-inherit ${
                  done ? 'text-accent-ink/82' : 'text-ink-muted'
                }`}
              >
                {done ? 'Completed' : 'Mark done'}
              </p>
            </button>
          );
        })}
      </div>
    </SurfaceCard>
  </div>
);
