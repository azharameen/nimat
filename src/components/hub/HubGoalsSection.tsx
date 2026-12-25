import React from 'react';
import type { DailyGoalSummary } from '../../services/readingHelpers';
import { Button, ProgressTrack, SurfaceCard } from '../ui';

export interface HubGoalsSectionProps {
  dailyGoal: DailyGoalSummary;
  completedJuz: number[];
  khatamTargetDays: number;
  khatamPercent: number;
  remainingJuz: number;
  pagesPerDay: number;
  onOpenSettings: () => void;
  onToggleJuzComplete: (juz: number) => void;
}

export const HubGoalsSection: React.FC<HubGoalsSectionProps> = ({
  dailyGoal,
  completedJuz,
  khatamTargetDays,
  khatamPercent,
  remainingJuz,
  pagesPerDay,
  onOpenSettings,
  onToggleJuzComplete,
}) => (
  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
    <SurfaceCard padding="md" className="lg:col-span-5 space-y-3.5 min-w-0">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <p className="type-micro">Daily Reading Goal</p>
          <h2 className="mt-0.5 type-heading font-semibold text-ink tabular-nums">
            {dailyGoal.current} / {dailyGoal.target} {dailyGoal.unit} today ({dailyGoal.percent}%)
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Goal unit &amp; target are set inside Account &amp; Settings.
          </p>
        </div>
        <Button variant="secondary" size="sm" className="shrink-0" onClick={onOpenSettings}>
          Edit
        </Button>
      </div>

      <ProgressTrack value={dailyGoal.percent} className="h-2" />

      <p className="type-micro text-ink-muted tabular-nums">
        Target: <span className="text-ink font-medium">{dailyGoal.target} {dailyGoal.unit}/day</span>
      </p>
    </SurfaceCard>

    <SurfaceCard padding="md" className="lg:col-span-7 space-y-3.5 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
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
                (≈ {Math.ceil(pagesPerDay / 5)} after each Salah · {khatamTargetDays}-day cycle)
              </>
            )}
          </p>
        </div>

        <Button variant="secondary" size="sm" className="shrink-0" onClick={onOpenSettings}>
          Adjust Cycle
        </Button>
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

