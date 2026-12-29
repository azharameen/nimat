import React, { useState } from 'react';
import {
  ArrowRight,
  BellSlash,
  Brain,
  CalendarBlank,
  Compass,
  Sparkle,
  WarningCircle,
} from '@phosphor-icons/react';
import type { AsmaName, DailyLearningLesson } from '../../types/app';
import type {
  CompanionRouteAction,
  CompanionStream,
  CompanionStreamItem,
  CurrentNextPrayerSummary,
} from '../../utils/companionStream';
import type { SanctuaryProgressSummary } from '../../hooks/useSanctuaryProgress';
import { MasjidQuietQuickButton } from '../worship/MasjidQuietQuickButton';
import {
  AlertBanner,
  Button,
  CardHeader,
  Cluster,
  Collapsible,
  InteractiveRow,
  MetaLine,
  ProgressTrack,
  RowList,
  SurfaceCard,
} from '../ui';

export interface HomePersonalCompanionProps {
  summary: CurrentNextPrayerSummary;
  stream: CompanionStream;
  dislikedActive: boolean;
  dislikedTitle: string;
  dislikedGuidance: string;
  locationLabel: string;
  timeZoneLabel: string;
  masjidQuietActive: boolean;
  masjidQuietReason: string;
  masjidQuietName?: string;
  manualQuietRemainingMin: number;
  progress: SanctuaryProgressSummary;
  dailyName: AsmaName;
  dailyLesson: DailyLearningLesson;
  masteredNamesCount: number;
  onNavigateAction: (action: CompanionRouteAction) => void;
  onOpenNames: () => void;
  onOpenLessons: () => void;
  onOpenZakat: () => void;
  onOpenGuides: () => void;
  onOpenScholar: () => void;
  onOpenCalendar: () => void;
  onOpenRemindersSettings: () => void;
  onOpenPrayerAndQibla: () => void;
}

const PREVIEW_UPCOMING_COUNT = 3;

const StreamRow: React.FC<{
  item: CompanionStreamItem;
  onSelect: (action: CompanionRouteAction) => void;
}> = ({ item, onSelect }) => {
  const isCaution = item.classification === 'caution';
  const isFardOrWajib =
    item.classification === 'fard' || item.classification === 'wajib';

  const legalNode = (
    <span
      className={`font-semibold ${
        isCaution ? 'text-warning' : isFardOrWajib ? 'text-accent' : 'text-ink-muted'
      }`}
    >
      {item.legalLabel}
    </span>
  );

  return (
    <button
      type="button"
      onClick={() => onSelect(item.action)}
      className={`w-full min-h-[54px] px-4 sm:px-5 py-3 flex items-start justify-between gap-3 text-left transition-colors hover:bg-subtle/45 active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent ${
        isCaution ? 'bg-warning/8' : ''
      }`}
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <MetaLine
          size="micro"
          items={[
            legalNode,
            item.reasonHint,
            item.timeHint ? <span className="tabular-nums">{item.timeHint}</span> : null,
          ]}
        />

        <div className="flex items-baseline gap-2 flex-wrap">
          <p className="text-sm font-semibold text-ink leading-snug">{item.title}</p>
          {item.arabicHint && (
            <span dir="rtl" className="font-uthmani text-base text-ink-muted leading-none">
              {item.arabicHint}
            </span>
          )}
        </div>

        <p className="text-xs text-ink-muted leading-relaxed">{item.subtitle}</p>
      </div>

      <ArrowRight className="w-4 h-4 text-ink-muted shrink-0 mt-1" aria-hidden="true" />
    </button>
  );
};

/**
 * Calm 2-column Personal Companion centerpiece for Home built from Nimat
 * design-system primitives (`SurfaceCard`, `CardHeader`, `AlertBanner`,
 * `MetaLine`, `RowList`, `InteractiveRow`, `Collapsible`, `ProgressTrack`, `Button`).
 *
 * - Left (`lg:sticky`): Current & Next Prayer card only (zero Salah checkboxes)
 *   + compact Daily Study card (`Name`, `Lesson`, and quick utility links).
 * - Right: Continuous scrollable Personal Companion Stream (Earlier/Missed collapsible,
 *   Right Now open anchor, Coming Up Next preview + collapsible expand up to 10 items).
 */
export const HomePersonalCompanion: React.FC<HomePersonalCompanionProps> = React.memo(
  ({
    summary,
    stream,
    dislikedActive,
    dislikedTitle,
    dislikedGuidance,
    locationLabel,
    timeZoneLabel,
    masjidQuietActive,
    masjidQuietReason,
    masjidQuietName,
    manualQuietRemainingMin,
    progress,
    dailyName,
    dailyLesson,
    masteredNamesCount,
    onNavigateAction,
    onOpenNames,
    onOpenLessons,
    onOpenZakat,
    onOpenGuides,
    onOpenScholar,
    onOpenCalendar,
    onOpenRemindersSettings,
    onOpenPrayerAndQibla,
  }) => {
    const [earlierOpen, setEarlierOpen] = useState(false);
    const [upcomingExpanded, setUpcomingExpanded] = useState(false);

    const previewUpcoming = stream.comingUp.slice(0, PREVIEW_UPCOMING_COUNT);
    const overflowUpcoming = stream.comingUp.slice(PREVIEW_UPCOMING_COUNT);

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN — Sticky Current & Next Prayer + Compact Daily Study */}
        <div className="lg:col-span-5 lg:sticky lg:top-[var(--ds-sticky-top)] space-y-4">
          <SurfaceCard as="section" padding="none" className="overflow-hidden divide-y divide-hairline">
            {/* Current Prayer Window */}
            <div className="p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="type-micro font-semibold text-accent">Current Prayer</p>
                  <div className="mt-1 flex items-baseline gap-2.5 flex-wrap">
                    <h2 className="font-display text-2xl font-semibold text-ink">
                      {summary.currentLabel}
                    </h2>
                    {summary.currentArabic && (
                      <span dir="rtl" className="font-uthmani text-xl text-ink-muted leading-none">
                        {summary.currentArabic}
                      </span>
                    )}
                  </div>
                  <MetaLine
                    size="micro"
                    className="mt-0.5 tabular-nums"
                    items={[`Began at ${summary.currentStartTime}`, locationLabel, timeZoneLabel]}
                  />
                </div>
                <span className="type-micro tabular-nums text-ink-muted shrink-0 mt-1">
                  {summary.elapsedPercent}% elapsed
                </span>
              </div>

              <ProgressTrack value={summary.elapsedPercent} className="h-1.5" />

              {dislikedActive && (
                <AlertBanner tone="warning" className="flex items-start gap-2">
                  <WarningCircle className="w-4 h-4 text-warning shrink-0 mt-0.5" weight="fill" />
                  <p className="text-ink-body leading-snug">
                    <strong className="font-semibold text-warning">{dislikedTitle}:</strong>{' '}
                    {dislikedGuidance}
                  </p>
                </AlertBanner>
              )}
            </div>

            {/* Next Obligatory Prayer */}
            <div className="p-4 sm:p-5 bg-subtle/25 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="type-micro text-ink-muted">Next Prayer</p>
                <div className="mt-0.5 flex items-baseline gap-2 flex-wrap">
                  <span className="text-lg font-semibold text-ink">{summary.nextLabel}</span>
                  <span className="text-xs text-ink-muted tabular-nums">{summary.nextTime}</span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="type-micro text-ink-muted">Remaining</p>
                <p className="font-display text-2xl font-semibold tabular-nums text-accent">
                  {summary.nextCountdown}
                </p>
              </div>
            </div>

            {/* Masjid Quiet & Single Owner Link to Worship -> Prayer */}
            <div className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs min-w-0">
                <BellSlash
                  className={`w-4 h-4 shrink-0 ${masjidQuietActive ? 'text-accent' : 'text-ink-muted'}`}
                  weight={masjidQuietActive ? 'fill' : 'duotone'}
                />
                <span className="text-ink-muted truncate tabular-nums">
                  {masjidQuietActive
                    ? `Quiet on (${masjidQuietName ?? 'Active'})`
                    : `${progress.completedSalahCount}/5 logged in Prayer`}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <MasjidQuietQuickButton
                  isManualTimerActive={masjidQuietReason === 'manual_timer'}
                  remainingMinutes={manualQuietRemainingMin}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-accent hover:text-accent hover:underline"
                  onClick={onOpenPrayerAndQibla}
                >
                  <span>Log &amp; Qibla</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </SurfaceCard>

          {/* Compact Daily Study & Quick Shortcuts Card */}
          <SurfaceCard as="aside" padding="none" className="overflow-hidden divide-y divide-hairline">
            <RowList>
              <InteractiveRow
                variant="flush"
                showChevron
                onClick={onOpenNames}
                title={`Name #${dailyName.number}: ${dailyName.transliteration}`}
                subtitle={dailyName.meaning}
                trailing={<span className="text-accent font-medium">{masteredNamesCount}/99</span>}
              />
              <InteractiveRow
                variant="flush"
                showChevron
                onClick={onOpenLessons}
                title={dailyLesson.title}
                subtitle={`Daily Lesson · ${dailyLesson.category}`}
              />
            </RowList>

            <Cluster gap="xs" className="px-2.5 py-2 bg-subtle/20">
              <Button variant="ghost" size="sm" onClick={onOpenZakat} className="text-ink-muted hover:text-accent">
                <Compass className="w-3.5 h-3.5 text-gold" weight="duotone" />
                <span>Zakat</span>
              </Button>
              <Button variant="ghost" size="sm" onClick={onOpenGuides} className="text-ink-muted hover:text-accent">
                <Brain className="w-3.5 h-3.5 text-accent" weight="duotone" />
                <span>Guides</span>
              </Button>
              <Button variant="ghost" size="sm" onClick={onOpenScholar} className="text-ink-muted hover:text-accent">
                <Sparkle className="w-3.5 h-3.5 text-accent" weight="duotone" />
                <span>Scholar</span>
              </Button>
            </Cluster>
          </SurfaceCard>
        </div>

        {/* RIGHT COLUMN — Single Continuous Scrollable Personal Companion Stream */}
        <SurfaceCard as="section" padding="none" className="lg:col-span-7 overflow-hidden">
          <CardHeader
            divider
            title="Your Live Companion"
            subtitle={`${stream.schoolLabel} · Next 24h live flow · Dates in Calendar`}
            className="px-4 sm:px-5 py-3.5"
            action={
              <Cluster gap="xs" wrap={false}>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-ink-muted hover:text-accent"
                  onClick={onOpenCalendar}
                >
                  <CalendarBlank className="w-3.5 h-3.5" weight="duotone" />
                  <span>Calendar</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-accent hover:text-accent hover:underline"
                  onClick={onOpenRemindersSettings}
                >
                  <span>Alerts</span>
                </Button>
              </Cluster>
            }
          />

          {/* 1. EARLIER / MISSED (Collapsed by default, max 9, zero guilt, hidden when empty) */}
          {stream.earlierMissed.length > 0 && (
            <div className="border-b border-hairline bg-subtle/20">
              <Collapsible
                open={earlierOpen}
                onOpenChange={setEarlierOpen}
                triggerClassName="px-4 sm:px-5 py-3 min-h-[44px] hover:bg-subtle/40"
                trigger={(open) => (
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-ink tabular-nums">
                      Earlier · {stream.earlierMissed.length} to revisit
                    </span>
                    <span className="type-micro text-accent">
                      {open ? 'Hide' : 'Review gently'}
                    </span>
                  </div>
                )}
              >
                <RowList className="border-t border-hairline bg-surface">
                  {stream.earlierMissed.map((item) => (
                    <StreamRow key={item.id} item={item} onSelect={onNavigateAction} />
                  ))}
                </RowList>
              </Collapsible>
            </div>
          )}

          {/* 2. RIGHT NOW (Open Focus Anchor) */}
          <div className="border-b border-hairline">
            <div className="px-4 sm:px-5 pt-3.5 pb-1.5 flex items-baseline justify-between gap-2">
              <p className="type-micro font-semibold text-accent">
                Right Now · {summary.currentLabel} Window
              </p>
              <p className="type-micro tabular-nums">{stream.rightNow.length} suggestions</p>
            </div>
            <RowList>
              {stream.rightNow.map((item) => (
                <StreamRow key={item.id} item={item} onSelect={onNavigateAction} />
              ))}
            </RowList>
          </div>

          {/* 3. COMING UP NEXT (First 3 visible + smooth expand up to 10 items) */}
          {stream.comingUp.length > 0 && (
            <div>
              <div className="px-4 sm:px-5 pt-3.5 pb-1.5 flex items-baseline justify-between gap-2">
                <p className="type-micro font-semibold text-ink-muted">Coming Up Next</p>
                <p className="type-micro tabular-nums">
                  {stream.comingUp.length} ahead in the next 24h
                </p>
              </div>
              <RowList>
                {previewUpcoming.map((item) => (
                  <StreamRow key={item.id} item={item} onSelect={onNavigateAction} />
                ))}
              </RowList>
              {overflowUpcoming.length > 0 && (
                <div className="border-t border-hairline bg-subtle/20">
                  <Collapsible
                    open={upcomingExpanded}
                    onOpenChange={setUpcomingExpanded}
                    triggerClassName="px-4 sm:px-5 py-3 min-h-[44px] hover:bg-subtle/40"
                    trigger={(open) => (
                      <span className="text-xs font-medium text-accent">
                        {open
                          ? 'Show fewer upcoming'
                          : `Show ${overflowUpcoming.length} more upcoming`}
                      </span>
                    )}
                  >
                    <RowList className="border-t border-hairline bg-surface">
                      {overflowUpcoming.map((item) => (
                        <StreamRow key={item.id} item={item} onSelect={onNavigateAction} />
                      ))}
                    </RowList>
                  </Collapsible>
                </div>
              )}
            </div>
          )}

          {/* Neutral scholarly reminder footer */}
          <div className="px-4 sm:px-5 py-2.5 border-t border-hairline bg-subtle/25">
            <p className="type-micro leading-relaxed text-ink-muted">
              Legal labels follow your {stream.schoolLabel} setting. Consult a qualified local scholar for detailed or personal rulings.
            </p>
          </div>
        </SurfaceCard>
      </div>
    );
  },
);
