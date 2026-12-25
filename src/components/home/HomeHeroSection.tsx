import React from 'react';
import { ArrowRight, BookOpen } from '@phosphor-icons/react';
import sanctuaryHeroArchImg from '../../assets/images/sanctuary_hero_arch_1797237567454.webp';
import { getCardinalDirection } from '../../services/prayerService';

export interface HomeHeroSectionProps {
  periodName: string;
  veilGradient: string;
  accentTint: string;
  hijriFormatted: string;
  specialEvent?: string;
  locationName: string;
  timeZoneLabel: string;
  greetingName?: string | null;
  displayName?: string | null;
  nextPrayerLabel: string;
  nextPrayerTime: string;
  nextPrayerCountdown: string;
  lastSurahName: string;
  lastSurahNumber: number;
  lastAyahNumber: number;
  qiblaDegrees: number;
  onContinueReading: () => void;
  onOpenCompass: () => void;
}

export const HomeHeroSection: React.FC<HomeHeroSectionProps> = ({
  periodName,
  veilGradient,
  accentTint,
  hijriFormatted,
  specialEvent,
  locationName,
  timeZoneLabel,
  greetingName,
  displayName,
  nextPrayerLabel,
  nextPrayerTime,
  nextPrayerCountdown,
  lastSurahName,
  lastSurahNumber,
  lastAyahNumber,
  qiblaDegrees,
  onContinueReading,
  onOpenCompass,
}) => (
  <section className="relative rounded-[var(--ds-radius-card)] sm:rounded-[var(--ds-radius-sheet)] overflow-hidden border border-hairline bg-hero-bg min-h-[208px] sm:min-h-[228px] lg:min-h-[244px] flex flex-col justify-end">
    <img
      src={sanctuaryHeroArchImg}
      alt="Sunlit courtyard archway"
      referrerPolicy="no-referrer"
      className="absolute inset-0 w-full h-full object-cover object-center"
    />
    <div
      className="absolute inset-0 transition-opacity duration-700"
      style={{ background: veilGradient }}
      aria-hidden="true"
    />
    <div
      className="absolute inset-0 pointer-events-none"
      style={{ background: accentTint }}
      aria-hidden="true"
    />

    <div className="relative z-[var(--ds-z-sticky)] p-[var(--ds-card-pad-lg)] flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-5">
      <div className="max-w-2xl min-w-0">
        <p className="type-micro sm:text-xs text-hero-ink-muted">
          {periodName} · {hijriFormatted}
          {specialEvent ? ` (${specialEvent})` : ''} · {locationName} · {timeZoneLabel}
        </p>
        <h1 className="mt-1 type-display font-semibold text-hero-ink">
          As-salamu alaykum
          {greetingName?.trim()
            ? `, ${greetingName.trim()}`
            : displayName
              ? `, ${displayName.split(' ')[0]}`
              : ''}
        </h1>
        <p className="mt-1.5 text-sm text-hero-ink-muted leading-relaxed max-w-xl">
          Next prayer is <strong className="text-hero-gold">{nextPrayerLabel}</strong> at{' '}
          <span className="tabular-nums font-medium">{nextPrayerTime}</span> — in{' '}
          <span className="tabular-nums font-semibold">{nextPrayerCountdown}</span>.
        </p>

        <div className="mt-3.5 flex flex-col sm:flex-row items-stretch sm:items-center">
          <button
            type="button"
            onClick={onContinueReading}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-[var(--ds-radius-control)] bg-hero-cta-bg text-hero-cta-ink text-sm font-semibold hover:opacity-95 transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 shrink-0" weight="duotone" />
            <span className="truncate">
              Continue {lastSurahName} ({lastSurahNumber}:{lastAyahNumber})
            </span>
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between lg:block lg:text-right pt-3 border-t border-hero-ink/15 lg:border-0 lg:pt-0 shrink-0">
        <div>
          <p className="type-micro text-hero-ink-muted">Qibla Bearing</p>
          <p className="mt-0.5 font-display text-xl sm:text-2xl font-semibold tabular-nums text-hero-gold">
            {qiblaDegrees.toFixed(1)}° {getCardinalDirection(qiblaDegrees)}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCompass}
          className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1 text-xs font-medium text-hero-ink/90 hover:text-hero-ink underline underline-offset-4"
        >
          <span>Open Compass</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  </section>
);
