import React from 'react';
import {
  Check,
  CornersIn,
  CornersOut,
  DownloadSimple,
  Info,
  List,
  Pause,
  Play,
  PushPin,
  Repeat,
  SidebarSimple,
  SlidersHorizontal,
} from '@phosphor-icons/react';
import { JUZ_METADATA } from '../../data/surahs';
import { QURAN_LAYOUT_OPTIONS } from '../../services/readingHelpers';
import type { QuranBrowseMode, ReadingLayout, ReadingScript, SurahMeta } from '../../types/app';
import { Button, IconButton, PageHeader, SegmentedTabs, Tooltip } from '../ui';
import { TajweedLegendBar } from './TajweedText';

export interface QuranReaderToolbarProps {
  focusMode: boolean;
  browseMode: QuranBrowseMode;
  surahMeta: SurahMeta;
  totalLoadedAyahs?: number;
  layout: ReadingLayout;
  script: ReadingScript;
  arabicFontSize: number;
  translationCount: number;
  activeReciterShort: string;
  scriptLabel: string;
  pinnedCount: number;
  rangeEnabled: boolean;
  rangeDisplayLabel: string;
  desktopPaneOpen: boolean;
  loading: boolean;
  error: string | null;
  hasAyahs: boolean;
  isPlayingInCurrent: boolean;
  isCurrentCached: boolean;
  wordByWordEnabled?: boolean;
  offlineCacheEnabled?: boolean;
  onOpenIndexSheet: () => void;
  onExpandDesktopPane: () => void;
  onTogglePlaySurah: () => void;
  onOpenSurahInfo: () => void;
  onToggleFocusMode: () => void;
  onCacheOffline: () => void;
  onChangeLayout: (layout: ReadingLayout) => void;
  onOpenPinDrawer: () => void;
  onOpenRepeatSheet: () => void;
  onOpenSettingsSheet: () => void;
}

export const QuranReaderToolbar: React.FC<QuranReaderToolbarProps> = ({
  focusMode,
  browseMode,
  surahMeta,
  totalLoadedAyahs,
  layout,
  script,
  arabicFontSize,
  translationCount,
  activeReciterShort,
  scriptLabel,
  pinnedCount,
  rangeEnabled,
  rangeDisplayLabel,
  desktopPaneOpen,
  loading,
  error,
  hasAyahs,
  isPlayingInCurrent,
  isCurrentCached,
  wordByWordEnabled = true,
  offlineCacheEnabled = true,
  onOpenIndexSheet,
  onExpandDesktopPane,
  onTogglePlaySurah,
  onOpenSurahInfo,
  onToggleFocusMode,
  onCacheOffline,
  onChangeLayout,
  onOpenPinDrawer,
  onOpenRepeatSheet,
  onOpenSettingsSheet,
}) => {
  const availableLayoutOptions = wordByWordEnabled
    ? QURAN_LAYOUT_OPTIONS
    : QURAN_LAYOUT_OPTIONS.filter((opt) => opt.id !== 'wordByWord');
  const headerTitle =
    browseMode.kind === 'surah' ? (
      <span className="inline-flex items-baseline gap-3.5 flex-wrap">
        <span>{surahMeta.englishName}</span>
        <span dir="rtl" className="font-uthmani text-2xl sm:text-3xl text-accent font-normal">
          {surahMeta.arabicName}
        </span>
      </span>
    ) : browseMode.kind === 'juz' ? (
      <span className="inline-flex items-baseline gap-3 flex-wrap">
        <span>Juz {browseMode.juzNumber}</span>
        <span dir="rtl" className="font-uthmani text-2xl text-accent font-normal">
          {JUZ_METADATA[browseMode.juzNumber - 1]?.arabicName}
        </span>
      </span>
    ) : (
      <span>Madani Mushaf · Page {browseMode.pageNumber}</span>
    );

  const headerKicker =
    browseMode.kind === 'surah' ? (
      <span className="inline-flex items-center flex-wrap gap-1.5 tabular-nums">
        <span>Surah {surahMeta.number} of 114</span>
        <span aria-hidden="true">·</span>
        <span>{surahMeta.revelationType}</span>
        <span aria-hidden="true">·</span>
        <span>{surahMeta.ayahCount} Ayat</span>
        <span aria-hidden="true">·</span>
        <span>Juz {surahMeta.juzStart}</span>
      </span>
    ) : browseMode.kind === 'juz' ? (
      <span className="tabular-nums">
        Juz {browseMode.juzNumber} of 30 · Starts at{' '}
        {JUZ_METADATA[browseMode.juzNumber - 1]?.startRef}
      </span>
    ) : (
      <span className="tabular-nums">
        Page {browseMode.pageNumber} of 604 · Madani Mushaf
      </span>
    );

  const headerSubtitle =
    browseMode.kind === 'surah'
      ? surahMeta.translation
      : totalLoadedAyahs
        ? `${totalLoadedAyahs} verses in this ${browseMode.kind === 'juz' ? 'Juz' : 'page'}`
        : undefined;

  return (
    <>
      {/* Focus Mode Floating Exit Strip */}
      {focusMode && (
        <div className="sticky top-3 z-[var(--ds-z-bar)] flex items-center justify-between gap-2 px-[var(--ds-card-pad-sm)] py-2 rounded-[var(--ds-radius-card)] bg-surface/94 backdrop-blur-md shadow-md">
          <button
            type="button"
            onClick={onOpenIndexSheet}
            className="min-h-[44px] sm:min-h-[40px] px-2 text-left min-w-0"
          >
            <p className="text-xs font-semibold text-ink truncate">
              {browseMode.kind === 'surah'
                ? `${surahMeta.number}. ${surahMeta.englishName}`
                : browseMode.kind === 'juz'
                  ? `Juz ${browseMode.juzNumber}`
                  : `Page ${browseMode.pageNumber}`}
            </p>
            <p className="type-micro truncate tabular-nums">
              {scriptLabel} · {arabicFontSize}px
            </p>
          </button>
          <div className="flex items-center gap-1 shrink-0">
            <IconButton
              onClick={onOpenSettingsSheet}
              aria-label="Open reader settings"
              tooltip="Display & Audio"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </IconButton>
            <Button variant="secondary" size="sm" onClick={onToggleFocusMode}>
              <CornersIn className="w-4 h-4" />
              <span>Exit Focus</span>
            </Button>
          </div>
        </div>
      )}

      {/* Static Editorial Header (stays put on scroll to prevent sticky bounce) */}
      {!focusMode && (
        <PageHeader
          showReadingProgress
          kicker={headerKicker}
          title={headerTitle}
          subtitle={headerSubtitle}
          actions={
            <>
              <Button
                variant="primary"
                size="sm"
                className="md:hidden"
                onClick={onOpenIndexSheet}
              >
                <List className="w-4 h-4" />
                <span>Index</span>
              </Button>

              {!desktopPaneOpen && (
                <Tooltip content="Open chapter, Juz & page index" side="bottom">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="hidden md:inline-flex"
                    onClick={onExpandDesktopPane}
                  >
                    <SidebarSimple className="w-4 h-4" />
                    <span>Index</span>
                  </Button>
                </Tooltip>
              )}

              <Tooltip
                content={
                  isPlayingInCurrent ? 'Pause Quran recitation' : 'Play Quran recitation'
                }
                shortcut="Space"
                side="bottom"
              >
                <Button
                  variant="primary"
                  size="sm"
                  onClick={onTogglePlaySurah}
                  disabled={loading || !hasAyahs}
                >
                  {isPlayingInCurrent ? (
                    <>
                      <Pause className="w-4 h-4" weight="fill" />
                      <span className="hidden xs:inline">Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" weight="fill" />
                      <span className="hidden xs:inline">
                        {browseMode.kind === 'surah' ? 'Play Surah' : 'Play'}
                      </span>
                    </>
                  )}
                </Button>
              </Tooltip>

              {browseMode.kind === 'surah' && (
                <Tooltip content="Chapter history & revelation context (Asbab al-Nuzul)" side="bottom">
                  <Button variant="secondary" size="sm" onClick={onOpenSurahInfo}>
                    <Info className="w-4 h-4" />
                    <span className="hidden sm:inline">Info</span>
                  </Button>
                </Tooltip>
              )}

              <Tooltip content="Focus mode (hide navigation)" shortcut="f" side="bottom">
                <Button variant="secondary" size="sm" onClick={onToggleFocusMode}>
                  <CornersOut className="w-4 h-4" />
                  <span className="hidden lg:inline">Focus</span>
                </Button>
              </Tooltip>

              {offlineCacheEnabled && (
                <Tooltip
                  content={
                    isCurrentCached
                      ? 'Saved for offline reading'
                      : 'Save this chapter for offline reading'
                  }
                  side="bottom"
                >
                  <Button variant="secondary" size="sm" onClick={onCacheOffline}>
                    {isCurrentCached ? (
                      <>
                        <Check className="w-4 h-4 text-accent" weight="bold" />
                        <span className="hidden xl:inline">Offline</span>
                      </>
                    ) : (
                      <>
                        <DownloadSimple className="w-4 h-4" />
                        <span className="hidden xl:inline">Save</span>
                      </>
                    )}
                  </Button>
                </Tooltip>
              )}
            </>
          }
        />
      )}

      {/* Single-Row Editorial Reader Toolbar (Desktop & Tablet) */}
      {!focusMode && (
        <div className="hidden md:flex flex-wrap items-center justify-between gap-2.5 py-2 border-b border-hairline">
          <SegmentedTabs
            ariaLabel="Quran reading layout"
            options={availableLayoutOptions}
            value={layout}
            onChange={onChangeLayout}
            className="shrink-0"
          />

          <div className="flex items-center gap-2 shrink-0">
            {pinnedCount > 0 && (
              <Tooltip content="Compare pinned verses (Ayat)" shortcut="p" side="bottom">
                <button
                  type="button"
                  onClick={onOpenPinDrawer}
                  className="min-h-[40px] px-3 py-1.5 rounded-[var(--ds-radius-control)] bg-accent/10 border border-accent/30 text-xs font-semibold text-accent inline-flex items-center gap-1.5 hover:bg-accent/15 transition-colors tabular-nums"
                >
                  <PushPin className="w-3.5 h-3.5" weight="fill" />
                  <span>Pinned · {pinnedCount}</span>
                </button>
              </Tooltip>
            )}

            <Tooltip content="Memorization repeat loop (Hifz)" side="bottom">
              <button
                type="button"
                onClick={onOpenRepeatSheet}
                className={`min-h-[40px] px-3 py-1.5 rounded-[var(--ds-radius-control)] border inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                  rangeEnabled
                    ? 'bg-accent/10 border-accent/35 text-accent'
                    : 'bg-surface border-hairline hover:border-hairline-strong text-ink-muted hover:text-ink'
                }`}
              >
                <Repeat className="w-4 h-4" />
                <span className="hidden lg:inline">
                  {rangeEnabled ? `Loop ${rangeDisplayLabel}` : 'Repeat'}
                </span>
              </button>
            </Tooltip>

            <Tooltip content="Script, translation & audio settings" side="bottom">
              <button
                type="button"
                onClick={onOpenSettingsSheet}
                className="min-h-[40px] px-3 py-1.5 rounded-[var(--ds-radius-control)] bg-surface border border-hairline hover:border-hairline-strong hover:bg-subtle inline-flex items-center gap-2 text-xs text-ink-muted hover:text-ink transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4 text-accent" weight="duotone" />
                <span className="font-medium text-ink">Display &amp; Audio</span>
                <span
                  className={`${
                    desktopPaneOpen ? 'hidden 2xl:inline' : 'hidden xl:inline'
                  } text-ink-muted tabular-nums`}
                >
                  · {scriptLabel} · {translationCount} tr · {activeReciterShort}
                </span>
              </button>
            </Tooltip>
          </div>
        </div>
      )}

      {/* Mobile Quiet Settings & Pinned Strip */}
      {!focusMode && (
        <div className="md:hidden flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettingsSheet}
            className="flex-1 min-h-[44px] flex items-center justify-between gap-2 px-3.5 py-2 rounded-[var(--ds-radius-control)] bg-subtle/80 border border-hairline text-xs text-ink-muted active:scale-[0.99] transition-transform min-w-0"
          >
            <span className="truncate">
              {QURAN_LAYOUT_OPTIONS.find((l) => l.id === layout)?.label} · {scriptLabel} ·{' '}
              <span className="tabular-nums">{arabicFontSize}px</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-accent font-medium shrink-0">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Display</span>
            </span>
          </button>

          {pinnedCount > 0 && (
            <button
              type="button"
              onClick={onOpenPinDrawer}
              className="min-h-[44px] px-3 rounded-[var(--ds-radius-control)] bg-accent/12 border border-accent/30 text-xs font-semibold text-accent inline-flex items-center gap-1 shrink-0 tabular-nums"
            >
              <PushPin className="w-3.5 h-3.5" weight="fill" />
              <span>{pinnedCount}</span>
            </button>
          )}
        </div>
      )}

      {/* Tajweed Rule Color Key (when Tajweed script active) */}
      {!loading && !error && script === 'tajweed' && <TajweedLegendBar />}
    </>
  );
};
