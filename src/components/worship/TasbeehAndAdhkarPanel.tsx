import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowCounterClockwise, Check } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { DAILY_ADHKAR, DHIKR_PRESETS } from '../../data/islamicKnowledge';
import { triggerNativeHaptic } from '../../services/nativePlatform';
import type { DailyDhikrStat } from '../../types/app';
import {
  Button,
  FilterChip,
  GENTLE_EASE,
  ScrollArea,
  SegmentedTabs,
  SERENE_SPRING,
  SurfaceCard,
} from '../ui';

const ADHKAR_PERIODS = [
  { id: 'morning', label: 'Morning' },
  { id: 'evening', label: 'Evening' },
  { id: 'afterSalah', label: 'After Salah' },
] as const;

export interface TasbeehAndAdhkarPanelProps {
  mode: 'tasbeeh' | 'adhkar';
  todayDhikr: DailyDhikrStat;
  onIncrementDhikr: (presetId: string, delta: number) => void;
  onResetPresetDhikr: (presetId: string) => void;
  onToggleAdhkarComplete: (adhkarId: string) => void;
  onNotify: (message: string) => void;
}

export const TasbeehAndAdhkarPanel: React.FC<TasbeehAndAdhkarPanelProps> = ({
  mode,
  todayDhikr,
  onIncrementDhikr,
  onResetPresetDhikr,
  onToggleAdhkarComplete,
  onNotify,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(DHIKR_PRESETS[0].id);
  const [customTarget, setCustomTarget] = useState<number>(33);
  const [adhkarPeriod, setAdhkarPeriod] = useState<'morning' | 'evening' | 'afterSalah'>('morning');
  const [ripples, setRipples] = useState<number[]>([]);
  const [celebratingMilestone, setCelebratingMilestone] = useState<boolean>(false);
  const milestoneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
      }
    };
  }, []);

  const activePreset = useMemo(
    () => DHIKR_PRESETS.find((p) => p.id === selectedPresetId) ?? DHIKR_PRESETS[0],
    [selectedPresetId],
  );

  const currentPresetCount = todayDhikr.countsByPreset[activePreset.id] ?? 0;
  const ringProgress = Math.min(1, currentPresetCount / Math.max(1, customTarget));
  const ringCircumference = 2 * Math.PI * 102;

  const handleTapTasbeeh = () => {
    const nextCount = currentPresetCount + 1;
    onIncrementDhikr(activePreset.id, 1);

    const rippleId = Date.now() + Math.random();
    setRipples((prev) => [...prev.slice(-3), rippleId]);

    void triggerNativeHaptic(nextCount === customTarget ? 'success' : 'medium');
    if (nextCount === customTarget) {
      setCelebratingMilestone(true);
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
      }
      milestoneTimerRef.current = window.setTimeout(() => {
        setCelebratingMilestone(false);
      }, 1400);
      onNotify(`Completed ${customTarget} × ${activePreset.title}`);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-5 items-start">
      {/* Oversized Thumb-Zone Tasbeeh Counter */}
      <SurfaceCard
        padding="md"
        className={`${mode === 'adhkar' ? 'hidden md:flex md:col-span-5' : 'md:col-span-6 flex'} flex-col items-center text-center`}
      >
        <p className="text-xs text-ink-muted tabular-nums">
          Today’s Total Dhikr: <strong className="text-ink">{todayDhikr.totalCount}</strong>
        </p>

        <ScrollArea orientation="horizontal" hideScrollbar fadeSize={16} className="mt-3 w-full pb-1">
          <div className="flex gap-1.5">
            {DHIKR_PRESETS.map((p) => (
              <FilterChip
                key={p.id}
                active={p.id === activePreset.id}
                onClick={() => {
                  setSelectedPresetId(p.id);
                  setCustomTarget(p.defaultTarget);
                }}
              >
                {p.title}
              </FilterChip>
            ))}
          </div>
        </ScrollArea>

        <p dir="rtl" className="mt-4 font-uthmani elder-arabic text-2xl sm:text-[28px] text-ink">
          {activePreset.arabic}
        </p>
        <p className="mt-1 text-xs sm:text-sm font-medium text-accent">
          {activePreset.transliteration}
        </p>
        <p className="mt-0.5 text-xs elder-body text-ink-muted max-w-md">{activePreset.meaning}</p>

        <motion.button
          type="button"
          onClick={handleTapTasbeeh}
          whileTap={{ scale: 0.965 }}
          transition={SERENE_SPRING}
          aria-label={`Count ${activePreset.title}`}
          className="mt-5 relative w-56 h-56 sm:w-60 sm:h-60 rounded-full flex items-center justify-center bg-canvas/70 focus-visible:outline-offset-4 select-none touch-manipulation"
        >
          <AnimatePresence>
            {ripples.map((id) => (
              <motion.span
                key={id}
                aria-hidden="true"
                initial={{ scale: 0.72, opacity: 0.36 }}
                animate={{ scale: 1.18, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.62, ease: GENTLE_EASE }}
                onAnimationComplete={() =>
                  setRipples((prev) => prev.filter((item) => item !== id))
                }
                className={`pointer-events-none absolute inset-3 rounded-full border-2 ${
                  celebratingMilestone ? 'border-gold' : 'border-accent/60'
                }`}
              />
            ))}
          </AnimatePresence>

          <motion.span
            aria-hidden="true"
            animate={{
              opacity: celebratingMilestone ? 1 : 0,
              scale: celebratingMilestone ? 1.05 : 0.94,
            }}
            transition={SERENE_SPRING}
            style={{
              boxShadow: '0 0 32px color-mix(in srgb, var(--ds-gold) 36%, transparent)',
            }}
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-gold"
          />

          <svg viewBox="0 0 230 230" className="w-full h-full -rotate-90 relative z-[var(--ds-z-sticky)]">
            <circle
              cx="115"
              cy="115"
              r="102"
              fill="none"
              stroke="currentColor"
              className="text-subtle"
              strokeWidth="12"
            />
            <circle
              cx="115"
              cy="115"
              r="102"
              fill="none"
              stroke="currentColor"
              className={`${
                celebratingMilestone || currentPresetCount >= customTarget
                  ? 'text-gold'
                  : 'text-accent'
              } transition-all duration-200`}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringCircumference * (1 - ringProgress)}
            />
          </svg>
          <div className="absolute inset-0 z-[var(--ds-z-sticky)] flex flex-col items-center justify-center">
            <motion.span
              key={currentPresetCount}
              initial={{ scale: 0.9, opacity: 0.72 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SERENE_SPRING}
              className="font-display text-5xl font-semibold tabular-nums text-ink"
            >
              {currentPresetCount}
            </motion.span>
            <span className="mt-1 type-micro">
              Target {customTarget} · Tap circle
            </span>
          </div>
        </motion.button>

        <div className="mt-4 w-full flex items-center justify-between gap-2 pt-2">
          <div className="flex items-center gap-1.5">
            {[33, 99, 100].map((t) => (
              <FilterChip
                key={t}
                size="sm"
                active={customTarget === t}
                onClick={() => setCustomTarget(t)}
              >
                {t}
              </FilterChip>
            ))}
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onResetPresetDhikr(activePreset.id)}
          >
            <ArrowCounterClockwise className="w-4 h-4" />
            <span>Reset</span>
          </Button>
        </div>

        <p className="mt-4 pt-3.5 border-t border-hairline text-xs text-ink-muted leading-relaxed">
          {activePreset.virtue}
        </p>
      </SurfaceCard>

      {/* Morning, Evening & Post-Salah Adhkar Checklist */}
      <SurfaceCard
        padding="md"
        className={`${mode === 'adhkar' ? 'md:col-span-7' : 'md:col-span-6'} space-y-3.5`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="type-heading font-semibold text-ink">Daily Adhkar</h2>
          <SegmentedTabs
            ariaLabel="Adhkar period"
            options={ADHKAR_PERIODS}
            value={adhkarPeriod}
            onChange={setAdhkarPeriod}
          />
        </div>

        <div className="divide-y divide-hairline">
          {DAILY_ADHKAR.filter((a) => a.period === adhkarPeriod).map((item) => {
            const done = todayDhikr.completedAdhkarIds.includes(item.id);
            return (
              <div
                key={item.id}
                className={`py-3.5 px-3 first:mt-0 transition-colors rounded-[var(--ds-radius-control)] ${
                  done ? 'bg-accent/6' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{item.title}</p>
                    <p className="type-micro">
                      Recite {item.repeatCount}× · {item.source}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleAdhkarComplete(item.id)}
                    aria-pressed={done}
                    aria-label={`Mark ${item.title} complete`}
                    className={`min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-[var(--ds-radius-control)] flex items-center justify-center border transition-colors shrink-0 active:scale-[0.95] ${
                      done
                        ? 'bg-accent text-accent-ink border-transparent'
                        : 'bg-canvas border-hairline-strong text-transparent hover:border-accent/50'
                    }`}
                  >
                    <Check className="w-4 h-4" weight="bold" />
                  </button>
                </div>

                <p
                  dir="rtl"
                  className="mt-2.5 text-right font-uthmani elder-arabic text-xl sm:text-2xl text-ink"
                >
                  {item.arabic}
                </p>
                <p className="mt-1.5 text-xs font-medium text-accent">{item.transliteration}</p>
                <p className="mt-0.5 text-xs elder-body text-ink-muted leading-relaxed max-w-[65ch]">
                  {item.translation}
                </p>
              </div>
            );
          })}
        </div>
      </SurfaceCard>
    </div>
  );
};
