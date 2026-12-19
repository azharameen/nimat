import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import {
  ArrowCounterClockwise,
  BookOpen,
  CheckCircle,
  Eye,
  EyeSlash,
  GridFour,
  Palette,
  Pause,
  Play,
  Plus,
  Question,
  Repeat,
  SidebarSimple,
  Stack,
  Trash,
  XCircle,
} from '@phosphor-icons/react';
import { BUNDLED_SURAHS, RECITERS, SURAHS } from '../data/surahs';
import { useApp } from '../context/AppContext';
import { useHotkeys } from '../hooks/useReusableLogic';
import { audioController, type AudioPlaybackState } from '../services/audioController';
import {
  buildVerseQuizQuestion,
  computeJuzMasteryMap,
  resolveCardJuz,
} from '../services/hifzQuizEngine';
import { fetchSurahContent, getAyahAudioUrl } from '../services/quranApi';
import { parseQuranVerseKey } from '../services/readingHelpers';
import { formatNextReviewLabel, type ReviewQuality } from '../services/sm2';
import type { HifzCard } from '../types/app';
import { TajweedLegendBar, TajweedText } from './quran/TajweedText';
import {
  BottomSheet,
  Button,
  EmptyState,
  IconButton,
  ListContainer,
  ListItem,
  MasterDetailLayout,
  PageHeader,
  ProgressTrack,
  ScrollArea,
  SegmentedTabs,
  SurfaceCard,
} from './ui';

type MaskMode = 'full' | 'firstWord' | 'cloze' | 'blind';

const MASK_OPTIONS: ReadonlyArray<{ id: MaskMode; label: string }> = [
  { id: 'full', label: 'Full' },
  { id: 'firstWord', label: '1st Word' },
  { id: 'cloze', label: 'Blanks' },
  { id: 'blind', label: 'Hidden' },
];

const SwipeableHifzCard: React.FC<{
  onSwipeRate: (quality: ReviewQuality) => void;
  children: React.ReactNode;
}> = ({ onSwipeRate, children }) => {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-160, 0, 160], [-2.5, 0, 2.5]);
  const rightBadgeOpacity = useTransform(x, [20, 90], [0, 1]);
  const leftBadgeOpacity = useTransform(x, [-90, -20], [1, 0]);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const swipedRight =
      info.offset.x >= 95 || (info.velocity.x >= 500 && info.offset.x >= 45);
    const swipedLeft =
      info.offset.x <= -95 || (info.velocity.x <= -500 && info.offset.x <= -45);

    if (!swipedRight && !swipedLeft) return;

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(12);
      } catch {
        // Ignore on desktop browsers
      }
    }
    onSwipeRate(swipedRight ? 4 : 1);
  };

  return (
    <motion.div
      style={{ x, rotate }}
      initial={{ opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.42}
      dragMomentum={false}
      onDragEnd={handleDragEnd}
      className="relative touch-pan-y will-change-transform"
    >
      <motion.div
        aria-hidden="true"
        style={{ opacity: rightBadgeOpacity }}
        className="pointer-events-none absolute top-3 left-3 z-20 px-3 py-1 rounded-[var(--ds-radius-control)] bg-accent text-accent-ink text-xs font-semibold shadow-md"
      >
        Good · Next Step →
      </motion.div>
      <motion.div
        aria-hidden="true"
        style={{ opacity: leftBadgeOpacity }}
        className="pointer-events-none absolute top-3 right-3 z-20 px-3 py-1 rounded-[var(--ds-radius-control)] bg-danger text-white text-xs font-semibold shadow-md"
      >
        ← Again · 10 min
      </motion.div>
      {children}
    </motion.div>
  );
};

export const HifzStudio: React.FC = () => {
  const {
    state,
    addToHifz,
    rateHifzCard,
    removeHifzCard,
    openQuranJuz,
    showToast,
    cloudPagination,
    loadingMoreHifz,
    loadMoreHifzCards,
  } = useApp();
  const cards = state.hifzCards;

  const [studioMode, setStudioMode] = useState<'flashcards' | 'quiz'>('flashcards');
  const [juzMapOpen, setJuzMapOpen] = useState(false);
  const [focusedJuz, setFocusedJuz] = useState<number>(30);
  const [juzDeckFilter, setJuzDeckFilter] = useState<number | null>(null);
  const [deckFilter, setDeckFilter] = useState<'due' | 'all' | 'quran' | 'hadith'>('all');
  const [activeCardId, setActiveCardId] = useState<string>(cards[0]?.id ?? '');
  const [maskMode, setMaskMode] = useState<MaskMode>('full');
  const [revealedWordIndices, setRevealedWordIndices] = useState<Set<number>>(new Set());
  const [showTranslation, setShowTranslation] = useState<boolean>(true);
  const [loopCount, setLoopCount] = useState<number>(3);
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() => audioController.getState());

  // Verse Completion Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizSeed, setQuizSeed] = useState(1);
  const [quizSelectedOptionId, setQuizSelectedOptionId] = useState<string | null>(null);
  const [quizShowMeaning, setQuizShowMeaning] = useState(false);
  const [quizStats, setQuizStats] = useState<{ answered: number; correct: number }>({
    answered: 0,
    correct: 0,
  });

  // Adaptive mobile & tablet sheets/panes
  const [deckSheetOpen, setDeckSheetOpen] = useState(false);
  const [desktopDeckOpen, setDesktopDeckOpen] = useState(true);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addType, setAddType] = useState<'quran' | 'hadith'>('quran');
  const [addSurah, setAddSurah] = useState<number>(112);
  const [addAyahInput, setAddAyahInput] = useState<string>('1');
  const [addingLoading, setAddingLoading] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customArabic, setCustomArabic] = useState('');
  const [customTranslation, setCustomTranslation] = useState('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [showTajweed, setShowTajweed] = useState<boolean>(
    () => state.preferences.script === 'tajweed',
  );
  const [tajweedCache, setTajweedCache] = useState<Record<string, string>>({});

  useEffect(() => audioController.subscribe(setAudioState), []);

  useEffect(() => {
    setShowTajweed(state.preferences.script === 'tajweed');
  }, [state.preferences.script]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const dueCount = useMemo(
    () => cards.filter((c) => c.nextReviewAt <= nowMs).length,
    [cards, nowMs],
  );

  const avgMastery = useMemo(() => {
    if (cards.length === 0) return 0;
    return Math.round(cards.reduce((sum, c) => sum + c.masteryPercent, 0) / cards.length);
  }, [cards]);

  const juzMasteryMap = useMemo(
    () => computeJuzMasteryMap(cards, state.progress.completedJuz, nowMs),
    [cards, state.progress.completedJuz, nowMs],
  );

  const activeJuzSummary = useMemo(
    () => juzMasteryMap.find((j) => j.juzNumber === focusedJuz) ?? juzMasteryMap[29],
    [juzMasteryMap, focusedJuz],
  );

  const filteredCards = useMemo(() => {
    let base = cards;
    if (juzDeckFilter !== null) {
      base = base.filter((c) => c.type === 'quran' && resolveCardJuz(c) === juzDeckFilter);
    }
    if (deckFilter === 'due') return base.filter((c) => c.nextReviewAt <= nowMs);
    if (deckFilter === 'quran') return base.filter((c) => c.type === 'quran');
    if (deckFilter === 'hadith') return base.filter((c) => c.type === 'hadith');
    return base;
  }, [cards, deckFilter, juzDeckFilter, nowMs]);

  const eligibleQuizCards = useMemo(() => {
    const pool = cards.filter((c) => {
      if (c.type !== 'quran') return false;
      if (juzDeckFilter !== null && resolveCardJuz(c) !== juzDeckFilter) return false;
      return buildVerseQuizQuestion(c, cards, BUNDLED_SURAHS, 0) !== null;
    });
    return [...pool].sort((a, b) => {
      const aDue = a.nextReviewAt <= nowMs ? 0 : 1;
      const bDue = b.nextReviewAt <= nowMs ? 0 : 1;
      if (aDue !== bDue) return aDue - bDue;
      return a.masteryPercent - b.masteryPercent;
    });
  }, [cards, juzDeckFilter, nowMs]);

  const activeQuizCard =
    eligibleQuizCards.length > 0
      ? eligibleQuizCards[quizIndex % eligibleQuizCards.length]
      : undefined;

  const activeQuizQuestion = useMemo(() => {
    if (!activeQuizCard) return null;
    return buildVerseQuizQuestion(activeQuizCard, cards, BUNDLED_SURAHS, quizSeed);
  }, [activeQuizCard, cards, quizSeed]);

  const activeCard: HifzCard | undefined = useMemo(
    () => filteredCards.find((c) => c.id === activeCardId) ?? filteredCards[0],
    [filteredCards, activeCardId],
  );

  const activeCardQuranCoords = useMemo(() => {
    if (!activeCard || activeCard.type !== 'quran') return null;
    if (activeCard.surahNumber && activeCard.ayahNumber) {
      return { surahNumber: activeCard.surahNumber, ayahNumber: activeCard.ayahNumber };
    }
    return parseQuranVerseKey(activeCard.referenceKey);
  }, [activeCard]);

  // Always resolve Quran audio from the user's current reciter preference
  const resolvedAudioUrl = useMemo(() => {
    if (!activeCard) return undefined;
    if (activeCardQuranCoords) {
      return getAyahAudioUrl(
        activeCardQuranCoords.surahNumber,
        activeCardQuranCoords.ayahNumber,
        state.preferences.reciter,
      );
    }
    return activeCard.audioUrl;
  }, [activeCard, activeCardQuranCoords, state.preferences.reciter]);

  const activeReciterName = useMemo(
    () => RECITERS.find((r) => r.id === state.preferences.reciter)?.name ?? 'Reciter',
    [state.preferences.reciter],
  );

  const resolvedTajweedHtml = useMemo(() => {
    if (!activeCard || activeCard.type !== 'quran') return undefined;
    return activeCard.textTajweed || tajweedCache[activeCard.referenceKey];
  }, [activeCard, tajweedCache]);

  // Lazily hydrate Tajweed markup for older/cloud-synced Quran cards when Tajweed is enabled
  useEffect(() => {
    if (
      !showTajweed ||
      !activeCard ||
      activeCard.type !== 'quran' ||
      resolvedTajweedHtml ||
      !activeCardQuranCoords
    ) {
      return;
    }
    let active = true;
    fetchSurahContent(activeCardQuranCoords.surahNumber, state.preferences.reciter)
      .then((surah) => {
        if (!active) return;
        const updates: Record<string, string> = {};
        for (const a of surah.ayahs) {
          if (a.textTajweed) updates[a.verseKey] = a.textTajweed;
        }
        if (Object.keys(updates).length > 0) {
          setTajweedCache((prev) => ({ ...prev, ...updates }));
        }
      })
      .catch(() => {
        // Offline fallback: plain Uthmani text stays visible
      });
    return () => {
      active = false;
    };
  }, [
    showTajweed,
    activeCard,
    resolvedTajweedHtml,
    activeCardQuranCoords,
    state.preferences.reciter,
  ]);

  useEffect(() => {
    setRevealedWordIndices(new Set());
  }, [activeCard?.id, maskMode]);

  const words = useMemo(() => {
    if (!activeCard) return [];
    return activeCard.arabic.trim().split(/\s+/).filter(Boolean);
  }, [activeCard]);

  const isWordHidden = (index: number): boolean => {
    if (revealedWordIndices.has(index)) return false;
    if (maskMode === 'full') return false;
    if (maskMode === 'firstWord') return index > 0;
    if (maskMode === 'cloze') return index % 2 === 1;
    return true;
  };

  const toggleRevealWord = (index: number) => {
    setRevealedWordIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const isPlayingCard =
    Boolean(activeCard) &&
    audioState.activeKey === `hifz_${activeCard?.id}` &&
    audioState.isPlaying;

  const handlePlayLoop = useCallback(() => {
    if (!activeCard || !resolvedAudioUrl) return;
    audioController.play({
      key: `hifz_${activeCard.id}`,
      url: resolvedAudioUrl,
      title: `Hifz Loop · ${activeCard.title}`,
      playbackRate: state.preferences.playbackSpeed,
      repeatCount: loopCount,
    });
  }, [activeCard, resolvedAudioUrl, state.preferences.playbackSpeed, loopCount]);

  const handleRate = useCallback(
    (quality: ReviewQuality) => {
      if (!activeCard) return;
      if (audioState.activeKey === `hifz_${activeCard.id}`) {
        audioController.stop();
      }
      rateHifzCard(activeCard.id, quality);
      setNowMs(Date.now());
      const labelMap: Record<ReviewQuality, string> = {
        1: 'Again — review in 10 min',
        3: 'Hard — review sooner',
        4: 'Good — progress saved',
        5: 'Easy — marked strong',
      };
      showToast(labelMap[quality]);
      const idx = filteredCards.findIndex((c) => c.id === activeCard.id);
      if (filteredCards.length > 1) {
        const nextCard = filteredCards[(idx + 1) % filteredCards.length];
        setActiveCardId(nextCard.id);
      }
      setMaskMode('full');
    },
    [activeCard, audioState.activeKey, filteredCards, rateHifzCard, showToast],
  );

  // Hifz keyboard ergonomics (conflict-free with global 1–7 tab navigation)
  const hifzHotkeys = useMemo(
    () => [
      {
        key: ' ',
        handler: () => {
          if (!resolvedAudioUrl) return;
          handlePlayLoop();
        },
      },
      {
        key: 'm',
        handler: () => {
          setMaskMode((prev) => {
            const idx = MASK_OPTIONS.findIndex((o) => o.id === prev);
            return MASK_OPTIONS[(idx + 1) % MASK_OPTIONS.length].id;
          });
        },
      },
      { key: 'a', handler: () => handleRate(1) },
      { key: 'h', handler: () => handleRate(3) },
      { key: 'g', handler: () => handleRate(4) },
      { key: 'e', handler: () => handleRate(5) },
    ],
    [handlePlayLoop, handleRate, resolvedAudioUrl],
  );

  useHotkeys(
    hifzHotkeys,
    studioMode === 'flashcards' && !deckSheetOpen && !addModalOpen && Boolean(activeCard),
  );

  const handleSelectQuizOption = (optionId: string) => {
    if (!activeQuizQuestion || quizSelectedOptionId !== null) return;
    setQuizSelectedOptionId(optionId);
    const chosen = activeQuizQuestion.options.find((o) => o.id === optionId);
    const isCorrect = Boolean(chosen?.isCorrect);
    rateHifzCard(activeQuizQuestion.cardId, isCorrect ? 4 : 1);
    setNowMs(Date.now());
    setQuizStats((prev) => ({
      answered: prev.answered + 1,
      correct: prev.correct + (isCorrect ? 1 : 0),
    }));
    showToast(isCorrect ? 'Correct — scheduled next SM-2 review' : 'Review needed — marked Again (10 min)');
  };

  const handleNextQuizQuestion = () => {
    if (audioState.activeKey?.startsWith('hifz_quiz_')) {
      audioController.stop();
    }
    setQuizSelectedOptionId(null);
    setQuizShowMeaning(false);
    setQuizIndex((prev) => prev + 1);
    setQuizSeed((prev) => prev + 1);
  };

  const handleAddCardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addType === 'quran') {
      setAddingLoading(true);
      try {
        const meta = SURAHS.find((s) => s.number === addSurah) ?? SURAHS[0];
        const parsedAyah = Number.parseInt(addAyahInput, 10);
        const clampedAyah = Number.isFinite(parsedAyah)
          ? Math.max(1, Math.min(meta.ayahCount, parsedAyah))
          : 1;
        const surah = await fetchSurahContent(addSurah, state.preferences.reciter);
        const ayah = surah.ayahs.find((a) => a.numberInSurah === clampedAyah) ?? surah.ayahs[0];
        if (ayah) {
          addToHifz({
            id: `quran_${ayah.verseKey}`,
            type: 'quran',
            referenceKey: ayah.verseKey,
            title: `Surah ${meta.englishName} · Ayah ${ayah.numberInSurah}`,
            arabic: ayah.textUthmani,
            textTajweed: ayah.textTajweed,
            translation: ayah.translation,
            audioUrl: ayah.audioUrl,
            surahNumber: addSurah,
            ayahNumber: ayah.numberInSurah,
          });
          setAddModalOpen(false);
        }
      } catch {
        showToast('Could not fetch Ayah while offline. Try an offline-cached Surah.');
      } finally {
        setAddingLoading(false);
      }
    } else {
      if (!customTitle.trim() || !customArabic.trim()) return;
      const key = `custom_${Date.now()}`;
      addToHifz({
        id: key,
        type: 'hadith',
        referenceKey: key,
        title: customTitle.trim(),
        arabic: customArabic.trim(),
        translation: customTranslation.trim() || customArabic.trim(),
      });
      setCustomTitle('');
      setCustomArabic('');
      setCustomTranslation('');
      setAddModalOpen(false);
    }
  };

  const selectedAddSurahMeta = SURAHS.find((s) => s.number === addSurah) ?? SURAHS[0];

  const deckFilterOptions = useMemo(
    () =>
      [
        { id: 'all', label: 'All' },
        { id: 'due', label: 'Due', count: dueCount },
        { id: 'quran', label: 'Quran' },
        { id: 'hadith', label: 'Hadith' },
      ] as const,
    [dueCount],
  );

  const renderDeckQueueContent = (closeOnPick = false) => (
    <div className="flex flex-col min-h-0 space-y-3">
      {!closeOnPick && (
        <div className="flex items-center justify-between gap-2 pb-1 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-ink truncate">Review Queue</h2>
            <p className="text-[11px] text-ink-muted tabular-nums">
              {dueCount} due · {cards.length} total
            </p>
          </div>
          <IconButton
            onClick={() => setDesktopDeckOpen(false)}
            aria-label="Collapse Hifz deck pane"
            tooltip="Collapse deck"
          >
            <SidebarSimple className="w-[18px] h-[18px]" weight="duotone" />
          </IconButton>
        </div>
      )}
      <div className="shrink-0">
        <SegmentedTabs
          ariaLabel="Filter Hifz memorization deck"
          options={deckFilterOptions}
          value={deckFilter}
          onChange={setDeckFilter}
          fullWidth
        />
      </div>

      <ScrollArea className="flex-1 min-h-0">
        {filteredCards.length === 0 ? (
          <p className="text-xs text-ink-muted py-6 text-center">
            No cards in this filter right now.
          </p>
        ) : (
          <ListContainer>
            {filteredCards.map((card) => {
              const selected = activeCard?.id === card.id;
              return (
                <ListItem
                  key={card.id}
                  compact
                  active={selected}
                  title={card.title}
                  subtitle={
                    <div className="space-y-1.5">
                      <span>
                        {formatNextReviewLabel(card.nextReviewAt, nowMs)} · {card.masteryPercent}%
                      </span>
                      <ProgressTrack value={card.masteryPercent} className="h-1" />
                    </div>
                  }
                  onClick={() => {
                    setActiveCardId(card.id);
                    if (closeOnPick) setDeckSheetOpen(false);
                  }}
                  secondaryAction={
                    <IconButton
                      tone="danger"
                      tooltip="Remove from Hifz Studio"
                      onClick={() => {
                        if (audioState.activeKey === `hifz_${card.id}`) {
                          audioController.stop();
                        }
                        removeHifzCard(card.id);
                      }}
                      aria-label={`Remove ${card.title}`}
                    >
                      <Trash className="w-4 h-4" />
                    </IconButton>
                  }
                />
              );
            })}
          </ListContainer>
        )}
        {cloudPagination.hifzHasMore && (
          <div className="pt-3 pb-1 flex justify-center">
            <Button
              variant="secondary"
              size="sm"
              disabled={loadingMoreHifz}
              onClick={() => void loadMoreHifzCards()}
            >
              <span>{loadingMoreHifz ? 'Loading more cards…' : 'Load more cards'}</span>
            </Button>
          </div>
        )}
      </ScrollArea>
    </div>
  );

  return (
    <div>
      {/* Adaptive Dual-Pane Workspace using Reusable MasterDetailLayout */}
      <MasterDetailLayout
        asidePosition="right"
        asideLabel="Hifz memorization deck"
        asideVisible={desktopDeckOpen}
        asideWidthClass="md:w-72 lg:w-[308px]"
        asideClassName="h-[calc(100dvh-var(--app-header-h)-2rem)]"
        aside={renderDeckQueueContent(false)}
      >
        <div className="space-y-3.5 sm:space-y-4">
          <PageHeader
            kicker={
              <span className="tabular-nums">
                {cards.length} Cards · {dueCount} Due Now · {avgMastery}% Average Mastery
              </span>
            }
            title="Hifz Studio"
            actions={
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  className="md:hidden"
                  onClick={() => setDeckSheetOpen(true)}
                >
                  <Stack className="w-4 h-4" weight="duotone" />
                  <span className="tabular-nums">Deck ({filteredCards.length})</span>
                </Button>
                {!desktopDeckOpen && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="hidden md:inline-flex"
                    onClick={() => setDesktopDeckOpen(true)}
                  >
                    <SidebarSimple className="w-4 h-4" />
                    <span className="tabular-nums">Deck ({filteredCards.length})</span>
                  </Button>
                )}
                <Button variant="primary" size="sm" onClick={() => setAddModalOpen(true)}>
                  <Plus className="w-4 h-4" weight="bold" />
                  <span>Add Card</span>
                </Button>
              </>
            }
          />

          {/* Mode Switcher + 30-Juz Heatmap Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <SegmentedTabs
              ariaLabel="Hifz study mode"
              options={[
                { id: 'flashcards', label: 'Flashcards' },
                { id: 'quiz', label: 'Verse Quiz', count: eligibleQuizCards.length },
              ]}
              value={studioMode}
              onChange={setStudioMode}
            />

            <div className="flex items-center gap-2 flex-wrap">
              {juzDeckFilter !== null && (
                <button
                  type="button"
                  onClick={() => setJuzDeckFilter(null)}
                  className="min-h-[44px] sm:min-h-[38px] px-3 rounded-[var(--ds-radius-control)] bg-accent/12 border border-accent/35 text-xs font-semibold text-accent tabular-nums hover:bg-accent/18"
                >
                  Filter: Juz {juzDeckFilter} ×
                </button>
              )}
              <Button
                variant={juzMapOpen ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setJuzMapOpen((v) => !v)}
              >
                <GridFour className="w-4 h-4" weight="duotone" />
                <span>30-Juz Mastery Map</span>
              </Button>
            </div>
          </div>

          {juzMapOpen && (
            <SurfaceCard padding="md" className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-semibold text-ink">
                    30-Juz Hifz Mastery Heatmap
                  </h2>
                  <p className="text-xs text-ink-muted tabular-nums">
                    {juzMasteryMap.filter((j) => j.cardCount > 0 || j.isJuzCompleted).length} / 30 Juz active · Tap any Juz to inspect or filter
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-accent/30 border border-accent/50" />
                    Strong (80%+)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-gold/25 border border-gold/50" />
                    Learning
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-subtle border border-hairline" />
                    Untouched
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-10 gap-1.5">
                {juzMasteryMap.map((juz) => {
                  const isSelected = focusedJuz === juz.juzNumber;
                  const isFiltered = juzDeckFilter === juz.juzNumber;
                  const isStrong = juz.isJuzCompleted || (juz.cardCount > 0 && juz.avgMastery >= 80);
                  const isLearning = !isStrong && juz.cardCount > 0;
                  return (
                    <button
                      key={juz.juzNumber}
                      type="button"
                      onClick={() => setFocusedJuz(juz.juzNumber)}
                      aria-label={`Juz ${juz.juzNumber}, ${juz.cardCount} cards, ${juz.avgMastery}% mastery`}
                      className={`min-h-[48px] px-1.5 py-1.5 rounded-[var(--ds-radius-inset)] border text-center transition-colors flex flex-col items-center justify-center ${
                        isSelected
                          ? 'ring-2 ring-accent border-accent bg-accent/15 text-ink'
                          : isStrong
                            ? 'bg-accent/12 border-accent/35 text-accent hover:bg-accent/18'
                            : isLearning
                              ? 'bg-gold/15 border-gold/40 text-ink hover:bg-gold/22'
                              : 'bg-subtle/50 border-hairline text-ink-muted hover:text-ink'
                      }`}
                    >
                      <span className="text-xs font-semibold tabular-nums leading-tight">
                        J{juz.juzNumber}
                        {isFiltered ? ' ·' : ''}
                      </span>
                      <span className="text-[10px] tabular-nums opacity-85 leading-tight mt-0.5">
                        {juz.cardCount > 0
                          ? `${juz.avgMastery}%`
                          : juz.isJuzCompleted
                            ? 'Done'
                            : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeJuzSummary && (
                <div className="pt-3 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink tabular-nums">
                      Juz {activeJuzSummary.juzNumber} · {activeJuzSummary.arabicName}
                    </p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      Starts {activeJuzSummary.startRef} (Page {activeJuzSummary.startPage}) ·{' '}
                      {activeJuzSummary.cardCount} cards · {activeJuzSummary.masteredCount} mastered ·{' '}
                      {activeJuzSummary.dueCount} due
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        setJuzDeckFilter((prev) =>
                          prev === activeJuzSummary.juzNumber ? null : activeJuzSummary.juzNumber,
                        )
                      }
                    >
                      <span>
                        {juzDeckFilter === activeJuzSummary.juzNumber
                          ? 'Show All Juz'
                          : `Filter Juz ${activeJuzSummary.juzNumber}`}
                      </span>
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => openQuranJuz(activeJuzSummary.juzNumber)}
                    >
                      <BookOpen className="w-4 h-4" weight="duotone" />
                      <span>Read Juz {activeJuzSummary.juzNumber}</span>
                    </Button>
                  </div>
                </div>
              )}
            </SurfaceCard>
          )}

          <section className="space-y-3.5">
            {studioMode === 'quiz' ? (
              activeQuizQuestion ? (
                <SurfaceCard padding="md" className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-hairline">
                    <div className="min-w-0">
                      <p className="text-xs text-ink-muted tabular-nums">
                        Verse Completion Quiz · {activeQuizQuestion.referenceKey} · Session{' '}
                        {quizStats.correct}/{quizStats.answered}
                      </p>
                      <h2 className="mt-0.5 type-heading font-semibold text-ink truncate">
                        {activeQuizQuestion.title}
                      </h2>
                    </div>
                    {activeQuizCard && (() => {
                      const coords =
                        activeQuizCard.surahNumber && activeQuizCard.ayahNumber
                          ? {
                              surahNumber: activeQuizCard.surahNumber,
                              ayahNumber: activeQuizCard.ayahNumber,
                            }
                          : parseQuranVerseKey(activeQuizCard.referenceKey);
                      if (!coords) return null;
                      const url = getAyahAudioUrl(
                        coords.surahNumber,
                        coords.ayahNumber,
                        state.preferences.reciter,
                      );
                      const playingQuiz =
                        audioState.activeKey === `hifz_quiz_${activeQuizCard.id}` &&
                        audioState.isPlaying;
                      return (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            audioController.play({
                              key: `hifz_quiz_${activeQuizCard.id}`,
                              url,
                              title: activeQuizQuestion.title,
                              playbackRate: state.preferences.playbackSpeed,
                              repeatCount: 1,
                            })
                          }
                        >
                          {playingQuiz ? (
                            <Pause className="w-4 h-4" weight="fill" />
                          ) : (
                            <Play className="w-4 h-4" weight="fill" />
                          )}
                          <span>{playingQuiz ? 'Pause' : 'Hear Ayah'}</span>
                        </Button>
                      );
                    })()}
                  </div>

                  <div className="rounded-[var(--ds-radius-inset)] bg-subtle/45 p-[var(--ds-card-pad-sm)] space-y-2">
                    <p className="text-xs text-ink-muted flex items-center gap-1.5">
                      <Question className="w-3.5 h-3.5 text-accent" weight="duotone" />
                      <span>Choose the accurate continuation of this Ayah:</span>
                    </p>
                    <p
                      dir="rtl"
                      className="font-uthmani elder-arabic text-2xl sm:text-3xl text-right leading-[2.2] text-ink"
                    >
                      {activeQuizQuestion.arabicStem}{' '}
                      <span className="text-accent font-sans text-lg align-middle">…</span>
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    {activeQuizQuestion.options.map((opt) => {
                      const answered = quizSelectedOptionId !== null;
                      const isPicked = quizSelectedOptionId === opt.id;
                      const isCorrect = opt.isCorrect;

                      let toneClass =
                        'bg-surface border-hairline-strong text-ink hover:border-accent/50 hover:bg-subtle/40';
                      if (answered) {
                        if (isCorrect) {
                          toneClass = 'bg-accent/12 border-accent text-ink';
                        } else if (isPicked) {
                          toneClass = 'bg-danger/10 border-danger/50 text-danger';
                        } else {
                          toneClass = 'bg-surface border-hairline text-ink-muted opacity-70';
                        }
                      }

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={answered}
                          onClick={() => handleSelectQuizOption(opt.id)}
                          className={`min-h-[52px] w-full rounded-[var(--ds-radius-control)] border px-4 py-3 flex items-center justify-between gap-3 transition-colors text-right ${toneClass}`}
                        >
                          <div className="shrink-0 flex items-center gap-1.5">
                            {answered && isCorrect && (
                              <CheckCircle className="w-5 h-5 text-accent" weight="fill" />
                            )}
                            {answered && isPicked && !isCorrect && (
                              <XCircle className="w-5 h-5 text-danger" weight="fill" />
                            )}
                            {answered && (
                              <span className="text-[11px] font-medium text-ink-muted tabular-nums">
                                {opt.sourceRef}
                              </span>
                            )}
                          </div>
                          <span
                            dir="rtl"
                            className="font-uthmani elder-arabic text-xl sm:text-2xl leading-[2] flex-1 text-right"
                          >
                            {opt.arabicTail}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-hairline flex flex-wrap items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => setQuizShowMeaning((v) => !v)}
                      className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 text-xs font-semibold text-accent"
                    >
                      {quizShowMeaning ? <EyeSlash className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      <span>{quizShowMeaning ? 'Hide Meaning Hint' : 'Show Meaning Hint'}</span>
                    </button>

                    {quizSelectedOptionId !== null && (
                      <Button variant="primary" size="sm" onClick={handleNextQuizQuestion}>
                        <span>Next Verse Quiz</span>
                      </Button>
                    )}
                  </div>

                  {quizShowMeaning && (
                    <p className="text-sm elder-body text-ink-body leading-relaxed bg-subtle/40 rounded-[var(--ds-radius-inset)] px-3.5 py-2.5">
                      {activeQuizQuestion.translationHint}
                    </p>
                  )}
                </SurfaceCard>
              ) : (
                <EmptyState
                  title="No eligible Ayahs for Verse Quiz"
                  description={
                    juzDeckFilter !== null
                      ? `No Quran Ayahs with 4+ Arabic words are in Juz ${juzDeckFilter} yet. Clear the Juz filter or add a longer Ayah.`
                      : 'Add any Quran Ayah with at least 4 Arabic words to practice interactive Verse Completion Quizzes.'
                  }
                  action={
                    <div className="flex items-center gap-2 flex-wrap justify-center">
                      {juzDeckFilter !== null && (
                        <Button variant="secondary" onClick={() => setJuzDeckFilter(null)}>
                          Clear Juz Filter
                        </Button>
                      )}
                      <Button variant="primary" onClick={() => setStudioMode('flashcards')}>
                        Back to Flashcards
                      </Button>
                    </div>
                  }
                />
              )
            ) : activeCard ? (
              <SwipeableHifzCard key={activeCard.id} onSwipeRate={handleRate}>
                <SurfaceCard padding="md" className="space-y-4">
                    {/* Card Header & Mask Mode */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-hairline">
                      <div className="min-w-0">
                        <p className="text-xs text-ink-muted tabular-nums">
                          {activeCard.type === 'quran' ? 'Quran Ayah' : 'Authentic Hadith'} ·{' '}
                          {formatNextReviewLabel(activeCard.nextReviewAt, nowMs)} · Mastery{' '}
                          {activeCard.masteryPercent}%
                        </p>
                        <h2 className="mt-0.5 type-heading font-semibold text-ink truncate">
                          {activeCard.title}
                        </h2>
                      </div>

                      <SegmentedTabs
                        ariaLabel="Recall mask mode"
                        options={MASK_OPTIONS}
                        value={maskMode}
                        onChange={setMaskMode}
                      />
                    </div>

                    {/* Focused Interactive Arabic Recall Stage — Flat Tonal Surface */}
                    <div className="space-y-2.5">
                      <div className="rounded-[var(--ds-radius-inset)] bg-subtle/45 p-[var(--ds-card-pad-sm)] min-h-[116px] flex flex-col justify-center">
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <p className="text-xs text-ink-muted">
                            {maskMode === 'full'
                              ? 'Read attentively and listen to the loop below before testing recall.'
                              : 'Recite from memory — tap any obscured word to peek.'}
                          </p>
                          {activeCard.type === 'quran' && maskMode === 'full' && (
                            <button
                              type="button"
                              onClick={() => setShowTajweed((v) => !v)}
                              className={`min-h-[44px] sm:min-h-[34px] px-2.5 rounded-[var(--ds-radius-inset)] text-xs font-medium inline-flex items-center gap-1.5 border transition-colors shrink-0 ${
                                showTajweed
                                  ? 'bg-accent/12 border-accent/40 text-accent'
                                  : 'bg-surface border-hairline text-ink-muted hover:text-ink'
                              }`}
                              aria-pressed={showTajweed}
                            >
                              <Palette className="w-3.5 h-3.5" weight={showTajweed ? 'fill' : 'regular'} />
                              <span>Tajweed</span>
                            </button>
                          )}
                        </div>

                        {maskMode === 'full' &&
                        activeCard.type === 'quran' &&
                        showTajweed &&
                        resolvedTajweedHtml ? (
                          <p
                            dir="rtl"
                            className="font-uthmani elder-arabic text-2xl sm:text-3xl text-right leading-[2.2] text-ink"
                          >
                            <TajweedText
                              tajweedHtml={resolvedTajweedHtml}
                              fallbackText={activeCard.arabic}
                            />
                          </p>
                        ) : (
                          <div
                            dir="rtl"
                            className="font-uthmani elder-arabic text-2xl sm:text-3xl text-right leading-[2.2] flex flex-wrap gap-x-2 gap-y-2 justify-start"
                          >
                            {words.map((word, idx) => {
                              const hidden = isWordHidden(idx);
                              return (
                                <button
                                  key={`${activeCard.id}_${idx}`}
                                  type="button"
                                  onClick={() => toggleRevealWord(idx)}
                                  className={`min-h-[44px] rounded-[var(--ds-radius-inset)] px-2.5 py-0.5 transition-[transform,opacity,background-color] duration-150 active:scale-95 ${
                                    hidden
                                      ? 'bg-surface/85 opacity-90 scale-[0.985] text-transparent select-none hover:bg-accent/15 border border-hairline'
                                      : 'opacity-100 scale-100 text-ink hover:bg-surface/75 border border-transparent'
                                  }`}
                                >
                                  {word}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {maskMode === 'full' &&
                        activeCard.type === 'quran' &&
                        showTajweed &&
                        resolvedTajweedHtml && <TajweedLegendBar />}
                    </div>

                    {/* Toggleable Meaning */}
                    <div className="pt-3 border-t border-hairline">
                      <button
                        type="button"
                        onClick={() => setShowTranslation((v) => !v)}
                        className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1.5 text-xs font-semibold text-accent"
                      >
                        {showTranslation ? (
                          <EyeSlash className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                        <span>{showTranslation ? 'Hide English Meaning' : 'Show English Meaning'}</span>
                      </button>
                      {showTranslation && (
                        <p className="mt-1 text-sm elder-body text-ink-body leading-relaxed max-w-[65ch]">
                          {activeCard.translation}
                        </p>
                      )}
                    </div>

                    {/* Thumb-Friendly Audio Repetition Trainer — Hairline Separated */}
                    {resolvedAudioUrl && (
                      <div className="pt-3 border-t border-hairline space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Button variant="primary" size="sm" onClick={handlePlayLoop}>
                              {isPlayingCard ? (
                                <Pause className="w-4 h-4" weight="fill" />
                              ) : (
                                <Play className="w-4 h-4" weight="fill" />
                              )}
                              <span>{isPlayingCard ? 'Pause Loop' : 'Play Loop'}</span>
                            </Button>
                            {revealedWordIndices.size > 0 && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setRevealedWordIndices(new Set())}
                              >
                                <ArrowCounterClockwise className="w-4 h-4" />
                                <span>Re-mask</span>
                              </Button>
                            )}
                          </div>

                          <div
                            onPointerDownCapture={(e) => e.stopPropagation()}
                            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
                          >
                            <Repeat className="w-4 h-4 text-ink-muted shrink-0 mr-0.5" />
                            {[1, 3, 5, 10, -1].map((count) => (
                              <button
                                key={count}
                                type="button"
                                onClick={() => {
                                  setLoopCount(count);
                                  if (isPlayingCard) audioController.setRepeatMode(count);
                                }}
                                className={`min-w-[44px] min-h-[44px] sm:min-w-[40px] sm:min-h-[38px] px-2.5 rounded-[var(--ds-radius-control)] text-xs tabular-nums font-semibold transition-colors active:scale-[0.96] ${
                                  loopCount === count
                                    ? 'bg-accent text-accent-ink'
                                    : 'bg-subtle text-ink-muted hover:text-ink'
                                }`}
                              >
                                {count === -1 ? '∞' : `${count}x`}
                              </button>
                            ))}
                          </div>
                        </div>
                        {activeCard.type === 'quran' && (
                          <p className="text-[11px] text-ink-muted">
                            Reciter: <span className="font-medium text-ink">{activeReciterName}</span> ·{' '}
                            {state.preferences.playbackSpeed}x speed
                          </p>
                        )}
                      </div>
                    )}

                    {/* Compact SM-2 Spaced Repetition Rating Bar */}
                    <div className="pt-3 border-t border-hairline space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-medium text-ink-muted">
                          Rate your recall to schedule next review:
                        </p>
                        <span className="sm:hidden text-[11px] text-ink-muted">
                          Swipe card right: Good · left: Again
                        </span>
                        <span className="hidden sm:inline text-[11px] text-ink-muted">
                          Shortcuts: Space play · M mode · A / H / G / E rate
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <button
                          type="button"
                          onClick={() => handleRate(1)}
                          className="min-h-[48px] px-3 py-2 rounded-[var(--ds-radius-control)] border border-danger/30 bg-danger/8 text-danger hover:bg-danger/15 transition-all active:scale-[0.97] flex flex-col items-center justify-center"
                        >
                          <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                            <span>Again</span>
                            <kbd className="hidden sm:inline text-[10px] font-mono opacity-65">A</kbd>
                          </span>
                          <span className="text-[11px] opacity-80 tabular-nums">10 min</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRate(3)}
                          className="min-h-[48px] px-3 py-2 rounded-[var(--ds-radius-control)] border border-warning/30 bg-warning/8 text-warning hover:bg-warning/15 transition-all active:scale-[0.97] flex flex-col items-center justify-center"
                        >
                          <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                            <span>Hard</span>
                            <kbd className="hidden sm:inline text-[10px] font-mono opacity-65">H</kbd>
                          </span>
                          <span className="text-[11px] opacity-80">Soon</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRate(4)}
                          className="min-h-[48px] px-3 py-2 rounded-[var(--ds-radius-control)] border border-accent/30 bg-accent/10 text-accent hover:bg-accent/18 transition-all active:scale-[0.97] flex flex-col items-center justify-center"
                        >
                          <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                            <span>Good</span>
                            <kbd className="hidden sm:inline text-[10px] font-mono opacity-65">G</kbd>
                          </span>
                          <span className="text-[11px] opacity-80">Next Step</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRate(5)}
                          className="min-h-[48px] px-3 py-2 rounded-[var(--ds-radius-control)] bg-accent text-accent-ink hover:opacity-92 transition-all active:scale-[0.97] flex flex-col items-center justify-center"
                        >
                          <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                            <span>Easy</span>
                            <kbd className="hidden sm:inline text-[10px] font-mono opacity-75">E</kbd>
                          </span>
                          <span className="text-[11px] opacity-85">Mastered</span>
                        </button>
                      </div>
                    </div>
                  </SurfaceCard>
              </SwipeableHifzCard>
          ) : (
            <EmptyState
              title={deckFilter === 'due' ? 'All caught up for today' : 'Your Hifz deck is empty'}
              description={
                deckFilter === 'due'
                  ? 'Every scheduled Ayah and Hadith has been reviewed. Switch to All Cards to practice ahead.'
                  : 'Add any Quran Ayah or Authentic Hadith to start structured memorization.'
              }
              action={
                <Button
                  variant="primary"
                  onClick={() =>
                    deckFilter === 'due' ? setDeckFilter('all') : setAddModalOpen(true)
                  }
                >
                  {deckFilter === 'due' ? 'View All Cards' : 'Add First Card'}
                </Button>
              }
            />
          )}
          </section>
        </div>
      </MasterDetailLayout>

      {/* Mobile Deck Queue BottomSheet */}
      <BottomSheet
        open={deckSheetOpen}
        onClose={() => setDeckSheetOpen(false)}
        title="Review Queue"
        subtitle={`${cards.length} cards · ${dueCount} due for review`}
        footer={
          <Button variant="secondary" fullWidth onClick={() => setDeckSheetOpen(false)}>
            Close
          </Button>
        }
      >
        {renderDeckQueueContent(true)}
      </BottomSheet>

      {/* Add Card BottomSheet / Dialog */}
      <BottomSheet
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add to Hifz Studio"
        subtitle="Memorize any Quran Ayah, authentic Hadith, or Dua"
        footer={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAddModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="add-hifz-card-form"
              variant="primary"
              className="flex-1"
              disabled={addingLoading}
            >
              {addingLoading ? 'Fetching Ayah…' : 'Add Card'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <SegmentedTabs
            ariaLabel="Card type"
            options={[
              { id: 'quran', label: 'Quran Ayah' },
              { id: 'hadith', label: 'Hadith, Dua, or Custom' },
            ]}
            value={addType}
            onChange={setAddType}
            fullWidth
          />

          <form id="add-hifz-card-form" onSubmit={handleAddCardSubmit} className="space-y-4">
            {addType === 'quran' ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1.5">Surah</label>
                  <select
                    value={addSurah}
                    onChange={(e) => {
                      setAddSurah(Number(e.target.value));
                      setAddAyahInput('1');
                    }}
                    className="w-full min-h-[44px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
                  >
                    {SURAHS.map((s) => (
                      <option key={s.number} value={s.number}>
                        {s.number}. {s.englishName} ({s.ayahCount} Ayahs)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1.5">
                    Ayah Number (1 – {selectedAddSurahMeta.ayahCount})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={selectedAddSurahMeta.ayahCount}
                    value={addAyahInput}
                    onChange={(e) => setAddAyahInput(e.target.value)}
                    onBlur={() => {
                      const parsed = Number.parseInt(addAyahInput, 10);
                      const clamped = Number.isFinite(parsed)
                        ? Math.max(1, Math.min(selectedAddSurahMeta.ayahCount, parsed))
                        : 1;
                      setAddAyahInput(String(clamped));
                    }}
                    className="w-full min-h-[44px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-3.5 py-2.5 text-sm text-ink tabular-nums"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1.5">
                    Title / Reference
                  </label>
                  <input
                    type="text"
                    required
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="e.g., Nawawi 40 · Hadith 13"
                    className="w-full min-h-[44px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1.5">
                    Arabic Text
                  </label>
                  <textarea
                    required
                    rows={3}
                    dir="rtl"
                    value={customArabic}
                    onChange={(e) => setCustomArabic(e.target.value)}
                    placeholder="أدخل النص العربي هنا..."
                    className="w-full rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-3.5 py-2.5 text-base font-uthmani text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1.5">
                    English Meaning
                  </label>
                  <textarea
                    rows={2}
                    value={customTranslation}
                    onChange={(e) => setCustomTranslation(e.target.value)}
                    placeholder="English translation..."
                    className="w-full rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
                  />
                </div>
              </>
            )}
          </form>
        </div>
      </BottomSheet>
    </div>
  );
};
