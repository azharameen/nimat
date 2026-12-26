import React, { useMemo } from 'react';
import { buildMushafPageBlocks, buildMushafPageMeta } from '../../services/mushafLayout';
import { getSajdahMeta, type SajdahRuleMeta } from '../../services/sajdahRegistry';
import { getTajweedCssVar, type TajweedToken } from '../../services/quranTextParser';
import type { AyahData, ReadingScript, WordData } from '../../types/app';
import {
  AyahRosette,
  BismillahOrnament,
  IlluminatedSurahBanner,
  SurfaceCard,
  Tooltip,
} from '../ui';
import {
  InteractiveArabicText,
  WordMeaningPopover,
  type ActiveWordSelection,
} from './InteractiveArabicText';

export const TajweedWordTokens: React.FC<{ tokens: TajweedToken[] }> = ({ tokens }) => (
  <>
    {tokens.map((token, idx) => {
      const color = getTajweedCssVar(token.category);
      if (!color) {
        return <React.Fragment key={idx}>{token.text}</React.Fragment>;
      }
      return (
        <Tooltip key={idx} content={token.ruleLabel}>
          <span style={{ color }}>{token.text}</span>
        </Tooltip>
      );
    })}
  </>
);

export interface SingleMushafPageCardProps {
  pageNumber: number;
  ayahs: AyahData[];
  script: ReadingScript;
  arabicFontClass: string;
  lineFontSize: string;
  lineHeight: number;
  translationFontSize: number;
  showTranslationInMushaf: boolean;
  wordAudioOnTap: boolean;
  activeSelection: ActiveWordSelection | null;
  activeWordAudioUrl: string | null;
  activePlayingVerseKey: string | null;
  onSelectWord: (selection: ActiveWordSelection | null) => void;
  onStudyAyah: (ayah: AyahData) => void;
  onOpenSajdah: (sajdah: SajdahRuleMeta) => void;
  onWordClick: (e: React.MouseEvent, ayah: AyahData, word: WordData) => void;
}

export const SingleMushafPageCard: React.FC<SingleMushafPageCardProps> = React.memo(
  ({
    pageNumber,
    ayahs,
    script,
    arabicFontClass,
    lineFontSize,
    lineHeight,
    translationFontSize,
    showTranslationInMushaf,
    wordAudioOnTap,
    activeSelection,
    activeWordAudioUrl,
    activePlayingVerseKey,
    onSelectWord,
    onStudyAyah,
    onOpenSajdah,
    onWordClick,
  }) => {
    const meta = useMemo(() => buildMushafPageMeta(pageNumber, ayahs), [pageNumber, ayahs]);
    const blocks = useMemo(() => buildMushafPageBlocks(pageNumber, ayahs), [pageNumber, ayahs]);
    const seenVerseMarkers = new Set<string>();

    return (
      <section
        data-mushaf-page={pageNumber}
        aria-label={`Madani Mushaf Page ${pageNumber}`}
        className="scroll-mt-[calc(var(--app-header-h)+16px)]"
      >
        <div
          className="relative overflow-hidden rounded-[var(--ds-radius-card)] bg-surface border border-hairline-strong shadow-xs"
        >
          {/* Subtle inner brass manuscript framing */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2 sm:inset-2.5 rounded-[calc(var(--ds-radius-card)-5px)] border border-gold/20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-35"
            style={{
              background:
                'radial-gradient(ellipse 75% 60% at 50% 25%, color-mix(in srgb, var(--ds-gold) 7%, transparent), transparent 72%)',
            }}
          />

          <div className="relative z-[var(--ds-z-sticky)]">
            {/* Adaptive 15-Line Madani Mushaf Page Canvas */}
            <div
              className={`px-4 sm:px-9 md:px-11 ${
                meta.isOpeningPage ? 'py-6 sm:py-8 space-y-3' : 'py-5 sm:py-7 space-y-1.5'
              }`}
            >
              {blocks.map((block, bIdx) => {
                if (block.kind === 'surahBanner') {
                  return (
                    <div
                      key={`banner-${block.surah.number}-${bIdx}`}
                      className={bIdx > 0 ? 'pt-3 pb-1' : 'pb-1'}
                    >
                      <IlluminatedSurahBanner surah={block.surah} scriptClass={arabicFontClass} />
                      {block.showBismillah && <BismillahOrnament scriptClass={arabicFontClass} />}
                    </div>
                  );
                }

                if (block.kind === 'fallbackFlow') {
                  return (
                    <div
                      key={`fallback-${block.surah.number}-${bIdx}`}
                      dir="rtl"
                      className={`${arabicFontClass} text-ink py-1 ${
                        block.centered ? 'text-center' : 'text-justify'
                      }`}
                      style={{ fontSize: lineFontSize, lineHeight }}
                    >
                      {block.ayahs.map((ayah) => {
                        const isPlaying = activePlayingVerseKey === ayah.verseKey;
                        const sajdah = getSajdahMeta(ayah.verseKey);
                        return (
                          <span
                            key={ayah.verseKey}
                            data-verse-key={ayah.verseKey}
                            className={`rounded-[var(--ds-radius-inset)] px-0.5 transition-colors ${
                              isPlaying ? 'bg-accent/14' : ''
                            }`}
                          >
                            <InteractiveArabicText
                              ayah={ayah}
                              script={script}
                              wordAudioOnTap={wordAudioOnTap}
                              activeSelection={activeSelection}
                              activeWordAudioUrl={activeWordAudioUrl}
                              onSelectWord={onSelectWord}
                              inline
                            />
                            <span className="inline-flex items-center align-middle whitespace-nowrap mx-1.5 gap-1">
                              {sajdah && (
                                <Tooltip content={`Sajdah al-Tilawah (${sajdah.ruling}). Tap for guidance.`}>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onOpenSajdah(sajdah);
                                    }}
                                    aria-label={`Sajdah al-Tilawah for ${ayah.verseKey}`}
                                    className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gold/15 text-gold hover:bg-gold/25 font-serif text-xs font-bold transition-colors align-middle shadow-xs"
                                  >
                                    ۩
                                  </button>
                                </Tooltip>
                              )}
                              <Tooltip content={`Study Ayah ${ayah.verseKey}`}>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onStudyAyah(ayah);
                                  }}
                                  aria-label={`Study Ayah ${ayah.verseKey}`}
                                  className="inline-flex align-middle hover:scale-105 transition-transform"
                                >
                                  <AyahRosette
                                    number={ayah.numberInSurah}
                                    size="sm"
                                    active={isPlaying}
                                  />
                                </button>
                              </Tooltip>
                            </span>{' '}
                          </span>
                        );
                      })}
                    </div>
                  );
                }

                // Adaptive row layout: use justify-between for single-line rows, flowing continuation for oversized lines
                const isSingleLineRow = block.segments.length <= 18;

                return (
                  <div
                    key={`line-${block.lineNumber}-${bIdx}`}
                    dir="rtl"
                    data-mushaf-line={block.lineNumber}
                    className={`flex flex-wrap items-baseline w-full ${arabicFontClass} text-ink ${
                      block.centered
                        ? 'justify-center gap-x-2.5 sm:gap-x-3.5 gap-y-1'
                        : isSingleLineRow
                          ? 'justify-between gap-x-1.5 gap-y-1'
                          : 'justify-start gap-x-2 gap-y-1 text-right'
                    }`}
                    style={{ fontSize: lineFontSize, lineHeight }}
                  >
                    {block.segments.map((segment, sIdx) => {
                      if (segment.kind === 'ayahEnd') {
                        const isPlaying = activePlayingVerseKey === segment.ayah.verseKey;
                        const attachMarker = !seenVerseMarkers.has(segment.ayah.verseKey);
                        if (attachMarker) seenVerseMarkers.add(segment.ayah.verseKey);
                        const sajdah = getSajdahMeta(segment.ayah.verseKey);

                        return (
                          <span
                            key={`end-${segment.ayah.verseKey}-${sIdx}`}
                            className="inline-flex items-center align-middle whitespace-nowrap mx-0.5 gap-1 shrink-0"
                          >
                            {sajdah && (
                              <Tooltip content={`Sajdah al-Tilawah (${sajdah.ruling}). Tap for guidance.`}>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenSajdah(sajdah);
                                  }}
                                  aria-label={`Sajdah al-Tilawah for ${segment.ayah.verseKey}`}
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gold/15 text-gold hover:bg-gold/25 font-serif text-xs font-bold transition-colors align-middle shadow-xs"
                                >
                                  ۩
                                </button>
                              </Tooltip>
                            )}
                            <Tooltip content={`Study Ayah ${segment.ayah.verseKey}`}>
                              <button
                                type="button"
                                data-verse-key={attachMarker ? segment.ayah.verseKey : undefined}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onStudyAyah(segment.ayah);
                                }}
                                aria-label={`Study Ayah ${segment.ayah.verseKey}`}
                                className="inline-flex items-center justify-center align-middle hover:scale-105 transition-transform"
                              >
                                <AyahRosette
                                  number={segment.ayah.numberInSurah}
                                  size="sm"
                                  active={isPlaying}
                                />
                              </button>
                            </Tooltip>
                          </span>
                        );
                      }

                      const { ayah, word, tajweedTokens } = segment;
                      const isPlayingAyah = activePlayingVerseKey === ayah.verseKey;
                      const isSelected =
                        activeSelection?.verseKey === ayah.verseKey &&
                        activeSelection?.word.position === word.position;
                      const isSpeaking = Boolean(
                        word.audioUrl && activeWordAudioUrl === word.audioUrl,
                      );
                      const wordText =
                        script === 'indopak'
                          ? word.arabicIndopak || word.arabicUthmani
                          : word.arabicUthmani;

                      const attachMarker = !seenVerseMarkers.has(ayah.verseKey);
                      if (attachMarker) seenVerseMarkers.add(ayah.verseKey);

                      return (
                        <span
                          key={`w-${ayah.verseKey}-${word.position}`}
                          data-verse-key={attachMarker ? ayah.verseKey : undefined}
                          className={`relative inline-block rounded-[var(--ds-radius-inset)] transition-colors ${
                            isPlayingAyah ? 'bg-accent/10' : ''
                          }`}
                        >
                          {(() => {
                            const wordTooltip = word.translation ? `${word.transliteration ? `${word.transliteration} — ` : ''}${word.translation}` : undefined;
                            const wordBtn = (
                              <button
                                type="button"
                                onClick={(e) => onWordClick(e, ayah, word)}
                                className={`inline rounded-[var(--ds-radius-inset)] px-0.5 transition-colors cursor-pointer ${
                                  isSelected || isSpeaking
                                    ? 'bg-accent/20 text-accent'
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
                            return wordTooltip ? (
                              <Tooltip content={wordTooltip} side="top">
                                {wordBtn}
                              </Tooltip>
                            ) : (
                              wordBtn
                            );
                          })()}

                          {isSelected && (
                            <WordMeaningPopover
                              word={word}
                              wordText={wordText}
                              isSpeaking={isSpeaking}
                              onClose={() => onSelectWord(null)}
                            />
                          )}
                        </span>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Optional Below-Page Translation */}
            {showTranslationInMushaf && ayahs.length > 0 && (
              <div className="px-5 sm:px-8 py-5 border-t border-hairline bg-subtle/25 space-y-4">
                {ayahs.map((ayah) => {
                  const sajdah = getSajdahMeta(ayah.verseKey);
                  return (
                    <div key={ayah.verseKey} className="space-y-1">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onStudyAyah(ayah)}
                          className="text-xs font-semibold tabular-nums text-accent hover:underline"
                        >
                          {ayah.verseKey}
                        </button>
                        {sajdah && (
                          <button
                            type="button"
                            onClick={() => onOpenSajdah(sajdah)}
                            className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-[28px] px-2.5 py-0.5 rounded-[var(--ds-radius-inset)] bg-gold/15 text-gold type-micro font-semibold hover:bg-gold/25"
                          >
                            <span>۩</span>
                            <span>Sajdah</span>
                          </button>
                        )}
                      </div>
                      {ayah.translations && ayah.translations.length > 1 ? (
                        <div className="space-y-2">
                          {ayah.translations.map((tr) => (
                            <div key={tr.resourceId}>
                              <p
                                className="text-ink-muted leading-relaxed max-w-[70ch]"
                                style={{ fontSize: `${translationFontSize}px` }}
                              >
                                {tr.plainText}
                              </p>
                              <p className="type-micro text-ink-muted/75 mt-0.5">{tr.name}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p
                          className="text-ink-muted leading-relaxed max-w-[70ch]"
                          style={{ fontSize: `${translationFontSize}px` }}
                        >
                          {ayah.translation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  },
);

SingleMushafPageCard.displayName = 'SingleMushafPageCard';
