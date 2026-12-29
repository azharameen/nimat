import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkSimple,
  BookOpen,
  Brain,
  CaretLeft,
  CaretRight,
  Copy,
  DotsThree,
  FolderSimple,
  Microphone,
  NotePencil,
  Pause,
  Play,
  PushPin,
  ShareNetwork,
  SpeakerHigh,
} from '@phosphor-icons/react';
import { SURAHS } from '../../data/surahs';
import { audioController } from '../../services/audioController';
import { alignTajweedTokensToWords } from '../../services/quranTextParser';
import type {
  AyahData,
  PinnedVerse,
  QuranBrowseMode,
  ReadingLayout,
  ReadingScript,
  ReflectionNote,
  ShareableScripture,
  SurahMeta,
} from '../../types/app';
import {
  AdaptiveActionToolbar,
  AyahRosette,
  Button,
  IconButton,
  IlluminatedSurahBanner,
  SurfaceCard,
  type ToolbarAction,
} from '../ui';
import {
  InteractiveArabicText,
  type ActiveWordSelection,
} from './InteractiveArabicText';
import { TajweedText, TajweedWordTokens } from './TajweedText';
import { TranslationBlock } from './TranslationBlock';

export interface QuranVerseListViewProps {
  ayahs: AyahData[];
  browseMode: QuranBrowseMode;
  selectedSurahNum: number;
  surahMeta: SurahMeta;
  layout: Exclude<ReadingLayout, 'mushaf'>;
  script: ReadingScript;
  arabicFontSize: number;
  arabicFontClass: string;
  translationFontSize: number;
  showTranslation: boolean;
  showTransliteration: boolean;
  wordAudioEnabled: boolean;
  effectiveWordAudioOnTap: boolean;
  activeSelection: ActiveWordSelection | null;
  activeWordAudioUrl: string | null;
  activePlayingKey: string | null;
  isAudioPlaying: boolean;
  notes: ReflectionNote[];
  pageIndex: number;
  totalPages: number;
  isBookmarked: (verseKey: string) => boolean;
  isVersePinned: (verseKey: string) => boolean;
  onSelectWord: (selection: ActiveWordSelection | null) => void;
  onPlayAyah: (ayah: AyahData) => void;
  onPracticeRecitation: (ayah: AyahData, surahNum: number, surahMeta: SurahMeta) => void;
  onStudyAyah: (ayah: AyahData, tab?: 'tafsir' | 'words' | 'notes') => void;
  onToggleBookmark: (ayah: AyahData) => void;
  onTogglePin: (verse: Omit<PinnedVerse, 'pinnedAt'>) => void;
  onOpenFolderPicker: (ayah: AyahData) => void;
  onAddToHifz: (ayah: AyahData, surahNum: number, surahName: string) => void;
  onCopyAyah: (ayah: AyahData) => void;
  onShareAyah: (data: ShareableScripture) => void;
  onOpenMobileActionSheet: (ayah: AyahData) => void;
  onChangePageIndex: (nextPageIndex: number) => void;
  onSelectSurah: (surahNumber: number, ayahNumber?: number) => void;
  onSelectJuz: (juzNumber: number) => void;
  onSelectPage: (pageNumber: number) => void;
}

export const QuranVerseListView: React.FC<QuranVerseListViewProps> = ({
  ayahs,
  browseMode,
  selectedSurahNum,
  surahMeta,
  layout,
  script,
  arabicFontSize,
  arabicFontClass,
  translationFontSize,
  showTranslation,
  showTransliteration,
  wordAudioEnabled,
  effectiveWordAudioOnTap,
  activeSelection,
  activeWordAudioUrl,
  activePlayingKey,
  isAudioPlaying,
  notes,
  pageIndex,
  totalPages,
  isBookmarked,
  isVersePinned,
  onSelectWord,
  onPlayAyah,
  onPracticeRecitation,
  onStudyAyah,
  onToggleBookmark,
  onTogglePin,
  onOpenFolderPicker,
  onAddToHifz,
  onCopyAyah,
  onShareAyah,
  onOpenMobileActionSheet,
  onChangePageIndex,
  onSelectSurah,
  onSelectJuz,
  onSelectPage,
}) => {
  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const [feedWidth, setFeedWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 800,
  );
  const [activePopoverVerseKey, setActivePopoverVerseKey] = useState<string | null>(null);

  useEffect(() => {
    const el = feedContainerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setFeedWidth(w);
    };
    updateWidth();
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setFeedWidth(entry.contentRect.width);
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <>
      <div ref={feedContainerRef} className="space-y-3">
        {ayahs.map((ayah, idxInVisible) => {
          const bookmarked = isBookmarked(ayah.verseKey);
          const pinned = isVersePinned(ayah.verseKey);
          const isPlayingThis = activePlayingKey === ayah.verseKey && isAudioPlaying;
          const savedNote = notes.find((n) => n.referenceKey === ayah.verseKey);
          const ayahSurahNum = ayah.surahNumber ?? selectedSurahNum;
          const ayahSurahMeta = SURAHS.find((s) => s.number === ayahSurahNum) ?? surahMeta;
          const prevVisibleSurah =
            idxInVisible > 0 ? ayahs[idxInVisible - 1].surahNumber ?? selectedSurahNum : null;
          const showSurahDivider =
            browseMode.kind !== 'surah' &&
            (idxInVisible === 0 || prevVisibleSurah !== ayahSurahNum);

          const verseActions: ToolbarAction[] = [
            {
              id: 'play',
              label: isPlayingThis ? 'Pause recitation' : 'Play Ayah recitation',
              icon: isPlayingThis ? (
                <Pause className="w-4 h-4" weight="fill" />
              ) : (
                <Play className="w-4 h-4" weight="fill" />
              ),
              minTier: 'compact',
              active: isPlayingThis,
              onClick: () => onPlayAyah(ayah),
            },
            {
              id: 'study',
              label: 'Study Tafsir, Words & Notes',
              icon: <BookOpen className="w-4 h-4" weight="duotone" />,
              minTier: 'compact',
              onClick: () => onStudyAyah(ayah, 'tafsir'),
            },
            {
              id: 'bookmark',
              label: bookmarked ? 'Remove bookmark' : 'Bookmark Ayah',
              icon: (
                <BookmarkSimple
                  className="w-4 h-4"
                  weight={bookmarked ? 'fill' : 'regular'}
                />
              ),
              tone: 'gold',
              active: bookmarked,
              minTier: 'compact',
              onClick: () => onToggleBookmark(ayah),
            },
            {
              id: 'recitation',
              label: 'Practice Tajweed Recitation',
              subtitle: 'AI audio Tajweed & Harakat coaching',
              icon: <Microphone className="w-4 h-4 text-accent" weight="duotone" />,
              minTier: 'medium',
              onClick: () => onPracticeRecitation(ayah, ayahSurahNum, ayahSurahMeta),
            },
            {
              id: 'share',
              label: 'Share Reflection Card',
              icon: <ShareNetwork className="w-4 h-4" />,
              minTier: 'medium',
              onClick: () =>
                onShareAyah({
                  kind: 'quran',
                  arabic:
                    script === 'indopak'
                      ? ayah.textIndopak || ayah.textUthmani
                      : ayah.textUthmani,
                  translation: ayah.translation,
                  citation: `Surah ${ayahSurahMeta.englishName} (${ayah.verseKey})`,
                  subtitle: `${ayahSurahMeta.translation} · Juz ${
                    ayah.juz ?? ayahSurahMeta.juzStart
                  }`,
                }),
            },
            {
              id: 'pin',
              label: pinned ? 'Unpin Verse' : 'Pin Verse to Compare',
              icon: <PushPin className="w-4 h-4" weight={pinned ? 'fill' : 'regular'} />,
              minTier: 'spacious',
              active: pinned,
              badge: pinned ? 'Pinned' : undefined,
              onClick: () =>
                onTogglePin({
                  verseKey: ayah.verseKey,
                  surahNumber: ayahSurahNum,
                  ayahNumber: ayah.numberInSurah,
                  surahName: ayahSurahMeta.englishName,
                  arabic: ayah.textUthmani,
                  translation: ayah.translation,
                }),
            },
            {
              id: 'notes',
              label: savedNote ? 'Edit Reflection Note' : 'Add Reflection Note',
              icon: (
                <NotePencil
                  className="w-4 h-4"
                  weight={savedNote ? 'duotone' : 'regular'}
                />
              ),
              minTier: 'spacious',
              active: Boolean(savedNote),
              badge: savedNote ? 'Note saved' : undefined,
              onClick: () => onStudyAyah(ayah, 'notes'),
            },
            {
              id: 'copy',
              label: 'Copy Verse & Translation',
              icon: <Copy className="w-4 h-4 text-ink-muted" />,
              minTier: 'spacious',
              onClick: () => onCopyAyah(ayah),
            },
            {
              id: 'folder',
              label: 'Organize into Folder',
              icon: <FolderSimple className="w-4 h-4 text-gold" />,
              tone: 'gold',
              minTier: 'full',
              onClick: () => onOpenFolderPicker(ayah),
            },
            {
              id: 'hifz',
              label: 'Add to Hifz Studio',
              subtitle: 'Spaced repetition memorization deck',
              icon: <Brain className="w-4 h-4 text-accent" />,
              minTier: 'full',
              onClick: () => onAddToHifz(ayah, ayahSurahNum, ayahSurahMeta.englishName),
            },
          ];

          return (
            <React.Fragment key={ayah.verseKey}>
              {showSurahDivider && (
                <div className="pt-1.5">
                  <IlluminatedSurahBanner surah={ayahSurahMeta} scriptClass={arabicFontClass} />
                </div>
              )}

              <SurfaceCard
                key={ayah.verseKey}
                as="article"
                tone={isPlayingThis ? 'custom' : 'default'}
                padding="md"
                className={`transition-colors min-w-0 overflow-hidden ${
                  isPlayingThis ? 'bg-surface border border-accent ring-1 ring-accent/25' : ''
                }`}
              >
                <div data-verse-key={ayah.verseKey} className="scroll-mt-24 min-w-0">
                      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-hairline relative min-w-0">
                        <button
                          type="button"
                          onClick={() => onStudyAyah(ayah, 'tafsir')}
                          className="flex items-center gap-1.5 sm:gap-2 text-xs text-ink-muted tabular-nums min-w-0 truncate group text-left min-h-[44px] sm:min-h-[36px] flex-1 mr-1"
                          title="Study Ayah (Tafsir, Words & Notes)"
                        >
                          <AyahRosette
                            number={ayah.numberInSurah}
                            size="sm"
                            active={isPlayingThis}
                          />
                          <span className="font-semibold text-accent group-hover:underline shrink-0">
                            {ayah.verseKey}
                          </span>
                          {ayah.juz && (
                            <>
                              <span aria-hidden="true" className="opacity-40">·</span>
                              <span className="shrink-0">Juz {ayah.juz}</span>
                            </>
                          )}
                          {ayah.page && (
                            <>
                              <span aria-hidden="true" className="opacity-40 hidden xs:inline">
                                ·
                              </span>
                              <span className="hidden sm:inline shrink-0">Page {ayah.page}</span>
                            </>
                          )}
                        </button>

                        <AdaptiveActionToolbar
                          actions={verseActions}
                          availableWidth={feedWidth}
                          isPopoverOpen={activePopoverVerseKey === ayah.verseKey}
                          onTogglePopover={() =>
                            setActivePopoverVerseKey((cur) =>
                              cur === ayah.verseKey ? null : ayah.verseKey,
                            )
                          }
                          onClosePopover={() => setActivePopoverVerseKey(null)}
                          popoverTitle="Ayah Actions"
                          popoverSubtitle={ayah.verseKey}
                          ariaLabel={`Actions for Ayah ${ayah.verseKey}`}
                        />
                      </div>

                  {layout === 'wordByWord' && ayah.words && ayah.words.length > 0 ? (() => {
                    const tajweedWords =
                      script === 'tajweed' && ayah.textTajweed
                        ? alignTajweedTokensToWords(ayah.textTajweed, ayah.words)
                        : null;
                    const wordArabicSize = Math.max(24, Math.round(arabicFontSize * 0.9));

                    return (
                      <div className="mt-5 space-y-3">
                        {script === 'tajweed' && ayah.textTajweed && !tajweedWords && (
                          <div
                            dir="rtl"
                            className={`text-right ${arabicFontClass} text-ink`}
                            style={{ fontSize: `${arabicFontSize}px` }}
                          >
                            <TajweedText
                              tajweedHtml={ayah.textTajweed}
                              fallbackText={ayah.textUthmani}
                            />
                          </div>
                        )}
                        <div dir="rtl" className="flex flex-wrap gap-2.5 justify-start min-w-0 max-w-full">
                          {ayah.words.map((word, idx) => {
                            const speaking = Boolean(
                              wordAudioEnabled &&
                                word.audioUrl &&
                                activeWordAudioUrl === word.audioUrl,
                            );
                            const canTapAudio = Boolean(effectiveWordAudioOnTap && word.audioUrl);
                            const tokens = tajweedWords?.[idx];

                            return (
                              <button
                                key={word.position}
                                type="button"
                                onClick={() =>
                                  canTapAudio &&
                                  audioController.playWordAudio(word.audioUrl!)
                                }
                                className={`px-3 py-2.5 rounded-[var(--ds-radius-control)] border text-center min-w-[78px] max-w-full transition-colors ${
                                  canTapAudio ? 'cursor-pointer' : 'cursor-default'
                                } ${
                                  speaking
                                    ? 'bg-accent/12 border-accent'
                                    : 'bg-canvas border-hairline hover:border-accent/40'
                                }`}
                              >
                                <p
                                  className={`${arabicFontClass} elder-arabic leading-[1.95] text-ink whitespace-nowrap`}
                                  style={{ fontSize: `${wordArabicSize}px` }}
                                >
                                  {script === 'tajweed' && tokens && tokens.length > 0 ? (
                                    <TajweedWordTokens tokens={tokens} interactiveTooltips />
                                  ) : script === 'indopak' ? (
                                    word.arabicIndopak || word.arabicUthmani
                                  ) : (
                                    word.arabicUthmani
                                  )}
                                </p>
                                {word.transliteration && (
                                  <p dir="ltr" className="mt-1 type-micro font-medium text-accent truncate">
                                    {word.transliteration}
                                  </p>
                                )}
                                <p dir="ltr" className="mt-0.5 type-micro truncate">
                                  {word.translation}
                                </p>
                                {canTapAudio && (
                                  <span
                                    dir="ltr"
                                    className="mt-1 inline-flex items-center justify-center text-ink-muted"
                                  >
                                    <SpeakerHigh
                                      className={`w-3 h-3 ${speaking ? 'text-accent' : ''}`}
                                      weight={speaking ? 'fill' : 'regular'}
                                    />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })() : (
                    <div
                      dir="rtl"
                      className={`mt-5 text-right ${arabicFontClass} text-ink min-w-0 overflow-x-auto`}
                      style={{ fontSize: `${arabicFontSize}px` }}
                    >
                      <InteractiveArabicText
                        ayah={ayah}
                        script={script}
                        wordAudioOnTap={effectiveWordAudioOnTap}
                        wordAudioEnabled={wordAudioEnabled}
                        activeSelection={activeSelection}
                        activeWordAudioUrl={activeWordAudioUrl}
                        onSelectWord={onSelectWord}
                      />
                    </div>
                  )}

                  {(showTranslation || showTransliteration) && (
                    <TranslationBlock
                      ayah={ayah}
                      fontSize={translationFontSize}
                      showTranslation={showTranslation}
                      showTransliteration={showTransliteration}
                    />
                  )}

                  {savedNote && (
                    <div className="mt-3.5 pt-3 border-t border-hairline">
                      <div className="flex items-center justify-between text-xs text-ink-muted">
                        <span className="font-medium text-ink">Reflection Note</span>
                        <button
                          type="button"
                          onClick={() => onStudyAyah(ayah, 'notes')}
                          className="min-h-[34px] px-2 text-accent font-medium hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                      <p className="mt-1 text-sm text-ink-body whitespace-pre-wrap leading-relaxed">
                        {savedNote.content}
                      </p>
                    </div>
                  )}
                </div>
              </SurfaceCard>
            </React.Fragment>
          );
        })}
      </div>

      {/* Section / Part Footer for Card Study Modes */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-hairline">
        {totalPages > 1 ? (
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pageIndex === 0}
              onClick={() => {
                onChangePageIndex(Math.max(0, pageIndex - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              Previous Verses
            </Button>
            <span className="text-xs text-ink-muted tabular-nums px-1">
              Part {pageIndex + 1} of {totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={pageIndex >= totalPages - 1}
              onClick={() => {
                onChangePageIndex(Math.min(totalPages - 1, pageIndex + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              Next Verses
            </Button>
          </div>
        ) : (
          <div />
        )}

        <div className="grid grid-cols-2 sm:flex items-center gap-2">
          {browseMode.kind === 'surah' ? (
            <>
              <Button
                variant="secondary"
                disabled={browseMode.surahNumber <= 1}
                onClick={() => onSelectSurah(Math.max(1, browseMode.surahNumber - 1), 1)}
              >
                <CaretLeft className="w-4 h-4" />
                <span>Prev Surah</span>
              </Button>
              <Button
                variant="primary"
                disabled={browseMode.surahNumber >= 114}
                onClick={() => onSelectSurah(Math.min(114, browseMode.surahNumber + 1), 1)}
              >
                <span>Next Surah</span>
                <CaretRight className="w-4 h-4" />
              </Button>
            </>
          ) : browseMode.kind === 'juz' ? (
            <>
              <Button
                variant="secondary"
                disabled={browseMode.juzNumber <= 1}
                onClick={() => onSelectJuz(Math.max(1, browseMode.juzNumber - 1))}
              >
                <CaretLeft className="w-4 h-4" />
                <span>Prev Juz</span>
              </Button>
              <Button
                variant="primary"
                disabled={browseMode.juzNumber >= 30}
                onClick={() => onSelectJuz(Math.min(30, browseMode.juzNumber + 1))}
              >
                <span>Next Juz</span>
                <CaretRight className="w-4 h-4" />
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                disabled={browseMode.pageNumber <= 1}
                onClick={() => onSelectPage(Math.max(1, browseMode.pageNumber - 1))}
              >
                <CaretLeft className="w-4 h-4" />
                <span>Prev Page</span>
              </Button>
              <Button
                variant="primary"
                disabled={browseMode.pageNumber >= 604}
                onClick={() => onSelectPage(Math.min(604, browseMode.pageNumber + 1))}
              >
                <span>Next Page</span>
                <CaretRight className="w-4 h-4" />
              </Button>
            </>
          )}
        </div>
      </div>
    </>
  );
};
