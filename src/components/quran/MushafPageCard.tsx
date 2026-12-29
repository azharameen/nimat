import React, { useMemo } from 'react';
import { buildMushafPageBlocks, buildMushafPageMeta } from '../../services/mushafLayout';
import { getSajdahMeta, type SajdahRuleMeta } from '../../services/sajdahRegistry';
import type { AyahData, ReadingScript } from '../../types/app';
import {
  AyahRosette,
  BismillahOrnament,
  IlluminatedSurahBanner,
  Tooltip,
} from '../ui';
import {
  InteractiveArabicText,
  type ActiveWordSelection,
} from './InteractiveArabicText';
import { TranslationBlock } from './TranslationBlock';

export { TajweedWordTokens } from './TajweedText';

export interface SingleMushafPageCardProps {
  pageNumber: number;
  ayahs: AyahData[];
  script: ReadingScript;
  arabicFontClass: string;
  lineFontSize: string;
  lineHeight: number;
  translationFontSize: number;
  showTranslationInMushaf: boolean;
  showTransliteration: boolean;
  wordAudioOnTap: boolean;
  wordAudioEnabled: boolean;
  activeSelection: ActiveWordSelection | null;
  activeWordAudioUrl: string | null;
  activePlayingVerseKey: string | null;
  onSelectWord: (selection: ActiveWordSelection | null) => void;
  onStudyAyah: (ayah: AyahData) => void;
  onOpenSajdah: (sajdah: SajdahRuleMeta) => void;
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
    showTransliteration,
    wordAudioOnTap,
    wordAudioEnabled,
    activeSelection,
    activeWordAudioUrl,
    activePlayingVerseKey,
    onSelectWord,
    onStudyAyah,
    onOpenSajdah,
  }) => {
    const meta = useMemo(() => buildMushafPageMeta(pageNumber, ayahs), [pageNumber, ayahs]);
    const blocks = useMemo(() => buildMushafPageBlocks(pageNumber, ayahs), [pageNumber, ayahs]);

    return (
      <section
        data-mushaf-page={pageNumber}
        aria-label={`Madani Mushaf Page ${pageNumber}`}
        className="scroll-mt-[calc(var(--app-header-h)+16px)]"
      >
        <div className="relative overflow-hidden rounded-[var(--ds-radius-card)] bg-surface border border-hairline-strong shadow-xs">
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
            {/* Continuous Madani Mushaf Page Canvas */}
            <div
              className={`px-4 sm:px-9 md:px-11 ${
                meta.isOpeningPage ? 'py-6 sm:py-8 space-y-4' : 'py-5 sm:py-7 space-y-3'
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

                return (
                  <div
                    key={`flow-${block.surah.number}-${bIdx}`}
                    dir="rtl"
                    data-mushaf-flow={block.surah.number}
                    className={`${arabicFontClass} text-ink py-1 ${
                      block.centered ? 'text-center' : 'text-justify [text-align-last:right]'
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
                          className={`inline rounded-[var(--ds-radius-inset)] transition-colors ${
                            isPlaying ? 'bg-accent/14' : ''
                          }`}
                        >
                          <InteractiveArabicText
                            ayah={ayah}
                            script={script}
                            wordAudioOnTap={wordAudioOnTap}
                            wordAudioEnabled={wordAudioEnabled}
                            activeSelection={activeSelection}
                            activeWordAudioUrl={activeWordAudioUrl}
                            onSelectWord={onSelectWord}
                            inline
                          />
                          <span className="inline-flex items-center align-middle whitespace-nowrap mx-1 gap-1">
                            {sajdah && (
                              <Tooltip
                                content={`Sajdah al-Tilawah (${sajdah.ruling}). Tap for guidance.`}
                                className="inline"
                              >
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
                            <Tooltip content={`Study Ayah ${ayah.verseKey}`} className="inline">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onStudyAyah(ayah);
                                }}
                                aria-label={`Study Ayah ${ayah.verseKey}`}
                                className="inline-flex items-center justify-center align-middle hover:scale-105 transition-transform"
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
              })}
            </div>

            {/* Optional Below-Page Translation */}
            {showTranslationInMushaf && ayahs.length > 0 && (
              <div className="px-5 sm:px-8 py-5 border-t border-hairline bg-subtle/25 space-y-4">
                {ayahs.map((ayah) => {
                  const sajdah = getSajdahMeta(ayah.verseKey);
                  return (
                    <div key={ayah.verseKey} className="space-y-1.5">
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
                      <TranslationBlock
                        ayah={ayah}
                        fontSize={translationFontSize}
                        showTranslation
                        showTransliteration={showTransliteration}
                        compact
                      />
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
