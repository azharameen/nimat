import React, { useMemo, useRef } from 'react';
import { SpeakerHigh, X } from '@phosphor-icons/react';
import { audioController } from '../../services/audioController';
import { alignTajweedTokensToWords } from '../../services/quranTextParser';
import type { AyahData, ReadingScript, WordData } from '../../types/app';
import { TajweedText, TajweedWordTokens } from './TajweedText';
import { Button, IconButton, PopoverSurface, Tooltip } from '../ui';

export interface ActiveWordSelection {
  verseKey: string;
  word: WordData;
}

export const WordMeaningPopover: React.FC<{
  word: WordData;
  wordText: string;
  isSpeaking: boolean;
  wordAudioEnabled?: boolean;
  onClose: () => void;
  anchorRef?: React.RefObject<HTMLElement | null>;
}> = ({ word, wordText, isSpeaking, wordAudioEnabled = true, onClose, anchorRef }) => {
  const fallbackRef = useRef<HTMLElement | null>(null);
  const resolvedAnchor = anchorRef ?? fallbackRef;

  return (
    <PopoverSurface
      open
      onClose={onClose}
      anchorRef={resolvedAnchor}
      title={`Word meaning for ${wordText}`}
      forcePopover
      minWidth={208}
      maxWidthClass="w-52 sm:w-56 max-w-[calc(100vw-24px)]"
      maxHeightCap={260}
      className="p-3 text-left font-sans leading-normal tracking-normal text-xs"
    >
      <div dir="ltr" onClick={(e) => e.stopPropagation()} className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {word.transliteration && (
              <p className="type-micro font-semibold text-accent truncate">
                {word.transliteration}
              </p>
            )}
            <p className="mt-0.5 text-[13px] font-medium text-ink">
              {word.translation || 'Word meaning'}
            </p>
          </div>
          <IconButton
            aria-label="Close word details"
            onClick={onClose}
            className="shrink-0 -mr-1 -mt-1 !w-7 !h-7 !min-w-[28px] !min-h-[28px]"
          >
            <X className="w-3.5 h-3.5" />
          </IconButton>
        </div>

        {wordAudioEnabled && word.audioUrl && (
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            onClick={() => audioController.playWordAudio(word.audioUrl!)}
            className="type-micro text-inherit"
          >
            <SpeakerHigh
              className={`w-3.5 h-3.5 ${isSpeaking ? 'text-accent' : ''}`}
              weight={isSpeaking ? 'fill' : 'duotone'}
            />
            <span>{isSpeaking ? 'Playing pronunciation…' : 'Hear word'}</span>
          </Button>
        )}
      </div>
    </PopoverSurface>
  );
};

export const InteractiveArabicText: React.FC<{
  ayah: AyahData;
  script: ReadingScript;
  wordAudioOnTap: boolean;
  wordAudioEnabled?: boolean;
  activeSelection: ActiveWordSelection | null;
  activeWordAudioUrl: string | null;
  onSelectWord: (selection: ActiveWordSelection | null) => void;
  inline?: boolean;
}> = ({
  ayah,
  script,
  wordAudioOnTap,
  wordAudioEnabled = true,
  activeSelection,
  activeWordAudioUrl,
  onSelectWord,
}) => {
  const activeWordButtonRef = useRef<HTMLButtonElement | null>(null);
  const plainFallback = script === 'indopak' ? ayah.textIndopak || ayah.textUthmani : ayah.textUthmani;
  const words = ayah.words;

  const alignedTajweed = useMemo(
    () =>
      script === 'tajweed' && ayah.textTajweed
        ? alignTajweedTokensToWords(ayah.textTajweed, words)
        : null,
    [script, ayah.textTajweed, words],
  );

  // Fallback to continuous TajweedText when word metadata is unavailable or cannot align
  if (script === 'tajweed' && ayah.textTajweed && (!words || words.length === 0 || !alignedTajweed)) {
    return <TajweedText tajweedHtml={ayah.textTajweed} fallbackText={ayah.textUthmani} />;
  }

  if (!words || words.length === 0) {
    return <>{plainFallback}</>;
  }

  const handleWordClick = (e: React.MouseEvent<HTMLButtonElement>, word: WordData) => {
    e.stopPropagation();
    const isSame =
      activeSelection?.verseKey === ayah.verseKey &&
      activeSelection?.word.position === word.position;

    if (isSame) {
      if (wordAudioEnabled && wordAudioOnTap && word.audioUrl) {
        audioController.playWordAudio(word.audioUrl);
      } else {
        onSelectWord(null);
      }
      return;
    }

    activeWordButtonRef.current = e.currentTarget;
    onSelectWord({ verseKey: ayah.verseKey, word });
    if (wordAudioEnabled && wordAudioOnTap && word.audioUrl) {
      audioController.playWordAudio(word.audioUrl);
    }
  };

  return (
    <>
      {words.map((word, idx) => {
        const isSelected =
          activeSelection?.verseKey === ayah.verseKey &&
          activeSelection?.word.position === word.position;
        const isSpeaking = Boolean(
          wordAudioEnabled && word.audioUrl && activeWordAudioUrl === word.audioUrl,
        );
        const wordText =
          script === 'indopak'
            ? word.arabicIndopak || word.arabicUthmani
            : word.arabicUthmani;
        const tajweedTokens = alignedTajweed?.[idx];

        const wordTooltip = word.translation
          ? `${word.transliteration ? `${word.transliteration} — ` : ''}${word.translation}`
          : undefined;

        const btn = (
          <button
            ref={isSelected ? activeWordButtonRef : undefined}
            type="button"
            onClick={(e) => handleWordClick(e, word)}
            className={`inline rounded-[var(--ds-radius-inset)] px-0.5 transition-colors cursor-pointer ${
              isSelected || isSpeaking
                ? 'bg-accent/18 text-accent'
                : 'hover:bg-accent/10 hover:text-accent'
            }`}
          >
            {script === 'tajweed' && tajweedTokens && tajweedTokens.length > 0 ? (
              <TajweedWordTokens tokens={tajweedTokens} />
            ) : (
              wordText
            )}
          </button>
        );

        return (
          <React.Fragment key={word.position}>
            <span className="relative inline">
              {wordTooltip ? (
                <Tooltip content={wordTooltip} side="top" className="inline">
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
                  wordAudioEnabled={wordAudioEnabled}
                  anchorRef={activeWordButtonRef}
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
