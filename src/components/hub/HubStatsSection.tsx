import React from 'react';
import { ArrowRight, ChartBar, Compass, Microphone } from '@phosphor-icons/react';
import type { IbadahInsightsSummary } from '../../services/ibadahInsights';
import type { AppTab } from '../../types/app';
import type { WorshipSubTab } from '../../context/AppContext';
import { SegmentedTabs, SurfaceCard } from '../ui';

export interface HubStatsSectionProps {
  insightsWindow: 7 | 30;
  onWindowChange: (next: 7 | 30) => void;
  ibadahInsights: IbadahInsightsSummary;
  mistakeCount: number;
  loadingDhikr30: boolean;
  onOpenWorshipSection: (section: WorshipSubTab) => void;
  onSetActiveTab: (tab: AppTab) => void;
}

export const HubStatsSection: React.FC<HubStatsSectionProps> = ({
  insightsWindow,
  onWindowChange,
  ibadahInsights,
  mistakeCount,
  loadingDhikr30,
  onOpenWorshipSection,
  onSetActiveTab,
}) => (
  <div className="space-y-4">
    <SurfaceCard
      padding="md"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div>
        <h2 className="text-sm font-semibold text-ink">Private Worship &amp; Study Insights</h2>
        <p className="text-xs text-ink-muted mt-0.5">
          Summarized privately from your Salah logs, fasting ledger, Quran reading, Dhikr, Hifz (Quran &amp; Hadith), and recitation practice.
          {loadingDhikr30 ? ' Syncing 30-day Dhikr history…' : ''}
        </p>
      </div>
      <SegmentedTabs
        ariaLabel="Insights time window"
        options={[
          { id: '7', label: '7 Days' },
          { id: '30', label: '30 Days' },
        ]}
        value={String(insightsWindow)}
        onChange={(val) => onWindowChange(val === '30' ? 30 : 7)}
      />
    </SurfaceCard>

    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <SurfaceCard padding="md">
        <p className="text-xs text-ink-muted">Salah Consistency</p>
        <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-accent">
          {ibadahInsights.salahCompletionPercent}%
        </p>
        <p className="mt-0.5 type-micro">
          {ibadahInsights.prayersCompleted}/{ibadahInsights.prayersPossible} Fard ·{' '}
          {ibadahInsights.totalSunnahPrayers} Sunnah
        </p>
      </SurfaceCard>

      <SurfaceCard padding="md">
        <p className="text-xs text-ink-muted">Quran &amp; Streak</p>
        <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink">
          {ibadahInsights.currentStreak}d
        </p>
        <p className="mt-0.5 type-micro">
          {ibadahInsights.todayVersesRead}v today ·{' '}
          {ibadahInsights.totalHasanatEstimate.toLocaleString()} Hasanat est.
        </p>
      </SurfaceCard>

      <SurfaceCard padding="md">
        <p className="text-xs text-ink-muted">Fasting &amp; Dhikr</p>
        <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink">
          {ibadahInsights.fastingDaysCount}{' '}
          <span className="text-sm font-normal text-ink-muted">fasts</span>
        </p>
        <p className="mt-0.5 type-micro">
          {ibadahInsights.totalDhikrCount.toLocaleString()} Dhikr in {insightsWindow}d
        </p>
      </SurfaceCard>

      <SurfaceCard padding="md">
        <p className="text-xs text-ink-muted">Hifz Retention</p>
        <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink">
          {ibadahInsights.hifzRetentionPercent}%
        </p>
        <p className="mt-0.5 type-micro">
          {ibadahInsights.hifzCardCount} cards · {ibadahInsights.hifzDueCount} due now
        </p>
      </SurfaceCard>
    </div>

    <SurfaceCard padding="md" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ChartBar className="w-[18px] h-[18px] text-accent" weight="duotone" />
          <h3 className="text-sm font-semibold text-ink">
            Daily Salah &amp; Remembrance ({insightsWindow}-Day View)
          </h3>
        </div>
        <div className="flex items-center gap-3 type-micro">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-accent" />
            Prayers (0–5)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-gold" />
            Fasted
          </span>
        </div>
      </div>

      <div
        className={`grid gap-1.5 items-end pt-2 ${
          insightsWindow === 7 ? 'grid-cols-7' : 'grid-cols-15 sm:grid-cols-30'
        }`}
      >
        {ibadahInsights.dailyPoints.map((pt) => {
          const heightPct = Math.max(8, Math.round((pt.prayersLogged / 5) * 100));
          return (
            <div
              key={pt.dateKey}
              title={`${pt.dateKey}: ${pt.prayersLogged}/5 Salah · ${pt.dhikrCount} Dhikr${
                pt.fasted ? ' · Fasted' : ''
              }`}
              className="flex flex-col items-center gap-1.5"
            >
              <div className="w-full h-24 rounded-[var(--ds-radius-inset)] bg-subtle/50 flex items-end overflow-hidden p-0.5">
                <div
                  className={`w-full rounded-xs transition-all ${
                    pt.prayersLogged === 5
                      ? 'bg-accent'
                      : pt.prayersLogged > 0
                        ? 'bg-accent/65'
                        : 'bg-hairline'
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <div className="flex flex-col items-center gap-0.5 min-h-[24px]">
                {pt.fasted && <span className="w-1.5 h-1.5 rounded-full bg-gold" />}
                {insightsWindow === 7 && (
                  <span className="type-micro font-medium">
                    {pt.label}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-3 text-xs">
        <button
          type="button"
          onClick={() => onOpenWorshipSection('prayer')}
          className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline min-h-[44px] sm:min-h-[36px]"
        >
          <Compass className="w-3.5 h-3.5" weight="duotone" />
          <span>Log Prayers, Fasting &amp; Duas</span>
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onSetActiveTab('recitation')}
            className="inline-flex items-center gap-1.5 font-medium text-ink-muted hover:text-ink min-h-[44px] sm:min-h-[36px]"
          >
            <Microphone className="w-3.5 h-3.5" weight="duotone" />
            <span>Recitation log ({mistakeCount})</span>
          </button>
          <button
            type="button"
            onClick={() => onSetActiveTab('hifz')}
            className="inline-flex items-center gap-1.5 font-medium text-ink-muted hover:text-ink min-h-[44px] sm:min-h-[36px]"
          >
            <span>Open Hifz (Quran &amp; Hadith)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </SurfaceCard>
  </div>
);
