import React from 'react';
import type { SurahMeta } from '../../types/app';

/**
 * Ornate 8-Point Rub el Hizb Ayah Rosette.
 * Minimal inline SVG geometry housing tabular verse numerals for both Mushaf
 * inline flow and Translation/Study Ayah headers.
 */
export const AyahRosette: React.FC<{
  number: number;
  size?: 'sm' | 'md';
  active?: boolean;
  className?: string;
}> = ({ number, size = 'md', active = false, className = '' }) => {
  const dims = size === 'sm' ? 'w-7 h-7 text-[10px]' : 'w-9 h-9 text-xs';
  const strokeColor = active ? 'var(--ds-accent)' : 'var(--ds-gold)';

  return (
    <span
      className={`relative inline-flex items-center justify-center align-middle select-none shrink-0 ${dims} ${className}`}
      aria-label={`Ayah ${number}`}
    >
      <svg
        viewBox="0 0 40 40"
        className="w-full h-full"
        fill="none"
        aria-hidden="true"
      >
        {/* Outer rotated square (45 deg) */}
        <rect
          x="8.5"
          y="8.5"
          width="23"
          height="23"
          rx="2.5"
          transform="rotate(45 20 20)"
          stroke={strokeColor}
          strokeWidth="1.25"
          fill={active ? 'var(--ds-accent)' : 'none'}
          fillOpacity={active ? '0.12' : '0'}
        />
        {/* Inner axis-aligned square */}
        <rect
          x="8.5"
          y="8.5"
          width="23"
          height="23"
          rx="2.5"
          stroke={strokeColor}
          strokeWidth="1.25"
          fill="var(--ds-surface)"
          fillOpacity={active ? '0.88' : '0.92'}
        />
        {/* Subtle cardinal corner dots */}
        <circle cx="20" cy="4.2" r="1.1" fill={strokeColor} fillOpacity="0.7" />
        <circle cx="20" cy="35.8" r="1.1" fill={strokeColor} fillOpacity="0.7" />
        <circle cx="4.2" cy="20" r="1.1" fill={strokeColor} fillOpacity="0.7" />
        <circle cx="35.8" cy="20" r="1.1" fill={strokeColor} fillOpacity="0.7" />
      </svg>
      <span
        className={`absolute inset-0 flex items-center justify-center font-semibold tabular-nums leading-none ${
          active ? 'text-accent' : 'text-ink'
        }`}
      >
        {number}
      </span>
    </span>
  );
};

/**
 * Illuminated Surah Header Cartouche.
 * Architectural Islamic manuscript frame featuring delicate brass corner
 * filigree, Surah numeral medallion, Arabic title, and restrained metadata.
 */
export const IlluminatedSurahBanner: React.FC<{
  surah: SurahMeta;
  scriptClass: string;
}> = ({ surah, scriptClass }) => {
  return (
    <section
      aria-label={`Surah ${surah.englishName}`}
      className="relative rounded-[var(--ds-radius-card)] bg-surface border border-hairline overflow-hidden px-5 py-6 sm:px-8 sm:py-7 text-center"
    >
      {/* Subtle architectural inner hairline frame */}
      <div
        className="pointer-events-none absolute inset-2.5 sm:inset-3 rounded-[var(--ds-radius-control)] border border-gold/25"
        aria-hidden="true"
      />

      {/* Four delicate brass corner ornaments */}
      <svg
        viewBox="0 0 36 36"
        className="pointer-events-none absolute top-2.5 left-2.5 sm:top-3 sm:left-3 w-7 h-7 text-gold/55"
        fill="none"
        aria-hidden="true"
      >
        <path d="M2 14V6a4 4 0 0 1 4-4h8" stroke="currentColor" strokeWidth="1.25" />
        <path d="M2 22h4v-8h8V2" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.5" />
        <circle cx="9.5" cy="9.5" r="1.6" fill="currentColor" fillOpacity="0.7" />
      </svg>
      <svg
        viewBox="0 0 36 36"
        className="pointer-events-none absolute top-2.5 right-2.5 sm:top-3 sm:right-3 w-7 h-7 text-gold/55 -scale-x-100"
        fill="none"
        aria-hidden="true"
      >
        <path d="M2 14V6a4 4 0 0 1 4-4h8" stroke="currentColor" strokeWidth="1.25" />
        <path d="M2 22h4v-8h8V2" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.5" />
        <circle cx="9.5" cy="9.5" r="1.6" fill="currentColor" fillOpacity="0.7" />
      </svg>
      <svg
        viewBox="0 0 36 36"
        className="pointer-events-none absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 w-7 h-7 text-gold/55 -scale-y-100"
        fill="none"
        aria-hidden="true"
      >
        <path d="M2 14V6a4 4 0 0 1 4-4h8" stroke="currentColor" strokeWidth="1.25" />
        <path d="M2 22h4v-8h8V2" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.5" />
        <circle cx="9.5" cy="9.5" r="1.6" fill="currentColor" fillOpacity="0.7" />
      </svg>
      <svg
        viewBox="0 0 36 36"
        className="pointer-events-none absolute bottom-2.5 right-2.5 sm:bottom-3 sm:right-3 w-7 h-7 text-gold/55 scale-x-[-1] scale-y-[-1]"
        fill="none"
        aria-hidden="true"
      >
        <path d="M2 14V6a4 4 0 0 1 4-4h8" stroke="currentColor" strokeWidth="1.25" />
        <path d="M2 22h4v-8h8V2" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.5" />
        <circle cx="9.5" cy="9.5" r="1.6" fill="currentColor" fillOpacity="0.7" />
      </svg>

      {/* Subtle warm radial manuscript glow */}
      <div
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          background:
            'radial-gradient(ellipse 65% 55% at 50% 35%, color-mix(in srgb, var(--ds-gold) 12%, transparent), transparent 72%)',
        }}
        aria-hidden="true"
      />

      <div className="relative z-[var(--ds-z-sticky)] flex flex-col items-center">
        {/* Top flanking hairline with Surah number rosette */}
        <div className="flex items-center justify-center gap-3 w-full max-w-xs">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/45" aria-hidden="true" />
          <AyahRosette number={surah.number} size="sm" />
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/45" aria-hidden="true" />
        </div>

        {/* Arabic Calligraphic Surah Title */}
        <p
          dir="rtl"
          className={`${scriptClass} mt-2.5 text-3xl sm:text-4xl text-ink leading-normal`}
        >
          سُورَةُ {surah.arabicName}
        </p>

        {/* English Name & Translation */}
        <h2 className="mt-1 font-display text-lg sm:text-xl font-semibold text-ink tracking-tight">
          {surah.englishName}{' '}
          <span className="font-normal text-ink-muted">— {surah.translation}</span>
        </h2>

        {/* Restrained Single-Line Manuscript Metadata */}
        <p className="mt-2 text-xs text-ink-muted tabular-nums tracking-wide">
          {surah.revelationType} · {surah.ayahCount} Ayat · Juz {surah.juzStart}
        </p>
      </div>
    </section>
  );
};

/**
 * Subtle Brass Hairline Divider with Center 8-Point Star for Bismillah.
 */
export const BismillahOrnament: React.FC<{
  scriptClass: string;
}> = ({ scriptClass }) => (
  <div className="py-4 px-4 text-center">
    <p
      dir="rtl"
      className={`${scriptClass} text-2xl sm:text-[1.75rem] text-ink leading-relaxed`}
    >
      بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
    </p>
    <div className="mt-2 flex items-center justify-center gap-3 max-w-xs mx-auto" aria-hidden="true">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-gold/40 to-gold/55" />
      <svg viewBox="0 0 18 18" className="w-3.5 h-3.5 text-gold/75" fill="none">
        <rect x="4" y="4" width="10" height="10" transform="rotate(45 9 9)" stroke="currentColor" strokeWidth="1.2" />
        <rect x="4" y="4" width="10" height="10" stroke="currentColor" strokeWidth="1.2" />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-gold/40 to-gold/55" />
    </div>
  </div>
);
