import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpenText, CaretLeft, CaretRight } from '@phosphor-icons/react';
import { useOptionalChrome } from '../../context/ChromeContext';
import { getJuzForMushafPage, getSurahStartPage, JUZ_METADATA, SURAHS } from '../../data/surahs';
import { audioController } from '../../services/audioController';
import { buildMushafPageBlocks, buildMushafPageMeta } from '../../services/mushafLayout';
import {
  getSajdahMeta,
  SAJDAH_REGISTRY,
  type SajdahRuleMeta,
} from '../../services/sajdahRegistry';
import { getTajweedCssVar, type TajweedToken } from '../../services/quranTextParser';
import type { AyahData, QuranBrowseMode, ReadingScript, WordData } from '../../types/app';
import {
  AyahRosette,
  BismillahOrnament,
  Button,
  IlluminatedSurahBanner,
  SurfaceCard,
  Tooltip,
} from '../ui';
import {
  InteractiveArabicText,
  WordMeaningPopover,
  type ActiveWordSelection,
} from './InteractiveArabicText';

const INITIAL_PAGE_WINDOW = 5;
const PAGE_WINDOW_STEP = 4;

interface MushafPageBucket {
  pageNumber: number;
  ayahs: AyahData[];
}

export interface MushafBookViewProps {
  ayahs: AyahData[];
  browseMode: QuranBrowseMode;
  targetPageNumber?: number | null;
  hasAudioDock: boolean;
  chromeHidden: boolean;
  script: ReadingScript;
  arabicFontSize: number;
  translationFontSize: number;
  showTranslationInMushaf: boolean;
  wordAudioOnTap: boolean;
  activeSelection: ActiveWordSelection | null;
  activeWordAudioUrl: string | null;
  activePlayingVerseKey: string | null;
  onSelectWord: (selection: ActiveWordSelection | null) => void;
  onStudyAyah: (ayah: AyahData) => void;
  onOpenSajdah: (sajdah: SajdahRuleMeta) => void;
  onOpenSurahInfo: (surahNumber: number) => void;
  onJumpToPage: (page: number) => void;
  onSelectSurah: (surahNumber: number, ayahNumber?: number) => void;
  onSelectJuz: (juzNumber: number) => void;
  onVisiblePageChange?: (pageNumber: number) => void;
}

const TajweedWordTokens: React.FC<{ tokens: TajweedToken[] }> = ({ tokens }) => (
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

interface SingleMushafPageCardProps {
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

const SingleMushafPageCard: React.FC<SingleMushafPageCardProps> = React.memo(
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
        <SurfaceCard
          padding="none"
          className="relative overflow-hidden border-hairline-strong"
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

          <div className="relative z-10">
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
                            const wordTooltip = word.translation ? `${word.transliteration ? `${word.transliteration} — ` : ""}${word.translation}` : undefined;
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
                            className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-[28px] px-2.5 py-0.5 rounded-[var(--ds-radius-inset)] bg-gold/15 text-gold text-[11px] font-semibold hover:bg-gold/25"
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
                              <p className="text-[11px] text-ink-muted/75 mt-0.5">{tr.name}</p>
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
        </SurfaceCard>
      </section>
    );
  },
);

SingleMushafPageCard.displayName = 'SingleMushafPageCard';

export const MushafBookView: React.FC<MushafBookViewProps> = ({
  ayahs,
  browseMode,
  targetPageNumber,
  hasAudioDock,
  chromeHidden,
  script,
  arabicFontSize,
  translationFontSize,
  showTranslationInMushaf,
  wordAudioOnTap,
  activeSelection,
  activeWordAudioUrl,
  activePlayingVerseKey,
  onSelectWord,
  onStudyAyah,
  onOpenSajdah,
  onOpenSurahInfo,
  onJumpToPage,
  onSelectSurah,
  onSelectJuz,
  onVisiblePageChange,
}) => {
  const pages = useMemo<MushafPageBucket[]>(() => {
    if (ayahs.length === 0) return [];
    const buckets: MushafPageBucket[] = [];
    const fallbackPage =
      browseMode.kind === 'surah'
        ? getSurahStartPage(browseMode.surahNumber)
        : browseMode.kind === 'juz'
          ? JUZ_METADATA[browseMode.juzNumber - 1]?.startPage ?? 1
          : browseMode.pageNumber;

    for (const ayah of ayahs) {
      const pNum =
        ayah.page && ayah.page >= 1
          ? ayah.page
          : ayah.surahNumber
            ? getSurahStartPage(ayah.surahNumber)
            : fallbackPage;
      const last = buckets[buckets.length - 1];
      if (last && last.pageNumber === pNum) {
        last.ayahs.push(ayah);
      } else {
        buckets.push({ pageNumber: pNum, ayahs: [ayah] });
      }
    }
    return buckets;
  }, [ayahs, browseMode]);

  const computeWindowForTarget = (targetPage: number | null | undefined, list: MushafPageBucket[]) => {
    if (list.length === 0) return { start: 0, end: 0 };
    const idx = targetPage ? list.findIndex((p) => p.pageNumber === targetPage) : 0;
    const anchor = idx >= 0 ? Math.max(0, idx - 1) : 0;
    return {
      start: anchor,
      end: Math.min(list.length, anchor + INITIAL_PAGE_WINDOW),
    };
  };

  const datasetSignature = useMemo(() => {
    const firstKey = ayahs[0]?.verseKey ?? 'empty';
    const lastKey = ayahs[ayahs.length - 1]?.verseKey ?? 'empty';
    return `${firstKey}-${lastKey}-${pages.length}`;
  }, [ayahs, pages.length]);

  const [windowRange, setWindowRange] = useState<{ start: number; end: number }>(() =>
    computeWindowForTarget(targetPageNumber, pages),
  );
  const [activeVisiblePage, setActiveVisiblePage] = useState<number>(
    () => targetPageNumber ?? pages[0]?.pageNumber ?? 1,
  );
  const [jumpOpen, setJumpOpen] = useState(false);
  const [sajdahHintOpen, setSajdahHintOpen] = useState(false);
  const [jumpValue, setJumpValue] = useState(() => String(targetPageNumber ?? pages[0]?.pageNumber ?? 1));
  const [swipeHint, setSwipeHint] = useState<{
    direction: 'next' | 'prev';
    targetPage: number;
    ready: boolean;
  } | null>(null);

  const topSentinelRef = useRef<HTMLDivElement | null>(null);
  const bottomSentinelRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const jumpInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (jumpOpen) {
      const raf = window.requestAnimationFrame(() => {
        jumpInputRef.current?.focus({ preventScroll: true });
      });
      return () => window.cancelAnimationFrame(raf);
    }
    return undefined;
  }, [jumpOpen]);
  const lastReportedPageRef = useRef<number | null>(null);
  const swipeStateRef = useRef<{
    startX: number;
    startY: number;
    lastX: number;
    startTime: number;
    locked: 'pending' | 'horizontal' | 'vertical';
  } | null>(null);

  useEffect(() => {
    const nextRange = computeWindowForTarget(targetPageNumber, pages);
    setWindowRange(nextRange);
    const initialPage = targetPageNumber ?? pages[0]?.pageNumber ?? 1;
    setActiveVisiblePage(initialPage);
    setJumpValue(String(initialPage));
    setJumpOpen(false);
    setSajdahHintOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datasetSignature]);

  useEffect(() => {
    if (!targetPageNumber || pages.length === 0) return;
    const idx = pages.findIndex((p) => p.pageNumber === targetPageNumber);
    if (idx < 0) return;
    setWindowRange((prev) => {
      if (idx >= prev.start && idx < prev.end) return prev;
      return {
        start: Math.min(prev.start, Math.max(0, idx - 1)),
        end: Math.max(prev.end, Math.min(pages.length, idx + 3)),
      };
    });
    setActiveVisiblePage(targetPageNumber);
  }, [targetPageNumber, pages]);

  useEffect(() => {
    if (!activePlayingVerseKey || pages.length === 0) return;
    const idx = pages.findIndex((p) =>
      p.ayahs.some((a) => a.verseKey === activePlayingVerseKey),
    );
    if (idx < 0) return;
    setWindowRange((prev) => {
      if (idx >= prev.start && idx < prev.end) return prev;
      return {
        start: Math.min(prev.start, Math.max(0, idx - 1)),
        end: Math.max(prev.end, Math.min(pages.length, idx + 3)),
      };
    });
  }, [activePlayingVerseKey, pages]);

  useEffect(() => {
    const bottomEl = bottomSentinelRef.current;
    if (!bottomEl || windowRange.end >= pages.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setWindowRange((prev) =>
            prev.end >= pages.length
              ? prev
              : { ...prev, end: Math.min(pages.length, prev.end + PAGE_WINDOW_STEP) },
          );
        }
      },
      { rootMargin: '720px 0px' },
    );
    observer.observe(bottomEl);
    return () => observer.disconnect();
  }, [windowRange.end, pages.length]);

  useEffect(() => {
    const topEl = topSentinelRef.current;
    if (!topEl || windowRange.start <= 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setWindowRange((prev) =>
            prev.start <= 0
              ? prev
              : { ...prev, start: Math.max(0, prev.start - PAGE_WINDOW_STEP) },
          );
        }
      },
      { rootMargin: '520px 0px' },
    );
    observer.observe(topEl);
    return () => observer.disconnect();
  }, [windowRange.start]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const pageEls = root.querySelectorAll<HTMLElement>('[data-mushaf-page]');
    if (pageEls.length === 0) return;

    const visibilityMap = new Map<number, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const pNum = Number((entry.target as HTMLElement).dataset.mushafPage);
          if (!Number.isFinite(pNum)) continue;
          if (entry.isIntersecting) {
            visibilityMap.set(pNum, entry.intersectionRatio);
          } else {
            visibilityMap.delete(pNum);
          }
        }
        if (visibilityMap.size === 0) return;
        let bestPage = activeVisiblePage;
        let bestRatio = -1;
        visibilityMap.forEach((ratio, pNum) => {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestPage = pNum;
          }
        });
        setActiveVisiblePage((prev) => (prev === bestPage ? prev : bestPage));
      },
      {
        rootMargin: '-18% 0px -42% 0px',
        threshold: [0.05, 0.25, 0.5, 0.75],
      },
    );

    pageEls.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [windowRange.start, windowRange.end, pages]);

  useEffect(() => {
    if (lastReportedPageRef.current === activeVisiblePage) return;
    lastReportedPageRef.current = activeVisiblePage;
    onVisiblePageChange?.(activeVisiblePage);
  }, [activeVisiblePage, onVisiblePageChange]);

  useEffect(() => {
    if (!jumpOpen && !sajdahHintOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setJumpOpen(false);
        setSajdahHintOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setJumpOpen(false);
        setSajdahHintOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [jumpOpen, sajdahHintOpen]);

  const arabicFontClass = script === 'indopak' ? 'font-indopak' : 'font-uthmani';
  const minLineFont = Math.min(22, arabicFontSize);
  const lineFontSize = `clamp(${minLineFont}px, 4.8vw, ${arabicFontSize}px)`;
  const lineHeight = script === 'indopak' ? 2.35 : 1.98;

  // Adaptive container width scaling proportionally with arabicFontSize
  const adaptiveMaxWidth = Math.round(620 + ((arabicFontSize - 24) / 22) * 320);

  const handleWordClick = (e: React.MouseEvent, ayah: AyahData, word: WordData) => {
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

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(jumpValue);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 604) {
      setJumpOpen(false);
      onJumpToPage(parsed);
    }
  };

  const visiblePages = useMemo(
    () => pages.slice(windowRange.start, windowRange.end),
    [pages, windowRange.start, windowRange.end],
  );

  const activePageBucket = useMemo(
    () => pages.find((p) => p.pageNumber === activeVisiblePage) ?? pages[0] ?? null,
    [activeVisiblePage, pages],
  );

  const activePageMeta = useMemo(() => {
    if (activePageBucket) {
      return buildMushafPageMeta(activeVisiblePage, activePageBucket.ayahs);
    }
    const fallbackSurah =
      browseMode.kind === 'surah'
        ? SURAHS.find((s) => s.number === browseMode.surahNumber) ?? SURAHS[0]
        : SURAHS[0];
    return {
      pageNumber: activeVisiblePage,
      juzNumber: getJuzForMushafPage(activeVisiblePage),
      hizbNumber: undefined,
      surahNames: [fallbackSurah.englishName],
      primarySurah: fallbackSurah,
      isOpeningPage: activeVisiblePage <= 2,
    };
  }, [activePageBucket, activeVisiblePage, browseMode]);

  const activePageSajdahs = useMemo(() => {
    if (!activePageBucket) return [] as SajdahRuleMeta[];
    const list: SajdahRuleMeta[] = [];
    for (const ayah of activePageBucket.ayahs) {
      const sajdah = getSajdahMeta(ayah.verseKey);
      if (sajdah) list.push(sajdah);
    }
    return list;
  }, [activePageBucket]);

  const prevSurahMeta =
    browseMode.kind === 'surah' && browseMode.surahNumber > 1
      ? SURAHS.find((s) => s.number === browseMode.surahNumber - 1)
      : null;
  const nextSurahMeta =
    browseMode.kind === 'surah' && browseMode.surahNumber < 114
      ? SURAHS.find((s) => s.number === browseMode.surahNumber + 1)
      : null;

  const prevJuzMeta =
    browseMode.kind === 'juz' && browseMode.juzNumber > 1
      ? JUZ_METADATA[browseMode.juzNumber - 2]
      : null;
  const nextJuzMeta =
    browseMode.kind === 'juz' && browseMode.juzNumber < 30
      ? JUZ_METADATA[browseMode.juzNumber]
      : null;

  const { setHasFloatingReaderBar } = useOptionalChrome();
  const hasVisiblePages = pages.length > 0;

  useEffect(() => {
    setHasFloatingReaderBar(hasVisiblePages);
    return () => setHasFloatingReaderBar(false);
  }, [hasVisiblePages, setHasFloatingReaderBar]);

  const badgeBottomClass = hasAudioDock
    ? chromeHidden
      ? 'bottom-24 md:bottom-20'
      : 'bottom-36 md:bottom-20'
    : chromeHidden
      ? 'bottom-5 md:bottom-5'
      : 'bottom-[calc(var(--mobile-nav-h)+14px)] md:bottom-5';

  const handleMushafTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1 || pages.length === 0) {
      swipeStateRef.current = null;
      return;
    }
    const touch = e.touches[0];
    // Preserve iOS Safari / Android Chrome system edge-back gestures
    if (touch.clientX < 24 || touch.clientX > window.innerWidth - 24) {
      swipeStateRef.current = null;
      return;
    }
    // Don't hijack taps inside interactive controls or active text selection
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button, input, textarea, select, a, [role="button"]')) {
      swipeStateRef.current = null;
      return;
    }
    if (typeof window !== 'undefined' && window.getSelection()?.toString()) {
      swipeStateRef.current = null;
      return;
    }

    swipeStateRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      lastX: touch.clientX,
      startTime: performance.now(),
      locked: 'pending',
    };
  };

  const handleMushafTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const state = swipeStateRef.current;
    if (!state || e.touches.length !== 1) return;
    if (state.locked === 'vertical') return;

    const touch = e.touches[0];
    const dx = touch.clientX - state.startX;
    const dy = touch.clientY - state.startY;
    state.lastX = touch.clientX;

    if (state.locked === 'pending') {
      if (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx) * 0.9) {
        state.locked = 'vertical';
        return;
      }
      if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.45) {
        state.locked = 'horizontal';
      } else {
        return;
      }
    }

    // Authentic RTL Mushaf book direction: swipe right turns forward (next page), swipe left turns back
    const direction: 'next' | 'prev' = dx > 0 ? 'next' : 'prev';
    const targetPage =
      direction === 'next'
        ? Math.min(604, activeVisiblePage + 1)
        : Math.max(1, activeVisiblePage - 1);

    if (targetPage === activeVisiblePage) {
      setSwipeHint(null);
      return;
    }

    const ready = Math.abs(dx) >= 64;
    setSwipeHint((prev) =>
      prev &&
      prev.direction === direction &&
      prev.targetPage === targetPage &&
      prev.ready === ready
        ? prev
        : { direction, targetPage, ready },
    );
  };

  const handleMushafTouchEnd = () => {
    const state = swipeStateRef.current;
    swipeStateRef.current = null;
    setSwipeHint(null);
    if (!state || state.locked !== 'horizontal') return;

    const dx = state.lastX - state.startX;
    const elapsed = performance.now() - state.startTime;
    const committed = Math.abs(dx) >= 64 || (Math.abs(dx) >= 40 && elapsed <= 260);
    if (!committed) return;

    const direction: 'next' | 'prev' = dx > 0 ? 'next' : 'prev';
    const targetPage =
      direction === 'next'
        ? Math.min(604, activeVisiblePage + 1)
        : Math.max(1, activeVisiblePage - 1);

    if (targetPage === activeVisiblePage) return;

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(8);
      } catch {
        // Ignore on browsers without haptics
      }
    }
    onJumpToPage(targetPage);
  };

  const handleMushafTouchCancel = () => {
    swipeStateRef.current = null;
    setSwipeHint(null);
  };

  return (
    <div
      ref={containerRef}
      className="mx-auto relative transition-[max-width] duration-200"
      style={{ maxWidth: `${adaptiveMaxWidth}px` }}
    >
      {/* Live RTL Horizontal Swipe Page-Turn Feedback Pill */}
      {swipeHint && (
        <div
          aria-live="polite"
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 top-[calc(var(--app-header-h)+14px)] z-30 px-3.5 py-2 rounded-[var(--ds-radius-control)] border shadow-lg backdrop-blur-md inline-flex items-center gap-2 text-xs font-semibold tabular-nums transition-colors ${
            swipeHint.ready
              ? 'bg-accent text-accent-ink border-accent'
              : 'bg-surface/95 text-ink border-hairline-strong'
          }`}
        >
          {swipeHint.direction === 'prev' && <CaretLeft className="w-3.5 h-3.5" weight="bold" />}
          <span>
            {swipeHint.direction === 'next' ? 'Next' : 'Previous'} · Page {swipeHint.targetPage}
          </span>
          {swipeHint.direction === 'next' && <CaretRight className="w-3.5 h-3.5" weight="bold" />}
        </div>
      )}

      {/* Top Progressive Sentinel */}
      {windowRange.start > 0 && (
        <div ref={topSentinelRef} className="pb-4 flex justify-center">
          <button
            type="button"
            onClick={() =>
              setWindowRange((prev) => ({
                ...prev,
                start: Math.max(0, prev.start - PAGE_WINDOW_STEP),
              }))
            }
            className="text-xs font-medium text-accent hover:underline py-2 px-3 tabular-nums"
          >
            Load earlier pages ({pages[0]?.pageNumber}–{pages[windowRange.start - 1]?.pageNumber})
          </button>
        </div>
      )}

      {/* Continuous Adaptive Mushaf Pages Stream */}
      <div
        className="space-y-5 sm:space-y-6 touch-pan-y"
        onTouchStart={handleMushafTouchStart}
        onTouchMove={handleMushafTouchMove}
        onTouchEnd={handleMushafTouchEnd}
        onTouchCancel={handleMushafTouchCancel}
      >
        {visiblePages.map((bucket) => (
          <SingleMushafPageCard
            key={bucket.pageNumber}
            pageNumber={bucket.pageNumber}
            ayahs={bucket.ayahs}
            script={script}
            arabicFontClass={arabicFontClass}
            lineFontSize={lineFontSize}
            lineHeight={lineHeight}
            translationFontSize={translationFontSize}
            showTranslationInMushaf={showTranslationInMushaf}
            wordAudioOnTap={wordAudioOnTap}
            activeSelection={activeSelection}
            activeWordAudioUrl={activeWordAudioUrl}
            activePlayingVerseKey={activePlayingVerseKey}
            onSelectWord={onSelectWord}
            onStudyAyah={onStudyAyah}
            onOpenSajdah={onOpenSajdah}
            onWordClick={handleWordClick}
          />
        ))}
      </div>

      {/* Bottom Progressive Scroll Sentinel */}
      {windowRange.end < pages.length && (
        <div
          ref={bottomSentinelRef}
          className="pt-5 pb-2 flex items-center justify-center text-xs text-ink-muted tabular-nums"
        >
          <span>
            Loading next Mushaf pages ({pages[windowRange.end]?.pageNumber}–
            {pages[Math.min(pages.length - 1, windowRange.end + PAGE_WINDOW_STEP - 1)]?.pageNumber})…
          </span>
        </div>
      )}

      {/* Natural End-of-Section Surah / Juz Continuation */}
      {windowRange.end >= pages.length && pages.length > 0 && (
        <div className="mt-6 pt-5 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {browseMode.kind === 'surah' && (
            <>
              <div>
                {prevSurahMeta && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onSelectSurah(prevSurahMeta.number, 1)}
                  >
                    <CaretLeft className="w-4 h-4" />
                    <span className="tabular-nums">
                      {prevSurahMeta.number}. {prevSurahMeta.englishName}
                    </span>
                  </Button>
                )}
              </div>
              <div>
                {nextSurahMeta && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onSelectSurah(nextSurahMeta.number, 1)}
                  >
                    <span className="tabular-nums">
                      Continue to {nextSurahMeta.number}. {nextSurahMeta.englishName} (p.
                      {getSurahStartPage(nextSurahMeta.number)})
                    </span>
                    <CaretRight className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </>
          )}

          {browseMode.kind === 'juz' && (
            <>
              <div>
                {prevJuzMeta && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onSelectJuz(prevJuzMeta.number)}
                  >
                    <CaretLeft className="w-4 h-4" />
                    <span className="tabular-nums">Juz {prevJuzMeta.number}</span>
                  </Button>
                )}
              </div>
              <div>
                {nextJuzMeta && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onSelectJuz(nextJuzMeta.number)}
                  >
                    <span className="tabular-nums">
                      Continue to Juz {nextJuzMeta.number} (p.{nextJuzMeta.startPage})
                    </span>
                    <CaretRight className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Floating Mushaf Navigation Bar: Left Surah Pill + Right Page/Juz/Hizb & Sajdah Guidance Pill */}
      {pages.length > 0 && (
        <div
          className={`sticky ${badgeBottomClass} z-[21] mt-4 flex flex-wrap items-center justify-center sm:justify-between gap-1.5 sm:gap-2 pointer-events-none transition-[bottom] duration-200`}
        >
          {/* Left Floating Surah Pill — opens Surah Info drawer for the visible Surah */}
          <Tooltip
            content={`View info & revelation context for ${activePageMeta.primarySurah.englishName}`}
            side="top"
          >
            <button
              type="button"
              onClick={() => onOpenSurahInfo(activePageMeta.primarySurah.number)}
              aria-label={`Current Surah ${activePageMeta.primarySurah.englishName}. Click for Surah info.`}
              className="pointer-events-auto min-h-[44px] sm:min-h-[38px] max-w-full px-3.5 py-1.5 rounded-[var(--ds-radius-control)] bg-surface/95 backdrop-blur-md shadow-lg hover:text-accent inline-flex items-center gap-1.5 text-[11px] sm:text-xs text-ink transition-colors"
            >
              <span className="font-semibold truncate max-w-[125px] sm:max-w-[190px]">
                {activePageMeta.primarySurah.englishName}
              </span>
              <span
                dir="rtl"
                className="hidden sm:inline font-uthmani text-sm text-accent leading-none shrink-0"
              >
                {activePageMeta.primarySurah.arabicName}
              </span>
              {activePageMeta.surahNames.length > 1 && (
                <span className="text-[10px] font-medium text-ink-muted shrink-0 tabular-nums">
                  +{activePageMeta.surahNames.length - 1}
                </span>
              )}
            </button>
          </Tooltip>

          {/* Right Floating Page, Juz, Hizb & Sajdah Guidance Toolbar */}
          <div ref={popoverRef} className="relative pointer-events-auto">
            {jumpOpen && (
              <div className="absolute bottom-full right-0 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 mb-2 w-64 rounded-[var(--ds-radius-card)] bg-surface shadow-xl p-3 animate-fade-in">
                <form onSubmit={handleJumpSubmit} className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-ink-muted">
                    <span className="font-medium text-ink">Go to Mushaf Page</span>
                    <span className="tabular-nums">1 – 604</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      ref={jumpInputRef}
                      type="number"
                      min={1}
                      max={604}
                      value={jumpValue}
                      onChange={(e) => setJumpValue(e.target.value)}
                      aria-label="Enter Mushaf page number 1 to 604"
                      className="flex-1 min-w-0 min-h-[44px] sm:min-h-[38px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-canvas px-2.5 text-center text-xs font-semibold tabular-nums text-ink focus:outline-none focus:border-accent"
                    />
                    <Button type="submit" variant="primary" size="sm">
                      Go
                    </Button>
                  </div>
                </form>
              </div>
            )}

            {sajdahHintOpen && (
              <div className="absolute bottom-full right-0 mb-2 w-72 sm:w-80 rounded-[var(--ds-radius-card)] bg-surface shadow-xl p-3.5 space-y-2.5 animate-fade-in">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-hairline">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gold/15 text-gold font-serif text-xs font-bold shrink-0">
                      ۩
                    </span>
                    <p className="text-xs font-semibold text-ink">Sajdah &amp; Mushaf Guide</p>
                  </div>
                  <span className="text-[10px] font-medium text-ink-muted tabular-nums">
                    {SAJDAH_REGISTRY.length} verses
                  </span>
                </div>

                <div className="space-y-1 text-[11px] text-ink-muted leading-relaxed">
                  <p>
                    <strong className="text-gold">۩ Sajdah al-Tilawah:</strong> Tap{' '}
                    <span className="font-serif text-gold font-semibold">۩</span> beside a
                    prostration verse for ruling &amp; du‘a.
                  </p>
                  <p>
                    <strong className="text-accent">۝ Ayah Rosette:</strong> Tap any verse number
                    for Tafsir, audio &amp; bookmarks.
                  </p>
                  <p>
                    <strong className="text-ink">Touch Swipe (RTL):</strong> Swipe right for next
                    page, swipe left for previous page.
                  </p>
                </div>

                <div className="pt-1 border-t border-hairline space-y-1.5">
                  <p className="text-[11px] font-semibold text-ink-muted">
                    Quick Sajdah Guidance
                  </p>
                  <div className="max-h-36 overflow-y-auto flex flex-wrap gap-1.5">
                    {SAJDAH_REGISTRY.map((item) => (
                      <button
                        key={item.verseKey}
                        type="button"
                        onClick={() => {
                          setSajdahHintOpen(false);
                          onOpenSajdah(item);
                        }}
                        className="px-2 py-1 rounded-[var(--ds-radius-control)] border border-gold/30 bg-gold/10 hover:bg-gold/20 text-[11px] font-medium text-ink tabular-nums whitespace-nowrap transition-colors"
                      >
                        <span className="text-gold mr-1">۩</span>
                        {item.surahName} {item.verseKey}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="min-h-[44px] sm:min-h-[38px] rounded-[var(--ds-radius-control)] bg-surface/95 backdrop-blur-md shadow-lg inline-flex items-center overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  setSajdahHintOpen(false);
                  setJumpValue(String(activeVisiblePage));
                  setJumpOpen((prev) => !prev);
                }}
                aria-label={`Current Mushaf page ${activeVisiblePage} of 604, Juz ${activePageMeta.juzNumber}${activePageMeta.hizbNumber ? `, Hizb ${activePageMeta.hizbNumber}` : ''}. Click to jump to a page.`}
                className="min-h-[44px] sm:min-h-[38px] pl-3 pr-2.5 py-1.5 hover:bg-subtle/70 inline-flex items-center gap-1.5 text-[11px] sm:text-xs text-ink tabular-nums whitespace-nowrap transition-colors"
              >
                <BookOpenText className="w-3.5 h-3.5 text-accent shrink-0" weight="duotone" />
                <span>
                  Page <span className="font-semibold text-accent">{activeVisiblePage}</span>
                  <span className="hidden sm:inline"> / 604</span>
                </span>
                <span className="text-ink-muted" aria-hidden="true">
                  ·
                </span>
                <span className="text-ink-muted">Juz {activePageMeta.juzNumber}</span>
                {typeof activePageMeta.hizbNumber === 'number' &&
                  activePageMeta.hizbNumber > 0 && (
                    <>
                      <span className="text-ink-muted" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-ink-muted">Hizb {activePageMeta.hizbNumber}</span>
                    </>
                  )}
              </button>

              <span className="w-px h-4 bg-hairline-strong shrink-0" aria-hidden="true" />

              {activePageSajdahs.length > 0 ? (
                <Tooltip
                  content={`Sajdah al-Tilawah on this page (${activePageSajdahs[0].verseKey} · ${activePageSajdahs[0].ruling}). Tap for guidance.`}
                  side="top"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setJumpOpen(false);
                      setSajdahHintOpen(false);
                      onOpenSajdah(activePageSajdahs[0]);
                    }}
                    aria-label={`Open Sajdah guidance for ${activePageSajdahs[0].verseKey}`}
                    className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 bg-gold/15 hover:bg-gold/25 text-gold inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap transition-colors"
                  >
                    <span className="font-serif text-sm leading-none">۩</span>
                    <span className="tabular-nums">Sajdah {activePageSajdahs[0].verseKey}</span>
                  </button>
                </Tooltip>
              ) : (
                <Tooltip
                  content="Sajdah al-Tilawah & Mushaf reading hint"
                  side="top"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setJumpOpen(false);
                      setSajdahHintOpen((prev) => !prev);
                    }}
                    aria-label="Sajdah al-Tilawah guidance and Mushaf hints"
                    aria-expanded={sajdahHintOpen}
                    className={`min-h-[44px] sm:min-h-[38px] pl-2.5 pr-3.5 py-1.5 inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap transition-colors ${
                      sajdahHintOpen
                        ? 'bg-gold/15 text-gold'
                        : 'text-ink-muted hover:text-gold hover:bg-subtle/70'
                    }`}
                  >
                    <span className="font-serif text-sm text-gold leading-none">۩</span>
                    <span className="hidden sm:inline">Sajdah</span>
                  </button>
                </Tooltip>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
