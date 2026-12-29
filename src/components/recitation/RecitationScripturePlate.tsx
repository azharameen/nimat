import React from 'react';
import { Pause, Play } from '@phosphor-icons/react';
import { RECITATION_PACE_OPTIONS } from '../../services/recitationService';
import type { RecitationPace, RecitationPracticeTarget } from '../../types/app';
import { Button, FilterChip, SurfaceCard } from '../ui';

export type RecitationTextDisplayMode = 'full' | 'blur' | 'first_word';

interface RecitationScripturePlateProps {
  target: RecitationPracticeTarget;
  compact: boolean;
  isPlayingReference: boolean;
  textDisplayMode: RecitationTextDisplayMode;
  revealedWordIndices: number[];
  recitationPace: RecitationPace;
  onToggleReferenceAudio: () => void;
  onChangeDisplayMode: (mode: RecitationTextDisplayMode) => void;
  onToggleWordReveal: (index: number) => void;
  onResetRevealedWords: () => void;
  onChangePace: (pace: RecitationPace) => void;
}

export const RecitationScripturePlate: React.FC<RecitationScripturePlateProps> = ({
  target,
  compact,
  isPlayingReference,
  textDisplayMode,
  revealedWordIndices,
  recitationPace,
  onToggleReferenceAudio,
  onChangeDisplayMode,
  onToggleWordReveal,
  onResetRevealedWords,
  onChangePace,
}) => (
  <SurfaceCard padding="none" className="p-5 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink-muted truncate">
          {target.referenceLabel}
        </p>
        {target.subtitle && (
          <p className="text-xs text-ink-muted truncate mt-0.5">{target.subtitle}</p>
        )}
      </div>
      {target.audioUrl && (
        <button
          type="button"
          onClick={onToggleReferenceAudio}
          className="shrink-0 min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-[var(--ds-radius-control)] border border-hairline-strong bg-subtle hover:bg-canvas text-xs font-medium text-ink inline-flex items-center gap-1.5 transition-colors"
        >
          {isPlayingReference ? (
            <>
              <Pause className="w-3.5 h-3.5 text-accent" weight="fill" />
              <span>Pause Model</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 text-accent" weight="fill" />
              <span>Listen First</span>
            </>
          )}
        </button>
      )}
    </div>

    {/* Display Mode (Blur-to-Recite) & Recitation Pace Bar */}
    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-hairline type-micro text-inherit">
      <div className="flex flex-wrap items-center gap-1">
        <span className="font-semibold text-ink-muted mr-1">Mushaf Peek:</span>
        {(
          [
            { id: 'full', label: 'Full Text' },
            { id: 'blur', label: 'Blur Words' },
            { id: 'first_word', label: '1st Word Only' },
          ] as const
        ).map((mode) => (
          <FilterChip
            key={mode.id}
            size="sm"
            active={textDisplayMode === mode.id}
            onClick={() => onChangeDisplayMode(mode.id)}
            className="whitespace-nowrap"
          >
            {mode.label}
          </FilterChip>
        ))}
        {textDisplayMode !== 'full' && revealedWordIndices.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onResetRevealedWords}
            className="text-accent hover:underline"
          >
            Re-blur
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <span className="font-semibold text-ink-muted mr-1">Pace:</span>
        {RECITATION_PACE_OPTIONS.map((opt) => (
          <FilterChip
            key={opt.id}
            size="sm"
            title={opt.hint}
            active={recitationPace === opt.id}
            onClick={() => onChangePace(opt.id)}
            className="whitespace-nowrap"
          >
            {opt.label}
          </FilterChip>
        ))}
      </div>
    </div>

    {textDisplayMode === 'full' ? (
      <p
        dir="rtl"
        lang="ar"
        className={`font-arabic elder-arabic text-right text-ink leading-[2.15] select-text ${
          compact ? 'text-2xl sm:text-[28px]' : 'text-[28px] sm:text-[34px]'
        }`}
      >
        {target.arabic}
      </p>
    ) : (
      <div className="space-y-2">
        <div
          dir="rtl"
          lang="ar"
          className={`font-arabic elder-arabic text-right leading-[2.2] flex flex-wrap gap-x-2.5 gap-y-1.5 ${
            compact ? 'text-2xl sm:text-[28px]' : 'text-[28px] sm:text-[34px]'
          }`}
        >
          {target.arabic
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .map((word, idx) => {
              const isVisible =
                (textDisplayMode === 'first_word' && idx === 0) ||
                revealedWordIndices.includes(idx);
              return (
                <button
                  key={`${idx}_${word}`}
                  type="button"
                  onClick={() => onToggleWordReveal(idx)}
                  title={isVisible ? 'Tap to blur word' : 'Tap to peek word'}
                  className={`px-1 rounded-[var(--ds-radius-inset)] transition-all cursor-pointer select-none ${
                    isVisible
                      ? 'text-ink'
                      : 'text-ink/50 blur-[6px] hover:blur-[3px] bg-subtle/40'
                  }`}
                >
                  {word}
                </button>
              );
            })}
        </div>
        <p className="type-micro">
          {textDisplayMode === 'first_word'
            ? 'Memory check: only the opening word is shown. Tap any blurred word to peek.'
            : 'Memory check: tap any blurred word individually to peek while reciting.'}
        </p>
      </div>
    )}

    {target.transliteration && (
      <p className="text-xs italic text-ink-muted leading-relaxed border-t border-hairline pt-3">
        {target.transliteration}
      </p>
    )}

    {target.translation && (
      <p className="text-xs sm:text-sm elder-body text-ink-muted leading-relaxed border-t border-hairline pt-3">
        {target.translation}
      </p>
    )}
  </SurfaceCard>
);
