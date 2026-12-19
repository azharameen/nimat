import React, { useLayoutEffect, useRef, useState } from 'react';
import { SpeakerHigh, X } from '@phosphor-icons/react';
import { audioController } from '../../services/audioController';
import type { AyahData, ReadingScript, WordData } from '../../types/app';
import { TajweedText } from './TajweedText';
import { Tooltip } from '../ui';

export interface ActiveWordSelection {
  verseKey: string;
  word: WordData;
}

export const WordMeaningPopover: React.FC<{
  word: WordData;
  wordText: string;
  isSpeaking: boolean;
  onClose: () => void;
}> = ({ word, wordText, isSpeaking, onClose }) => {
  const popoverRef = useRef<HTMLSpanElement | null>(null);
  const [shiftX, setShiftX] = useState(0);
  const [placeBelow, setPlaceBelow] = useState(false);

  useLayoutEffect(() => {
    const el = popoverRef.current;
    if (!el) return;

    const updatePosition = () => {
      const rect = el.getBoundingClientRect();
      const pad = 12;
      let nextShift = 0;
      if (rect.left < pad) {
        nextShift = pad - rect.left;
      } else if (rect.right > window.innerWidth - pad) {
        nextShift = window.innerWidth - pad - rect.right;
      }
      setShiftX((prev) => (Math.abs(prev - nextShift) > 1 ? prev + nextShift : prev));
      if (rect.top < 84) {
        setPlaceBelow(true);
      }
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, [word.position]);

  return (
    <span
      ref={popoverRef}
      dir="ltr"
      role="dialog"
      aria-label={`Word meaning for ${wordText}`}
      onClick={(e) => e.stopPropagation()}
      className={`absolute z-30 left-1/2 w-52 sm:w-56 max-w-[calc(100vw-24px)] rounded-[var(--ds-radius-card)] bg-elevated shadow-xl p-3 text-left font-sans leading-normal tracking-normal animate-fade-in text-xs ${
        placeBelow ? 'top-full mt-2' : 'bottom-full mb-2'
      }`}
      style={{
        fontSize: '12px',
        lineHeight: 1.45,
        transform: `translateX(calc(-50% + ${Math.round(shiftX)}px))`,
      }}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0">
          {word.transliteration && (
            <span className="block text-[11px] font-semibold text-accent truncate">
              {word.transliteration}
            </span>
          )}
          <span className="block mt-0.5 text-[13px] font-medium text-ink">
            {word.translation || 'Word meaning'}
          </span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close word details"
          className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] -mr-2 -mt-2 inline-flex items-center justify-center rounded-[var(--ds-radius-inset)] text-ink-muted hover:text-ink hover:bg-subtle shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </span>

      {word.audioUrl && (
        <button
          type="button"
          onClick={() => audioController.playWordAudio(word.audioUrl!)}
          className="mt-2.5 w-full min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-[var(--ds-radius-inset)] bg-subtle hover:bg-accent/12 text-ink hover:text-accent text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <SpeakerHigh
            className={`w-3.5 h-3.5 ${isSpeaking ? 'text-accent' : ''}`}
            weight={isSpeaking ? 'fill' : 'duotone'}
          />
          <span>{isSpeaking ? 'Playing pronunciation…' : 'Hear word'}</span>
        </button>
      )}
    </span>
  );
};

export const InteractiveArabicText: React.FC<{
  ayah: AyahData;
  script: ReadingScript;
  wordAudioOnTap: boolean;
  activeSelection: ActiveWordSelection | null;
  activeWordAudioUrl: string | null;
  onSelectWord: (selection: ActiveWordSelection | null) => void;
  inline?: boolean;
}> = ({
  ayah,
  script,
  wordAudioOnTap,
  activeSelection,
  activeWordAudioUrl,
  onSelectWord,
}) => {
  const plainFallback = script === 'indopak' ? ayah.textIndopak || ayah.textUthmani : ayah.textUthmani;

  // Preserve cross-word Tajweed ligatures when Tajweed script is active
  if (script === 'tajweed' && ayah.textTajweed) {
    return <TajweedText tajweedHtml={ayah.textTajweed} fallbackText={ayah.textUthmani} />;
  }

  const words = ayah.words;
  if (!words || words.length === 0) {
    return <>{plainFallback}</>;
  }

  const handleWordClick = (e: React.MouseEvent, word: WordData) => {
    e.stopPropagation();
    const isSame =
      activeSelection?.verseKey === ayah.verseKey &&
      activeSelection?.word.position === word.position;

    if (isSame) {
      if (wordAudioOnTap && word.audioUrl) {
        audioController.playWordAudio(word.audioUrl);
      } else {
        onSelectWord(null);
      }
      return;
    }

    onSelectWord({ verseKey: ayah.verseKey, word });
    if (wordAudioOnTap && word.audioUrl) {
      audioController.playWordAudio(word.audioUrl);
    }
  };

  return (
    <>
      {words.map((word) => {
        const isSelected =
          activeSelection?.verseKey === ayah.verseKey &&
          activeSelection?.word.position === word.position;
        const isSpeaking = Boolean(word.audioUrl && activeWordAudioUrl === word.audioUrl);
        const wordText =
          script === 'indopak'
            ? word.arabicIndopak || word.arabicUthmani
            : word.arabicUthmani;

        const wordTooltip = word.translation
          ? `${word.transliteration ? `${word.transliteration} — ` : ''}${word.translation}`
          : undefined;

        const btn = (
          <button
            type="button"
            onClick={(e) => handleWordClick(e, word)}
            className={`inline rounded-[var(--ds-radius-inset)] px-0.5 transition-colors cursor-pointer ${
              isSelected || isSpeaking
                ? 'bg-accent/18 text-accent'
                : 'hover:bg-accent/10 hover:text-accent'
            }`}
          >
            {wordText}
          </button>
        );

        return (
          <React.Fragment key={word.position}>
            <span className="relative inline-block">
              {wordTooltip ? (
                <Tooltip content={wordTooltip} side="top">
                  {btn}
                </Tooltip>
              ) : (
                btn
              )}

              {isSelected && (
                <WordMeaningPopover
                  word={word}
                  wordText={wordText}
                  isSpeaking={isSpeaking}
                  onClose={() => onSelectWord(null)}
                />
              )}
            </span>{' '}
          </React.Fragment>
        );
      })}
    </>
  );
};
