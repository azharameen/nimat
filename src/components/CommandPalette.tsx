import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from '@phosphor-icons/react';
import { useApp } from '../context/AppContext';
import { useHotkeys } from '../hooks/useReusableLogic';
import { searchQuranVerses } from '../services/quranApi';
import type { QuranSearchHit } from '../types/app';
import {
  buildCommandPaletteResults,
  isDirectJumpQuery,
  type PaletteCommandTarget,
  type PaletteResultItem,
} from '../utils/commandPaletteSearch';
import { setPendingGuideTarget } from '../utils/islamicContentHelpers';
import { setPendingHubTab, setPendingWorshipTarget } from '../utils/navigationRoutes';
import { CommandPaletteRow } from './navigation/CommandPaletteRow';
import { BottomSheet, CommandEmpty, CommandInput, CommandList, Kbd } from './ui';

export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setShortcutsModalOpen,
    openSurahAtAyah,
    openQuranJuz,
    openQuranPage,
    openHadithBook,
    openWorshipSection,
    openLearnSection,
    openHubSection,
    setActiveTab,
    setTheme,
    state,
    showToast,
  } = useApp();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [verseHits, setVerseHits] = useState<QuranSearchHit[]>([]);
  const [searchingVerses, setSearchingVerses] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  // Global Cmd/Ctrl + K shortcut
  useHotkeys(
    useMemo(
      () => [
        {
          key: 'k',
          metaOrCtrl: true,
          allowInInput: true,
          handler: () => {
            setShortcutsModalOpen(false);
            setCommandPaletteOpen(!commandPaletteOpen);
          },
        },
      ],
      [commandPaletteOpen, setCommandPaletteOpen, setShortcutsModalOpen],
    ),
  );

  // Focus input & reset transient state when toggled
  useEffect(() => {
    if (!commandPaletteOpen) {
      setQuery('');
      setSelectedIndex(0);
      setVerseHits([]);
      setSearchingVerses(false);
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      window.clearTimeout(timer);
    };
  }, [commandPaletteOpen]);

  // Debounced, abortable full-text search across all 6,236 Quran verses
  useEffect(() => {
    if (!commandPaletteOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 3 || isDirectJumpQuery(trimmed)) {
      setVerseHits([]);
      setSearchingVerses(false);
      return;
    }

    const controller = new AbortController();
    setSearchingVerses(true);
    const timer = window.setTimeout(() => {
      searchQuranVerses(trimmed, controller.signal)
        .then((hits) => {
          if (controller.signal.aborted) return;
          setVerseHits(hits);
          setSearchingVerses(false);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setVerseHits([]);
          setSearchingVerses(false);
        });
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [commandPaletteOpen, query]);

  const executeTarget = useCallback(
    (target: PaletteCommandTarget) => {
      setCommandPaletteOpen(false);
      switch (target.kind) {
        case 'surah_ayah':
          openSurahAtAyah(target.surahNumber, target.ayahNumber);
          return;
        case 'juz':
          openQuranJuz(target.juzNumber);
          return;
        case 'page':
          openQuranPage(target.pageNumber);
          return;
        case 'hadith_book':
          openHadithBook(target.bookId);
          return;
        case 'tab':
          if (target.pendingHubTab) {
            openHubSection(target.pendingHubTab);
          } else {
            setActiveTab(target.tab);
          }
          return;
        case 'worship':
          if (target.pendingTarget) setPendingWorshipTarget(target.pendingTarget);
          openWorshipSection(target.legacySection);
          return;
        case 'learn':
          if (target.pendingGuideTarget) setPendingGuideTarget(target.pendingGuideTarget);
          openLearnSection(target.section);
          return;
        case 'theme':
          setTheme(target.themeId);
          showToast(`Theme: ${target.label}`);
          return;
        case 'shortcuts':
          setShortcutsModalOpen(true);
          return;
      }
    },
    [
      openHadithBook,
      openLearnSection,
      openQuranJuz,
      openQuranPage,
      openSurahAtAyah,
      openWorshipSection,
      setActiveTab,
      setCommandPaletteOpen,
      setShortcutsModalOpen,
      setTheme,
      showToast,
    ],
  );

  const handleExecuteItem = useCallback(
    (item: PaletteResultItem) => executeTarget(item.target),
    [executeTarget],
  );

  const results = useMemo(
    () =>
      buildCommandPaletteResults({
        query,
        verseHits,
        hifzCount: state.hifzCards.length,
        completedJuzCount: state.progress.completedJuz.length,
        locationName: state.preferences.location.name,
        currentTheme: state.preferences.theme,
        customIslamicEvents: state.preferences.customIslamicEvents,
      }),
    [
      query,
      verseHits,
      state.hifzCards.length,
      state.progress.completedJuz.length,
      state.preferences.location.name,
      state.preferences.theme,
      state.preferences.customIslamicEvents,
    ],
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Keep active keyboard row scrolled into view
  useEffect(() => {
    const container = listRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>(`[data-idx="${selectedIndex}"]`);
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        results.length > 0 ? (prev - 1 + results.length) % results.length : 0,
      );
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      handleExecuteItem(results[selectedIndex]);
    }
  };

  return (
    <BottomSheet
      open={commandPaletteOpen}
      onClose={() => setCommandPaletteOpen(false)}
      desktopVariant="command"
      maxWidthClass="md:max-w-xl"
      maxHeightClass="max-h-[84dvh] md:max-h-[70vh]"
      title="Search & Quick Jump"
      bodyRef={listRef}
      bodyClassName="py-2.5 space-y-1"
      headerContent={
        <CommandInput
          ref={inputRef}
          bordered={false}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onPointerDown={(e) => e.stopPropagation()}
          placeholder="Search Quran, 2:255, Hadith, Duas, Janazah, Guides, or Events…"
          aria-label="Search Quran, Hadith, Duas, Guides, Events, 99 Names, or Quick Jump"
          className="min-h-[var(--ds-control-h)]"
          trailing={
            <div className="flex items-center gap-1 shrink-0">
              {query && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="min-w-[var(--ds-control-h-sm)] min-h-[var(--ds-control-h-sm)] flex items-center justify-center rounded-[var(--ds-radius-inset)] text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setCommandPaletteOpen(false)}
                aria-label="Close Quick-Jump"
                className="min-w-[var(--ds-control-h)] min-h-[var(--ds-control-h)] md:min-w-0 md:min-h-[var(--ds-control-h-sm)] -mr-1.5 md:mr-0 flex items-center justify-center rounded-[var(--ds-radius-control)] type-meta hover:text-ink hover:bg-subtle md:border md:border-hairline md:px-2.5 transition-colors shrink-0"
              >
                <span className="hidden md:inline font-mono">Esc</span>
                <X className="w-5 h-5 md:hidden" />
              </button>
            </div>
          }
        />
      }
      footer={
        <div className="flex items-center justify-between gap-3 type-meta">
          <span className="truncate">
            Jump via <Kbd>2:255</Kbd>, <Kbd>Juz 30</Kbd>, <Kbd>Page 604</Kbd>, or keywords
          </span>
          <span className="hidden md:inline tabular-nums shrink-0">
            ↑↓ navigate · ↵ open · Esc close
          </span>
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            className="md:hidden min-h-[var(--ds-control-h)] px-3.5 rounded-[var(--ds-radius-inset)] bg-surface border border-hairline-strong text-xs font-semibold text-ink shrink-0"
          >
            Close
          </button>
        </div>
      }
    >
      {searchingVerses && (
        <p className="px-2 py-1.5 type-meta">
          Searching across all 6,236 Quran verses…
        </p>
      )}
      {results.length === 0 && !searchingVerses ? (
        <CommandEmpty>
          <p className="text-sm font-medium text-ink">No matching scripture or action</p>
          <p className="mt-1 type-meta">
            Try <Kbd>2:255</Kbd>, <Kbd>Juz 30</Kbd>, <Kbd>Page 604</Kbd>, or any keyword like mercy or patience.
          </p>
        </CommandEmpty>
      ) : (
        <CommandList ariaLabel="Search results" className="max-h-none overflow-visible px-0 py-0 space-y-1">
          {results.map((item, idx) => (
            <CommandPaletteRow
              key={item.id}
              item={item}
              index={idx}
              active={idx === selectedIndex}
              showGroup={idx === 0 || item.group !== results[idx - 1].group}
              onHover={setSelectedIndex}
              onExecute={handleExecuteItem}
            />
          ))}
        </CommandList>
      )}
    </BottomSheet>
  );
};
