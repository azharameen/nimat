import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Brain,
  Copy,
  FolderSimple,
  Microphone,
  PushPin,
  Repeat,
  ShareNetwork,
  SidebarSimple,
  Sparkle,
} from '@phosphor-icons/react';
import { getJuzForMushafPage, JUZ_METADATA, RECITERS, SURAHS } from '../data/surahs';
import { useApp } from '../context/AppContext';
import { useChrome } from '../context/ChromeContext';
import { useRemoteConfig } from '../context/RemoteConfigContext';
import { audioController, type AudioPlaybackState } from '../services/audioController';
import { logAppEvent } from '../services/firebaseTelemetry';
import {
  fetchJuzContent,
  fetchPageContent,
  fetchSurahContent,
  getOfflineCachedSurahNumbers,
} from '../services/quranApi';
import { toSafeFirestoreId } from '../services/syncRepository';
import type {
  AudioRangeConfig,
  AyahData,
  QuranBrowseMode,
  SurahContent,
} from '../types/app';
import {
  BismillahOrnament,
  BottomSheet,
  Button,
  IconButton,
  IlluminatedSurahBanner,
  ListContainer,
  ListItem,
  MasterDetailLayout,
  SkeletonCard,
  SurfaceCard,
} from './ui';
import { BookmarkFolderSheet } from './BookmarkFolderSheet';
import { AudioRangeSheet, CompactAudioDock } from './quran/AudioDockAndRepeatSheet';
import { AyahStudyDrawer, type StudyDrawerTab } from './quran/AyahStudyDrawer';
import { DisplaySettingsDrawer } from './quran/DisplaySettingsDrawer';
import { type ActiveWordSelection } from './quran/InteractiveArabicText';
import { MushafBookView } from './quran/MushafBookView';
import { PinCompareDrawer } from './quran/PinCompareDrawer';
import { QuranMultiAxisIndex } from './quran/QuranMultiAxisIndex';
import { QuranReaderToolbar } from './quran/QuranReaderToolbar';
import { QuranVerseListView } from './quran/QuranVerseListView';
import { SajdahGuidanceSheet } from './quran/SajdahGuidanceSheet';
import { SurahInfoDrawer } from './quran/SurahInfoDrawer';
import type { SajdahRuleMeta } from '../services/sajdahRegistry';

const VERSES_PER_PAGE = 25;

export const QuranReader: React.FC = () => {
  const {
    state,
    updatePreferences,
    setTheme,
    isAutoNightActive,
    autoNightUntilLabel,
    recordReadingActivity,
    recordPagesRead,
    recordReadingMinutes,
    targetQuranBrowse,
    toggleBookmark,
    isBookmarked,
    togglePinVerse,
    isVersePinned,
    addToHifz,
    askScholarWithContext,
    openShareCard,
    openRecitationCoach,
    showToast,
  } = useApp();
  const { chromeHidden, focusMode, sidebarCollapsed, setChromeHidden, toggleFocusMode } =
    useChrome();
  const { config: remoteConfig } = useRemoteConfig();

  const { preferences, notes } = state;
  const effectiveArabicFontSize = preferences.elderComfort
    ? Math.max(preferences.arabicFontSize, 34)
    : preferences.arabicFontSize;
  const effectiveTranslationFontSize = preferences.elderComfort
    ? Math.max(preferences.translationFontSize, 17)
    : preferences.translationFontSize;
  const autoNightStatusNote =
    isAutoNightActive && autoNightUntilLabel
      ? `Auto-Night active until Fajr (${autoNightUntilLabel})`
      : preferences.autoNightMode && autoNightUntilLabel
        ? `Daylight theme active until Maghrib (${autoNightUntilLabel})`
        : null;
  const effectiveWordAudioOnTap = preferences.wordAudioOnTap && remoteConfig.wordAudioEnabled;
  const effectiveLayout =
    !remoteConfig.featureFlagWordByWord && preferences.layout === 'wordByWord'
      ? 'verseByVerse'
      : preferences.layout;

  // In Mushaf reading mode, load whole Surah or enclosing Juz cleanly (never an isolated 1-page dead end)
  const [browseMode, setBrowseMode] = useState<QuranBrowseMode>(() => {
    if (preferences.layout === 'mushaf' && targetQuranBrowse.mode.kind === 'page') {
      return {
        kind: 'juz',
        juzNumber: getJuzForMushafPage(targetQuranBrowse.mode.pageNumber),
      };
    }
    return targetQuranBrowse.mode;
  });

  const [targetMushafPage, setTargetMushafPage] = useState<number | null>(() =>
    preferences.layout === 'mushaf' && targetQuranBrowse.mode.kind === 'page'
      ? targetQuranBrowse.mode.pageNumber
      : null,
  );
  const [pendingScrollMushafPage, setPendingScrollMushafPage] = useState<number | null>(() =>
    preferences.layout === 'mushaf' && targetQuranBrowse.mode.kind === 'page'
      ? targetQuranBrowse.mode.pageNumber
      : null,
  );

  const [surahContent, setSurahContent] = useState<SurahContent | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [pendingScrollAyah, setPendingScrollAyah] = useState<number | null>(
    targetQuranBrowse.ayahNumber ?? null,
  );
  const [pendingScrollVerseKey, setPendingScrollVerseKey] = useState<string | null>(null);

  // Drawers & Sheets
  const [indexSheetOpen, setIndexSheetOpen] = useState<boolean>(false);
  const [settingsSheetOpen, setSettingsSheetOpen] = useState<boolean>(false);
  const [desktopPaneOpen, setDesktopPaneOpen] = useState<boolean>(true);
  const [surahInfoNumber, setSurahInfoNumber] = useState<number | null>(null);
  const [pinDrawerOpen, setPinDrawerOpen] = useState<boolean>(false);
  const [repeatSheetOpen, setRepeatSheetOpen] = useState<boolean>(false);
  const [studyAyahIndex, setStudyAyahIndex] = useState<number | null>(null);
  const [studyInitialTab, setStudyInitialTab] = useState<StudyDrawerTab>('tafsir');
  const [actionSheetAyah, setActionSheetAyah] = useState<AyahData | null>(null);
  const [folderPickerBookmarkId, setFolderPickerBookmarkId] = useState<string | null>(null);
  const [focusedAyahIndex, setFocusedAyahIndex] = useState<number>(0);

  // Interactive Word Popover & Sajdah Guidance Sheet
  const [activeWordSelection, setActiveWordSelection] = useState<ActiveWordSelection | null>(null);
  const [activeSajdah, setActiveSajdah] = useState<SajdahRuleMeta | null>(null);

  // Offline cache & audio state
  const [cachedSurahs, setCachedSurahs] = useState<number[]>([]);
  const [audioState, setAudioState] = useState<AudioPlaybackState>(() =>
    audioController.getState(),
  );
  const [rangeConfig, setRangeConfig] = useState<AudioRangeConfig>({
    enabled: false,
    fromAyah: 1,
    toAyah: 7,
    repeatPerVerse: 1,
    repeatRange: 1,
    delaySeconds: 0,
  });

  const rangeConfigRef = useRef(rangeConfig);
  rangeConfigRef.current = rangeConfig;
  const rangeLoopsRemainingRef = useRef<number>(0);
  const mountedRef = useRef(true);
  const lastRecordedKeyRef = useRef<string>('');
  const recordedPagesSessionRef = useRef<Set<number>>(new Set());
  const lastScrollYRef = useRef(0);

  const selectedSurahNum =
    browseMode.kind === 'surah'
      ? browseMode.surahNumber
      : surahContent?.surahNumber ?? 1;

  const surahMeta = useMemo(
    () => SURAHS.find((s) => s.number === selectedSurahNum) ?? SURAHS[0],
    [selectedSurahNum],
  );

  const translationIdsKey = (preferences.translationIds ?? [20]).join(',');

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Reading minutes tracker (gentle 60s cadence while visible)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        recordReadingMinutes(1);
      }
    }, 60_000);
    return () => window.clearInterval(id);
  }, [recordReadingMinutes]);

  // Dismiss open word popover on outside click or Escape
  useEffect(() => {
    if (!activeWordSelection) return;
    const dismiss = () => setActiveWordSelection(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveWordSelection(null);
    };
    window.addEventListener('click', dismiss);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', dismiss);
      window.removeEventListener('keydown', onKey);
    };
  }, [activeWordSelection]);

  // Scroll-direction auto-hiding chrome on mobile viewports
  useEffect(() => {
    const handleScroll = () => {
      if (focusMode) return;
      if (window.innerWidth >= 768) {
        setChromeHidden(false);
        return;
      }
      const currentY = window.scrollY;
      const delta = currentY - lastScrollYRef.current;
      if (currentY < 72) {
        setChromeHidden(false);
      } else if (delta > 16 && currentY > 110) {
        setChromeHidden(true);
      } else if (delta < -14) {
        setChromeHidden(false);
      }
      lastScrollYRef.current = currentY;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [focusMode, setChromeHidden]);

  // Sync external deep-link navigation (Surah:Ayah, Juz, Page)
  useEffect(() => {
    if (preferences.layout === 'mushaf' && targetQuranBrowse.mode.kind === 'page') {
      const targetPage = targetQuranBrowse.mode.pageNumber;
      setBrowseMode({
        kind: 'juz',
        juzNumber: getJuzForMushafPage(targetPage),
      });
      setTargetMushafPage(targetPage);
      setPendingScrollMushafPage(targetPage);
      setPageIndex(0);
      setPendingScrollAyah(null);
      setPendingScrollVerseKey(null);
      return;
    }

    setBrowseMode(targetQuranBrowse.mode);
    setTargetMushafPage(null);
    setPendingScrollMushafPage(null);

    if (targetQuranBrowse.mode.kind === 'surah' && targetQuranBrowse.ayahNumber) {
      const targetPage = Math.max(
        0,
        Math.floor((targetQuranBrowse.ayahNumber - 1) / VERSES_PER_PAGE),
      );
      setPageIndex(targetPage);
      setPendingScrollAyah(targetQuranBrowse.ayahNumber);
      setPendingScrollVerseKey(
        `${targetQuranBrowse.mode.surahNumber}:${targetQuranBrowse.ayahNumber}`,
      );
    } else {
      setPageIndex(0);
      setPendingScrollAyah(null);
      setPendingScrollVerseKey(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetQuranBrowse]);

  useEffect(() => audioController.subscribe(setAudioState), []);

  useEffect(() => {
    void getOfflineCachedSurahNumbers().then(setCachedSurahs);
  }, [surahContent]);

  // Load Quran content by active browseMode (Surah / Juz / Page) + active translationIds
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setActiveWordSelection(null);

    const transIds = preferences.translationIds?.length ? preferences.translationIds : [20];
    const loader =
      browseMode.kind === 'surah'
        ? fetchSurahContent(browseMode.surahNumber, preferences.reciter, false, transIds)
        : browseMode.kind === 'juz'
          ? fetchJuzContent(browseMode.juzNumber, preferences.reciter, transIds)
          : fetchPageContent(browseMode.pageNumber, preferences.reciter, transIds);

    loader
      .then((content) => {
        if (!active) return;
        setSurahContent(content);
        setLoading(false);

        const maxLen = content.ayahs.length;
        setRangeConfig((prev) => ({
          ...prev,
          enabled: false,
          fromAyah: 1,
          toAyah: Math.max(1, maxLen),
        }));

        const modeKey =
          browseMode.kind === 'surah'
            ? `s:${browseMode.surahNumber}`
            : browseMode.kind === 'juz'
              ? `j:${browseMode.juzNumber}`
              : `p:${browseMode.pageNumber}`;

        if (lastRecordedKeyRef.current !== modeKey && content.ayahs.length > 0) {
          lastRecordedKeyRef.current = modeKey;
          const firstAyah = content.ayahs[0];
          const sNum = firstAyah.surahNumber ?? content.surahNumber;
          const aNum =
            browseMode.kind === 'surah' && pendingScrollAyah
              ? pendingScrollAyah
              : firstAyah.numberInSurah;
          recordReadingActivity(sNum, aNum, 1);

          const mushafPage = firstAyah.page;
          if (mushafPage && !recordedPagesSessionRef.current.has(mushafPage)) {
            recordedPagesSessionRef.current.add(mushafPage);
            recordPagesRead(1);
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load Quran section.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    browseMode,
    preferences.reciter,
    translationIdsKey,
    recordReadingActivity,
    recordPagesRead,
  ]);

  // Pagination for Translation & Word-by-Word modes (Mushaf uses continuous progressive scroll)
  const totalPages = useMemo(() => {
    if (!surahContent) return 1;
    if (browseMode.kind === 'page' || preferences.layout === 'mushaf') return 1;
    return Math.max(1, Math.ceil(surahContent.ayahs.length / VERSES_PER_PAGE));
  }, [surahContent, browseMode.kind, preferences.layout]);

  const visibleAyahs = useMemo(() => {
    if (!surahContent) return [];
    if (browseMode.kind === 'page' || preferences.layout === 'mushaf') {
      return surahContent.ayahs;
    }
    const start = pageIndex * VERSES_PER_PAGE;
    return surahContent.ayahs.slice(start, start + VERSES_PER_PAGE);
  }, [surahContent, pageIndex, browseMode.kind, preferences.layout]);

  // If switching into Mushaf from an isolated 'page' browseMode, normalize into its enclosing Juz
  useEffect(() => {
    if (preferences.layout !== 'mushaf') return;
    if (browseMode.kind === 'page') {
      const targetPage = browseMode.pageNumber;
      setTargetMushafPage(targetPage);
      setPendingScrollMushafPage(targetPage);
      setBrowseMode({
        kind: 'juz',
        juzNumber: getJuzForMushafPage(targetPage),
      });
    }
  }, [preferences.layout, browseMode]);

  // Scroll to target Ayah when jumping directly (e.g. from ⌘K 2:255 or Ayah Jump)
  useEffect(() => {
    const targetKey =
      pendingScrollVerseKey ??
      (browseMode.kind === 'surah' && pendingScrollAyah
        ? `${browseMode.surahNumber}:${pendingScrollAyah}`
        : null);
    if (loading || !surahContent || !targetKey) return;
    const matched = surahContent.ayahs.find((a) => a.verseKey === targetKey);
    if (!matched) return;

    if (preferences.layout === 'mushaf' && matched.page) {
      setTargetMushafPage(matched.page);
    }

    const timer = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-verse-key="${targetKey}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setPendingScrollAyah(null);
      setPendingScrollVerseKey(null);
    }, 140);
    return () => window.clearTimeout(timer);
  }, [
    loading,
    surahContent,
    pendingScrollAyah,
    pendingScrollVerseKey,
    browseMode,
    pageIndex,
    preferences.layout,
  ]);

  // Scroll smoothly to a target Mushaf page once loaded in continuous Juz/Surah stream
  useEffect(() => {
    if (loading || !surahContent || preferences.layout !== 'mushaf' || !pendingScrollMushafPage) {
      return;
    }
    const timer = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-mushaf-page="${pendingScrollMushafPage}"]`,
      );
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setPendingScrollMushafPage(null);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [loading, surahContent, preferences.layout, pendingScrollMushafPage]);

  // Auto-scroll active verse into view while audio recites
  useEffect(() => {
    if (!preferences.autoScrollAudio || !audioState.activeKey || !audioState.isPlaying) return;
    const timer = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-verse-key="${audioState.activeKey}"]`,
      );
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [audioState.activeKey, audioState.isPlaying, preferences.autoScrollAudio]);

  // Record pages read when paginating or scrolling across Mushaf pages
  const handleVisibleMushafPageChange = useCallback(
    (pageNumber: number) => {
      if (pageNumber >= 1 && !recordedPagesSessionRef.current.has(pageNumber)) {
        recordedPagesSessionRef.current.add(pageNumber);
        recordPagesRead(1);
      }
    },
    [recordPagesRead],
  );

  useEffect(() => {
    if (preferences.layout === 'mushaf') return;
    const firstPage = visibleAyahs[0]?.page;
    if (firstPage && !recordedPagesSessionRef.current.has(firstPage)) {
      recordedPagesSessionRef.current.add(firstPage);
      recordPagesRead(1);
    }
  }, [preferences.layout, visibleAyahs, recordPagesRead]);

  // Navigation handlers
  const selectSurah = useCallback((surahNumber: number, ayahNumber = 1) => {
    setBrowseMode({ kind: 'surah', surahNumber });
    setTargetMushafPage(null);
    setPendingScrollMushafPage(null);
    const targetPage = Math.max(0, Math.floor((ayahNumber - 1) / VERSES_PER_PAGE));
    setPageIndex(targetPage);
    setPendingScrollAyah(ayahNumber > 1 ? ayahNumber : null);
    setPendingScrollVerseKey(ayahNumber > 1 ? `${surahNumber}:${ayahNumber}` : null);
    setIndexSheetOpen(false);
    if (ayahNumber <= 1) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  const selectJuz = useCallback((juzNumber: number) => {
    setBrowseMode({ kind: 'juz', juzNumber });
    setTargetMushafPage(null);
    setPendingScrollMushafPage(null);
    setPageIndex(0);
    setPendingScrollAyah(null);
    setPendingScrollVerseKey(null);
    setIndexSheetOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const selectPage = useCallback(
    (pageNumber: number) => {
      const safePage = Math.max(1, Math.min(604, pageNumber));
      setIndexSheetOpen(false);

      if (preferences.layout === 'mushaf') {
        const alreadyLoaded = Boolean(surahContent?.ayahs.some((a) => a.page === safePage));
        setTargetMushafPage(safePage);
        setPendingScrollMushafPage(safePage);
        setPendingScrollAyah(null);
        setPendingScrollVerseKey(null);
        if (!alreadyLoaded) {
          setBrowseMode({
            kind: 'juz',
            juzNumber: getJuzForMushafPage(safePage),
          });
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }
        return;
      }

      setBrowseMode({ kind: 'page', pageNumber: safePage });
      setPageIndex(0);
      setPendingScrollAyah(null);
      setPendingScrollVerseKey(null);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [preferences.layout, surahContent],
  );

  const jumpToAyahInCurrent = useCallback(
    (ayahNumber: number) => {
      if (browseMode.kind !== 'surah') return;
      const targetPage = Math.max(0, Math.floor((ayahNumber - 1) / VERSES_PER_PAGE));
      setPageIndex(targetPage);
      setPendingScrollAyah(ayahNumber);
      setPendingScrollVerseKey(`${browseMode.surahNumber}:${ayahNumber}`);
      setIndexSheetOpen(false);
    },
    [browseMode],
  );

  // Audio playback with full Range Repeat FSM + Prev/Next hooks
  const playAyahAtIndex = useCallback(
    (index: number, forceRestart = false) => {
      if (!surahContent || index < 0 || index >= surahContent.ayahs.length) return;
      const ayah = surahContent.ayahs[index];
      if (!ayah.audioUrl) return;

      const sNum = ayah.surahNumber ?? surahContent.surahNumber;
      const sName = SURAHS.find((s) => s.number === sNum)?.englishName ?? surahMeta.englishName;

      recordReadingActivity(sNum, ayah.numberInSurah, 1);
      logAppEvent('quran_audio_played', { surah: sNum });
      if (preferences.layout !== 'mushaf' && browseMode.kind !== 'page') {
        const targetPage = Math.max(0, Math.floor(index / VERSES_PER_PAGE));
        setPageIndex(targetPage);
      }

      const cfg = rangeConfigRef.current;
      const rangeStartIdx = cfg.enabled ? Math.max(0, cfg.fromAyah - 1) : 0;
      const rangeEndIdx = cfg.enabled
        ? Math.min(surahContent.ayahs.length - 1, cfg.toAyah - 1)
        : surahContent.ayahs.length - 1;

      audioController.play({
        key: ayah.verseKey,
        url: ayah.audioUrl,
        title: `${sName} · Ayah ${ayah.numberInSurah}`,
        playbackRate: preferences.playbackSpeed,
        repeatCount: cfg.repeatPerVerse,
        delaySeconds: cfg.delaySeconds,
        forceRestart,
        onPrev: () => {
          if (!mountedRef.current) return;
          const prevIdx = index > rangeStartIdx ? index - 1 : rangeEndIdx;
          playAyahAtIndex(prevIdx, true);
        },
        onNext: () => {
          if (!mountedRef.current) return;
          const nextIdx = index < rangeEndIdx ? index + 1 : rangeStartIdx;
          playAyahAtIndex(nextIdx, true);
        },
        onComplete: () => {
          if (!mountedRef.current) return;
          const liveCfg = rangeConfigRef.current;
          const liveStart = liveCfg.enabled ? Math.max(0, liveCfg.fromAyah - 1) : 0;
          const liveEnd = liveCfg.enabled
            ? Math.min(surahContent.ayahs.length - 1, liveCfg.toAyah - 1)
            : surahContent.ayahs.length - 1;

          if (index < liveEnd) {
            playAyahAtIndex(index + 1, true);
            return;
          }
          if (liveCfg.enabled) {
            if (liveCfg.repeatRange === -1) {
              playAyahAtIndex(liveStart, true);
            } else if (rangeLoopsRemainingRef.current > 0) {
              rangeLoopsRemainingRef.current -= 1;
              playAyahAtIndex(liveStart, true);
            }
          }
        },
      });
    },
    [
      browseMode.kind,
      preferences.layout,
      preferences.playbackSpeed,
      recordReadingActivity,
      surahContent,
      surahMeta.englishName,
    ],
  );

  const playAyah = useCallback(
    (ayah: AyahData) => {
      if (!surahContent) return;
      const idx = surahContent.ayahs.findIndex((a) => a.verseKey === ayah.verseKey);
      if (idx >= 0) playAyahAtIndex(idx);
    },
    [playAyahAtIndex, surahContent],
  );

  const handlePlaySurahToggle = useCallback(() => {
    if (!surahContent || surahContent.ayahs.length === 0) return;
    const isPlayingInCurrent =
      audioState.isPlaying &&
      surahContent.ayahs.some((a) => a.verseKey === audioState.activeKey);
    if (isPlayingInCurrent) {
      audioController.togglePlayPause();
    } else if (
      audioState.activeKey &&
      surahContent.ayahs.some((a) => a.verseKey === audioState.activeKey)
    ) {
      audioController.togglePlayPause();
    } else {
      playAyahAtIndex(0, true);
    }
  }, [audioState.activeKey, audioState.isPlaying, playAyahAtIndex, surahContent]);

  // Reader keyboard shortcuts: Space (Play/Pause), J/K (Next/Prev Ayah), P (Pinned tray)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (
        indexSheetOpen ||
        settingsSheetOpen ||
        surahInfoNumber !== null ||
        pinDrawerOpen ||
        repeatSheetOpen ||
        studyAyahIndex !== null ||
        actionSheetAyah !== null ||
        folderPickerBookmarkId !== null
      ) {
        return;
      }

      if (e.code === 'Space' || e.key === ' ') {
        if (tag === 'button' || tag === 'a') return;
        e.preventDefault();
        handlePlaySurahToggle();
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === 'p') {
        e.preventDefault();
        setPinDrawerOpen((prev) => !prev);
        return;
      }

      if ((lower === 'j' || lower === 'k') && surahContent && surahContent.ayahs.length > 0) {
        e.preventDefault();
        if (audioState.isPlaying) {
          if (lower === 'j') audioController.skipNext();
          else audioController.skipPrevious();
          return;
        }
        const delta = lower === 'j' ? 1 : -1;
        const nextIdx = Math.max(
          0,
          Math.min(surahContent.ayahs.length - 1, focusedAyahIndex + delta),
        );
        setFocusedAyahIndex(nextIdx);
        if (preferences.layout !== 'mushaf' && browseMode.kind !== 'page') {
          setPageIndex(Math.max(0, Math.floor(nextIdx / VERSES_PER_PAGE)));
        }
        const targetKey = surahContent.ayahs[nextIdx].verseKey;
        window.setTimeout(() => {
          document
            .querySelector<HTMLElement>(`[data-verse-key="${targetKey}"]`)
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 40);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    actionSheetAyah,
    audioState.isPlaying,
    browseMode.kind,
    focusedAyahIndex,
    folderPickerBookmarkId,
    handlePlaySurahToggle,
    indexSheetOpen,
    pinDrawerOpen,
    preferences.layout,
    repeatSheetOpen,
    settingsSheetOpen,
    studyAyahIndex,
    surahContent,
    surahInfoNumber,
  ]);

  const handleApplyRangeConfig = (next: AudioRangeConfig, startNow: boolean) => {
    setRangeConfig(next);
    rangeConfigRef.current = next;
    rangeLoopsRemainingRef.current =
      next.repeatRange === -1 ? -1 : Math.max(0, next.repeatRange - 1);
    audioController.setRepeatMode(next.repeatPerVerse);
    audioController.setDelaySeconds(next.delaySeconds);
    if (startNow && surahContent) {
      const startIdx = Math.max(0, Math.min(surahContent.ayahs.length - 1, next.fromAyah - 1));
      playAyahAtIndex(startIdx, true);
    }
  };

  const handleCacheOffline = async () => {
    if (!remoteConfig.featureFlagOfflineCache) {
      showToast({
        title: 'Offline caching paused',
        description: 'Offline Surah downloads are temporarily disabled by the administrator.',
        variant: 'info',
      });
      return;
    }
    const transIds = preferences.translationIds?.length ? preferences.translationIds : [20];
    try {
      if (browseMode.kind === 'surah') {
        const content = await fetchSurahContent(
          browseMode.surahNumber,
          preferences.reciter,
          true,
          transIds,
        );
        setSurahContent(content);
        const list = await getOfflineCachedSurahNumbers();
        setCachedSurahs(list);
        showToast(`Surah ${surahMeta.englishName} saved for offline reading`);
      } else if (browseMode.kind === 'juz') {
        const content = await fetchJuzContent(
          browseMode.juzNumber,
          preferences.reciter,
          transIds,
          true,
        );
        setSurahContent(content);
        showToast(`Juz ${browseMode.juzNumber} saved for offline reading`);
      } else {
        const content = await fetchPageContent(
          browseMode.pageNumber,
          preferences.reciter,
          transIds,
          true,
        );
        setSurahContent(content);
        showToast(`Page ${browseMode.pageNumber} saved for offline reading`);
      }
    } catch {
      showToast('Connect briefly to download this section for offline reading.');
    }
  };

  const openStudyForAyah = useCallback(
    (ayah: AyahData, tab: StudyDrawerTab = 'tafsir') => {
      if (!surahContent) return;
      const idx = surahContent.ayahs.findIndex((a) => a.verseKey === ayah.verseKey);
      if (idx >= 0) {
        setStudyInitialTab(tab);
        setStudyAyahIndex(idx);
      }
    },
    [surahContent],
  );

  const handleCopyAyah = async (ayah: AyahData) => {
    const sNum = ayah.surahNumber ?? selectedSurahNum;
    const sName = SURAHS.find((s) => s.number === sNum)?.englishName ?? surahMeta.englishName;
    const arabicText =
      preferences.script === 'indopak' ? ayah.textIndopak || ayah.textUthmani : ayah.textUthmani;
    const text = `${arabicText}\n\n"${ayah.translation}"\n— Surah ${sName} (${ayah.verseKey})`;
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${sName} (${ayah.verseKey})`);
    } catch {
      showToast('Unable to copy to clipboard on this browser.');
    }
  };

  const handleToggleBookmarkAndToast = (ayah: AyahData) => {
    const sNum = ayah.surahNumber ?? selectedSurahNum;
    const sName = SURAHS.find((s) => s.number === sNum)?.englishName ?? surahMeta.englishName;
    toggleBookmark({
      id: `quran_${ayah.verseKey}`,
      type: 'quran',
      referenceKey: ayah.verseKey,
      title: `${sName} · Ayah ${ayah.numberInSurah}`,
      arabicSnippet: ayah.textUthmani,
      englishSnippet: ayah.translation,
      surahNumber: sNum,
      ayahNumber: ayah.numberInSurah,
    });
  };

  const handleOpenFolderPickerForAyah = (ayah: AyahData) => {
    const bId = toSafeFirestoreId(`quran_${ayah.verseKey}`);
    if (!isBookmarked(ayah.verseKey)) {
      handleToggleBookmarkAndToast(ayah);
    }
    setFolderPickerBookmarkId(bId);
  };

  const arabicFontClass = preferences.script === 'indopak' ? 'font-indopak' : 'font-uthmani';
  const scriptLabel =
    preferences.script === 'tajweed'
      ? 'Tajweed'
      : preferences.script === 'indopak'
        ? 'IndoPak'
        : 'Uthmani';
  const isCurrentCached =
    browseMode.kind === 'surah' && cachedSurahs.includes(browseMode.surahNumber);
  const activeReciterShort =
    RECITERS.find((r) => r.id === preferences.reciter)?.name.split(' ')[0] ?? 'Reciter';
  const isPlayingInCurrent = Boolean(
    audioState.isPlaying && surahContent?.ayahs.some((a) => a.verseKey === audioState.activeKey),
  );
  const pinnedCount = preferences.pinnedVerses.length;
  const studyAyah =
    studyAyahIndex !== null && surahContent ? surahContent.ayahs[studyAyahIndex] ?? null : null;
  const allAyahKeys = useMemo(
    () => (surahContent ? surahContent.ayahs.map((a) => a.verseKey) : []),
    [surahContent],
  );
  const rangeDisplayLabel = useMemo(() => {
    if (!rangeConfig.enabled) return '';
    if (browseMode.kind === 'surah') {
      return `${rangeConfig.fromAyah}–${rangeConfig.toAyah}`;
    }
    const fromKey = allAyahKeys[rangeConfig.fromAyah - 1];
    const toKey = allAyahKeys[rangeConfig.toAyah - 1];
    return fromKey && toKey
      ? `${fromKey}–${toKey}`
      : `${rangeConfig.fromAyah}–${rangeConfig.toAyah}`;
  }, [allAyahKeys, browseMode.kind, rangeConfig.enabled, rangeConfig.fromAyah, rangeConfig.toAyah]);

  return (
    <>
      <MasterDetailLayout
        asideLabel="Quran navigation index"
        asideVisible={!focusMode && desktopPaneOpen}
        aside={
          <>
            <div className="flex items-center justify-between pb-2.5 shrink-0">
              <div>
                <h2 className="font-display text-base font-semibold text-ink">Quran Index</h2>
                <p className="text-[11px] text-ink-muted tabular-nums">
                  {cachedSurahs.length} Surahs offline
                </p>
              </div>
              <IconButton
                onClick={() => setDesktopPaneOpen(false)}
                aria-label="Collapse Quran index pane"
                tooltip="Collapse index"
              >
                <SidebarSimple className="w-[18px] h-[18px]" weight="duotone" />
              </IconButton>
            </div>
            <QuranMultiAxisIndex
              browseMode={browseMode}
              activeSurahAyahCount={surahMeta.ayahCount}
              cachedSurahs={cachedSurahs}
              onSelectSurah={selectSurah}
              onSelectJuz={selectJuz}
              onSelectPage={selectPage}
              onJumpToAyahInCurrent={jumpToAyahInCurrent}
            />
          </>
        }
      >
        <div className={`space-y-3.5 sm:space-y-4 ${audioState.url ? 'pb-24 md:pb-20' : ''}`}>
          <QuranReaderToolbar
            focusMode={focusMode}
            browseMode={browseMode}
            surahMeta={surahMeta}
            totalLoadedAyahs={surahContent?.ayahs.length}
            layout={effectiveLayout}
            script={preferences.script}
            arabicFontSize={effectiveArabicFontSize}
            translationCount={preferences.translationIds.length}
            activeReciterShort={activeReciterShort}
            scriptLabel={scriptLabel}
            pinnedCount={pinnedCount}
            rangeEnabled={rangeConfig.enabled}
            rangeDisplayLabel={rangeDisplayLabel}
            desktopPaneOpen={desktopPaneOpen}
            loading={loading}
            error={error}
            hasAyahs={Boolean(surahContent?.ayahs.length)}
            isPlayingInCurrent={isPlayingInCurrent}
            isCurrentCached={isCurrentCached}
            wordByWordEnabled={remoteConfig.featureFlagWordByWord}
            offlineCacheEnabled={remoteConfig.featureFlagOfflineCache}
            onOpenIndexSheet={() => setIndexSheetOpen(true)}
            onExpandDesktopPane={() => setDesktopPaneOpen(true)}
            onTogglePlaySurah={handlePlaySurahToggle}
            onOpenSurahInfo={() => setSurahInfoNumber(selectedSurahNum)}
            onToggleFocusMode={toggleFocusMode}
            onCacheOffline={() => void handleCacheOffline()}
            onChangeLayout={(layout) => updatePreferences({ layout })}
            onOpenPinDrawer={() => setPinDrawerOpen(true)}
            onOpenRepeatSheet={() => setRepeatSheetOpen(true)}
            onOpenSettingsSheet={() => setSettingsSheetOpen(true)}
          />

          {/* Illuminated Surah Cartouche & Bismillah (Translation & Word-by-Word modes; Mushaf renders inline per page) */}
          {!loading &&
            !error &&
            preferences.layout !== 'mushaf' &&
            browseMode.kind === 'surah' &&
            pageIndex === 0 && (
              <div className="space-y-2">
                <IlluminatedSurahBanner surah={surahMeta} scriptClass={arabicFontClass} />
                {browseMode.surahNumber !== 1 && browseMode.surahNumber !== 9 && (
                  <BismillahOrnament scriptClass={arabicFontClass} />
                )}
              </div>
            )}

          {/* MAIN SCRIPTURE CANVAS */}
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4].map((i) => (
                <SkeletonCard key={i} lines={2} />
              ))}
            </div>
          ) : error ? (
            <SurfaceCard padding="lg" className="text-center">
              <p className="text-sm text-ink-muted">{error}</p>
              <div className="mt-4 flex justify-center">
                <Button variant="primary" onClick={() => void handleCacheOffline()}>
                  Retry Loading
                </Button>
              </div>
            </SurfaceCard>
          ) : effectiveLayout === 'mushaf' ? (
            <MushafBookView
              ayahs={visibleAyahs}
              browseMode={browseMode}
              targetPageNumber={targetMushafPage}
              hasAudioDock={Boolean(audioState.url)}
              chromeHidden={chromeHidden}
              script={preferences.script}
              arabicFontSize={effectiveArabicFontSize}
              translationFontSize={effectiveTranslationFontSize}
              showTranslationInMushaf={preferences.showTranslationInMushaf}
              wordAudioOnTap={effectiveWordAudioOnTap}
              activeSelection={activeWordSelection}
              activeWordAudioUrl={audioState.activeWordUrl}
              activePlayingVerseKey={audioState.isPlaying ? audioState.activeKey : null}
              onSelectWord={setActiveWordSelection}
              onStudyAyah={(ayah) => openStudyForAyah(ayah, 'tafsir')}
              onOpenSajdah={setActiveSajdah}
              onOpenSurahInfo={(surahNum) => setSurahInfoNumber(surahNum)}
              onJumpToPage={selectPage}
              onSelectSurah={selectSurah}
              onSelectJuz={selectJuz}
              onVisiblePageChange={handleVisibleMushafPageChange}
            />
          ) : (
            <QuranVerseListView
              ayahs={visibleAyahs}
              browseMode={browseMode}
              selectedSurahNum={selectedSurahNum}
              surahMeta={surahMeta}
              layout={effectiveLayout}
              script={preferences.script}
              arabicFontSize={effectiveArabicFontSize}
              arabicFontClass={arabicFontClass}
              translationFontSize={effectiveTranslationFontSize}
              showTranslation={preferences.showTranslation}
              showTransliteration={preferences.showTransliteration}
              wordAudioEnabled={remoteConfig.wordAudioEnabled}
              effectiveWordAudioOnTap={effectiveWordAudioOnTap}
              activeSelection={activeWordSelection}
              activeWordAudioUrl={audioState.activeWordUrl}
              activePlayingKey={audioState.activeKey}
              isAudioPlaying={audioState.isPlaying}
              notes={notes}
              pageIndex={pageIndex}
              totalPages={totalPages}
              isBookmarked={isBookmarked}
              isVersePinned={isVersePinned}
              onSelectWord={setActiveWordSelection}
              onPlayAyah={playAyah}
              onPracticeRecitation={(ayah, surahNum, meta) => {
                audioController.stop();
                openRecitationCoach({
                  kind: 'quran',
                  referenceKey: ayah.verseKey,
                  referenceLabel: `Surah ${meta.englishName} · Ayah ${ayah.numberInSurah}`,
                  subtitle: `${meta.arabicName} · ${meta.translation}`,
                  arabic:
                    preferences.script === 'indopak' && ayah.textIndopak
                      ? ayah.textIndopak
                      : ayah.textUthmani,
                  translation: ayah.translation,
                  transliteration: ayah.transliteration,
                  audioUrl: ayah.audioUrl,
                });
              }}
              onStudyAyah={openStudyForAyah}
              onToggleBookmark={handleToggleBookmarkAndToast}
              onTogglePin={togglePinVerse}
              onOpenFolderPicker={handleOpenFolderPickerForAyah}
              onAddToHifz={(ayah, surahNum, surahName) =>
                addToHifz({
                  id: `quran_${ayah.verseKey}`,
                  type: 'quran',
                  referenceKey: ayah.verseKey,
                  title: `${surahName} · Ayah ${ayah.numberInSurah}`,
                  arabic: ayah.textUthmani,
                  textTajweed: ayah.textTajweed,
                  translation: ayah.translation,
                  audioUrl: ayah.audioUrl,
                  surahNumber: surahNum,
                  ayahNumber: ayah.numberInSurah,
                })
              }
              onCopyAyah={(ayah) => void handleCopyAyah(ayah)}
              onShareAyah={openShareCard}
              onOpenMobileActionSheet={setActionSheetAyah}
              onChangePageIndex={setPageIndex}
              onSelectSurah={selectSurah}
              onSelectJuz={selectJuz}
              onSelectPage={selectPage}
            />
          )}
        </div>
      </MasterDetailLayout>

      {/* Compact Safe-Area Seekable Audio Dock */}
      <CompactAudioDock
        audioState={audioState}
        reciter={preferences.reciter}
        playbackSpeed={preferences.playbackSpeed}
        autoScrollAudio={preferences.autoScrollAudio}
        rangeConfig={rangeConfig}
        rangeLabel={rangeDisplayLabel}
        focusMode={focusMode}
        chromeHidden={chromeHidden}
        sidebarCollapsed={sidebarCollapsed}
        onChangeSpeed={(playbackSpeed) => updatePreferences({ playbackSpeed })}
        onChangeReciter={(reciter) => updatePreferences({ reciter })}
        onToggleAutoScroll={() =>
          updatePreferences({ autoScrollAudio: !preferences.autoScrollAudio })
        }
        onOpenRepeatSheet={() => setRepeatSheetOpen(true)}
      />

      {/* Slide-Over Drawers & Mobile Sheets */}
      <BottomSheet
        open={indexSheetOpen}
        onClose={() => setIndexSheetOpen(false)}
        title="Quran Index"
        subtitle="Browse by Surah, Juz (1–30), or Page (1–604)"
        maxHeightClass="max-h-[86dvh]"
        footer={
          <Button variant="secondary" fullWidth onClick={() => setIndexSheetOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="h-[62dvh] flex flex-col">
          <QuranMultiAxisIndex
            browseMode={browseMode}
            activeSurahAyahCount={surahMeta.ayahCount}
            cachedSurahs={cachedSurahs}
            onSelectSurah={selectSurah}
            onSelectJuz={selectJuz}
            onSelectPage={selectPage}
            onJumpToAyahInCurrent={jumpToAyahInCurrent}
          />
        </div>
      </BottomSheet>

      <DisplaySettingsDrawer
        open={settingsSheetOpen}
        onClose={() => setSettingsSheetOpen(false)}
        preferences={preferences}
        wordAudioFeatureEnabled={remoteConfig.wordAudioEnabled}
        wordByWordEnabled={remoteConfig.featureFlagWordByWord}
        autoNightStatusNote={autoNightStatusNote}
        onUpdatePreferences={updatePreferences}
        onSetTheme={setTheme}
      />

      <AyahStudyDrawer
        ayah={studyAyah}
        initialTab={studyInitialTab}
        hasPrev={studyAyahIndex !== null && studyAyahIndex > 0}
        hasNext={
          studyAyahIndex !== null &&
          surahContent !== null &&
          studyAyahIndex < surahContent.ayahs.length - 1
        }
        onPrev={() => setStudyAyahIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
        onNext={() =>
          setStudyAyahIndex((i) =>
            i !== null && surahContent && i < surahContent.ayahs.length - 1 ? i + 1 : i,
          )
        }
        onClose={() => setStudyAyahIndex(null)}
        script={preferences.script}
        activeWordAudioUrl={audioState.activeWordUrl}
        onCopyAyah={(ayah) => void handleCopyAyah(ayah)}
        onOpenFolderPicker={handleOpenFolderPickerForAyah}
      />

      <SurahInfoDrawer
        surahNumber={surahInfoNumber}
        onClose={() => setSurahInfoNumber(null)}
      />

      <AudioRangeSheet
        open={repeatSheetOpen}
        onClose={() => setRepeatSheetOpen(false)}
        totalAyahs={surahContent?.ayahs.length ?? surahMeta.ayahCount}
        surahName={
          browseMode.kind === 'surah'
            ? surahMeta.englishName
            : browseMode.kind === 'juz'
              ? `Juz ${browseMode.juzNumber}`
              : `Page ${browseMode.pageNumber}`
        }
        browseKind={browseMode.kind}
        ayahKeys={allAyahKeys}
        config={rangeConfig}
        onApply={handleApplyRangeConfig}
      />

      <PinCompareDrawer open={pinDrawerOpen} onClose={() => setPinDrawerOpen(false)} />

      {/* Mobile Ayah Overflow Action Sheet */}
      <BottomSheet
        open={Boolean(actionSheetAyah)}
        onClose={() => setActionSheetAyah(null)}
        title={actionSheetAyah ? `Ayah ${actionSheetAyah.verseKey}` : 'Ayah Actions'}
        subtitle={actionSheetAyah ? surahMeta.englishName : undefined}
        footer={
          <Button variant="secondary" fullWidth onClick={() => setActionSheetAyah(null)}>
            Close
          </Button>
        }
      >
        {actionSheetAyah && (
          <ListContainer>
            <ListItem
              leading={<Microphone className="w-[18px] h-[18px] text-accent" weight="duotone" />}
              title="Practice Recitation (AI Teacher)"
              subtitle="Check Tajweed, Makharij & get spoken voice coaching"
              onClick={() => {
                const target = actionSheetAyah;
                const sNum = target.surahNumber ?? selectedSurahNum;
                const meta = SURAHS.find((s) => s.number === sNum) ?? surahMeta;
                setActionSheetAyah(null);
                audioController.stop();
                openRecitationCoach({
                  kind: 'quran',
                  referenceKey: target.verseKey,
                  referenceLabel: `Surah ${meta.englishName} · Ayah ${target.numberInSurah}`,
                  subtitle: `${meta.arabicName} · ${meta.translation}`,
                  arabic:
                    preferences.script === 'indopak' && target.textIndopak
                      ? target.textIndopak
                      : target.textUthmani,
                  translation: target.translation,
                  transliteration: target.transliteration,
                  audioUrl: target.audioUrl,
                });
              }}
            />
            <ListItem
              leading={<BookOpen className="w-[18px] h-[18px] text-accent" weight="duotone" />}
              title="Study Ayah (Tafsir & Words)"
              subtitle="Multi-scholar tafsir, word audio & notes"
              onClick={() => {
                const target = actionSheetAyah;
                setActionSheetAyah(null);
                openStudyForAyah(target, 'tafsir');
              }}
            />
            <ListItem
              leading={
                <PushPin
                  className="w-[18px] h-[18px] text-accent"
                  weight={isVersePinned(actionSheetAyah.verseKey) ? 'fill' : 'regular'}
                />
              }
              title={
                isVersePinned(actionSheetAyah.verseKey)
                  ? 'Unpin Verse'
                  : 'Pin Verse to Compare'
              }
              subtitle="Keep handy in the Pinned side-by-side tray"
              onClick={() => {
                const sNum = actionSheetAyah.surahNumber ?? selectedSurahNum;
                const sName =
                  SURAHS.find((s) => s.number === sNum)?.englishName ?? surahMeta.englishName;
                togglePinVerse({
                  verseKey: actionSheetAyah.verseKey,
                  surahNumber: sNum,
                  ayahNumber: actionSheetAyah.numberInSurah,
                  surahName: sName,
                  arabic: actionSheetAyah.textUthmani,
                  translation: actionSheetAyah.translation,
                });
                setActionSheetAyah(null);
              }}
            />
            <ListItem
              leading={<FolderSimple className="w-[18px] h-[18px] text-gold" weight="duotone" />}
              title="Organize into Bookmark Folder"
              subtitle="Save and file under a custom collection"
              onClick={() => {
                const target = actionSheetAyah;
                setActionSheetAyah(null);
                handleOpenFolderPickerForAyah(target);
              }}
            />
            <ListItem
              leading={<Brain className="w-[18px] h-[18px] text-accent" weight="duotone" />}
              title="Add to Hifz Studio"
              subtitle="Add to spaced-repetition memorization deck"
              onClick={() => {
                const sNum = actionSheetAyah.surahNumber ?? selectedSurahNum;
                const sName =
                  SURAHS.find((s) => s.number === sNum)?.englishName ?? surahMeta.englishName;
                addToHifz({
                  id: `quran_${actionSheetAyah.verseKey}`,
                  type: 'quran',
                  referenceKey: actionSheetAyah.verseKey,
                  title: `${sName} · Ayah ${actionSheetAyah.numberInSurah}`,
                  arabic: actionSheetAyah.textUthmani,
                  textTajweed: actionSheetAyah.textTajweed,
                  translation: actionSheetAyah.translation,
                  audioUrl: actionSheetAyah.audioUrl,
                  surahNumber: sNum,
                  ayahNumber: actionSheetAyah.numberInSurah,
                });
                setActionSheetAyah(null);
              }}
            />
            <ListItem
              leading={<Repeat className="w-[18px] h-[18px] text-accent" />}
              title="Loop From This Ayah"
              subtitle="Configure verse-range repeat for Hifz"
              onClick={() => {
                const foundIdx = surahContent?.ayahs.findIndex(
                  (a) => a.verseKey === actionSheetAyah.verseKey,
                );
                const startOneBased =
                  foundIdx !== undefined && foundIdx >= 0
                    ? foundIdx + 1
                    : actionSheetAyah.numberInSurah;
                setRangeConfig((prev) => ({
                  ...prev,
                  enabled: true,
                  fromAyah: startOneBased,
                  toAyah: Math.min(surahContent?.ayahs.length ?? startOneBased, startOneBased + 4),
                }));
                setActionSheetAyah(null);
                setRepeatSheetOpen(true);
              }}
            />
            <ListItem
              leading={<Sparkle className="w-[18px] h-[18px] text-accent" weight="duotone" />}
              title="Ask AI Scholar"
              subtitle="Explore tafsir, Arabic roots & authentic Hadiths"
              onClick={() => {
                const target = actionSheetAyah;
                const sNum = target.surahNumber ?? selectedSurahNum;
                const sName =
                  SURAHS.find((s) => s.number === sNum)?.englishName ?? surahMeta.englishName;
                setActionSheetAyah(null);
                askScholarWithContext(
                  `Please share the classical tafsir, historical context, related authentic Hadiths, and practical reflection for Surah ${sName} (${target.verseKey}).`,
                  `${target.verseKey} — ${target.textUthmani}\nTranslation: ${target.translation}`,
                  `Surah ${sName} ${target.verseKey}`,
                );
              }}
            />
            <ListItem
              leading={<ShareNetwork className="w-[18px] h-[18px] text-accent" />}
              title="Share Reflection Card"
              subtitle="Export calligraphy card image or text"
              onClick={() => {
                const target = actionSheetAyah;
                const sNum = target.surahNumber ?? selectedSurahNum;
                const sName =
                  SURAHS.find((s) => s.number === sNum)?.englishName ?? surahMeta.englishName;
                setActionSheetAyah(null);
                openShareCard({
                  kind: 'quran',
                  arabic:
                    preferences.script === 'indopak'
                      ? target.textIndopak || target.textUthmani
                      : target.textUthmani,
                  translation: target.translation,
                  citation: `Surah ${sName} (${target.verseKey})`,
                  subtitle: `Juz ${target.juz ?? surahMeta.juzStart}`,
                });
              }}
            />
            <ListItem
              leading={<Copy className="w-[18px] h-[18px] text-ink-muted" />}
              title="Copy Verse & Translation"
              subtitle="Copy formatted Arabic and English text"
              onClick={() => {
                const target = actionSheetAyah;
                setActionSheetAyah(null);
                void handleCopyAyah(target);
              }}
            />
          </ListContainer>
        )}
      </BottomSheet>

      {/* Shared Bookmark Folder Picker Sheet */}
      <BookmarkFolderSheet
        bookmarkId={folderPickerBookmarkId}
        onClose={() => setFolderPickerBookmarkId(null)}
        subtitle="Organize your saved Quran bookmarks"
      />
    </>
  );
};
