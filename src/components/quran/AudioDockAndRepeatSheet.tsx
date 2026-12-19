import React, { useEffect, useState } from 'react';
import {
  ArrowsDownUp,
  Moon,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  X,
} from '@phosphor-icons/react';
import { useOptionalChrome } from '../../context/ChromeContext';
import { RECITERS } from '../../data/surahs';
import {
  audioController,
  type AudioPlaybackState,
  type SleepTimerMode,
} from '../../services/audioController';
import type { AudioRangeConfig, ReciterId } from '../../types/app';
import { BottomSheet, Button, Tooltip } from '../ui';

const SLEEP_TIMER_OPTIONS: ReadonlyArray<{ id: SleepTimerMode; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: '10m', label: '10m' },
  { id: '20m', label: '20m' },
  { id: '30m', label: '30m' },
  { id: 'endOfAyah', label: 'End of Ayah' },
];

function formatSleepCountdown(seconds: number | null, mode: SleepTimerMode): string {
  if (mode === 'endOfAyah') return 'End Ayah';
  if (seconds === null || seconds <= 0) return '';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const CompactAudioDock: React.FC<{
  audioState: AudioPlaybackState;
  reciter: ReciterId;
  playbackSpeed: number;
  autoScrollAudio: boolean;
  rangeConfig: AudioRangeConfig;
  rangeLabel?: string;
  focusMode: boolean;
  chromeHidden: boolean;
  sidebarCollapsed: boolean;
  onChangeSpeed: (speed: number) => void;
  onChangeReciter: (reciter: ReciterId) => void;
  onToggleAutoScroll: () => void;
  onOpenRepeatSheet: () => void;
}> = ({
  audioState,
  reciter,
  playbackSpeed,
  autoScrollAudio,
  rangeConfig,
  rangeLabel,
  focusMode,
  chromeHidden,
  sidebarCollapsed,
  onChangeSpeed,
  onChangeReciter,
  onToggleAutoScroll,
  onOpenRepeatSheet,
}) => {
  const { setHasBottomDock } = useOptionalChrome();
  const [sleepDrawerOpen, setSleepDrawerOpen] = useState(false);
  const isVisible = Boolean(audioState.url);

  useEffect(() => {
    setHasBottomDock(isVisible);
    if (!isVisible) setSleepDrawerOpen(false);
    return () => setHasBottomDock(false);
  }, [isVisible, setHasBottomDock]);

  if (!isVisible) return null;

  const isRepeatActive =
    rangeConfig.enabled || rangeConfig.repeatPerVerse !== 1 || rangeConfig.repeatRange !== 1;
  const reciterName = RECITERS.find((r) => r.id === reciter)?.name ?? 'Reciter';
  const sleepActive = audioState.sleepMode !== 'off';
  const sleepLabel = formatSleepCountdown(audioState.sleepRemainingSeconds, audioState.sleepMode);

  return (
    <div
      className={`fixed left-[var(--ds-gutter-x)] right-[var(--ds-gutter-x)] z-30 rounded-[var(--ds-radius-card)] bg-ink text-canvas shadow-2xl overflow-hidden transition-all duration-200 ${
        focusMode
          ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+10px)] md:max-w-3xl md:mx-auto'
          : `${
              chromeHidden
                ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+10px)]'
                : 'bottom-[calc(var(--mobile-nav-h)+env(safe-area-inset-bottom,0px)+8px)]'
            } md:bottom-4 ${
              sidebarCollapsed
                ? 'md:left-[calc(var(--ds-sidebar-collapsed-w)+var(--ds-gutter-x))]'
                : 'md:left-[calc(var(--ds-sidebar-collapsed-w)+var(--ds-gutter-x))] lg:left-[calc(var(--ds-sidebar-w)+var(--ds-gutter-x))]'
            }`
      }`}
    >
      {/* Interactive Seekable Progress Scrubber */}
      <div className="relative h-2 bg-canvas/15 group cursor-pointer">
        <div
          className="h-full bg-accent transition-all duration-100 pointer-events-none"
          style={{ width: `${Math.round(audioState.progress * 100)}%` }}
        />
        <input
          type="range"
          min={0}
          max={1000}
          value={Math.round(audioState.progress * 1000)}
          onChange={(e) => audioController.seek(Number(e.target.value) / 1000)}
          aria-label="Seek recitation position"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </div>

      {/* Inline Sleep Timer Bar when toggled */}
      {sleepDrawerOpen && (
        <div className="px-3 py-2 border-b border-canvas/12 bg-canvas/5 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-[11px] font-medium opacity-85">
            <Moon className="w-3.5 h-3.5 text-accent" weight="fill" />
            <span>Sleep Timer</span>
            {sleepActive && sleepLabel && (
              <span className="text-accent font-semibold tabular-nums">· {sleepLabel}</span>
            )}
          </div>
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {SLEEP_TIMER_OPTIONS.map((opt) => {
              const active = audioState.sleepMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    audioController.setSleepTimer(opt.id);
                    if (opt.id === 'off') setSleepDrawerOpen(false);
                  }}
                  className={`min-h-[44px] sm:min-h-[34px] px-2.5 rounded-[var(--ds-radius-inset)] text-[11px] font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                    active
                      ? 'bg-accent text-accent-ink'
                      : 'bg-canvas/10 text-canvas/85 hover:bg-canvas/15'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="px-2.5 sm:px-3.5 py-1.5 flex items-center justify-between gap-2">
        {/* Left: Prev / Play-Pause / Next + Active Verse Info */}
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
          <Tooltip content="Previous Ayah" side="top">
            <button
              type="button"
              onClick={() => audioController.skipPrevious()}
              aria-label="Previous Ayah"
              className="hidden xs:flex min-w-[44px] min-h-[44px] sm:min-w-[38px] rounded-[var(--ds-radius-control)] items-center justify-center opacity-80 hover:opacity-100 active:scale-[0.95]"
            >
              <SkipBack className="w-4 h-4" weight="fill" />
            </button>
          </Tooltip>

          <Tooltip content={audioState.isPlaying ? 'Pause' : 'Resume'} side="top">
            <button
              type="button"
              onClick={() => audioController.togglePlayPause()}
              aria-label={audioState.isPlaying ? 'Pause recitation' : 'Resume recitation'}
              className="min-w-[44px] min-h-[44px] rounded-[var(--ds-radius-control)] bg-accent text-accent-ink flex items-center justify-center shrink-0 active:scale-[0.95] transition-transform"
            >
              {audioState.isPlaying ? (
                <Pause className="w-4 h-4" weight="fill" />
              ) : (
                <Play className="w-4 h-4" weight="fill" />
              )}
            </button>
          </Tooltip>

          <Tooltip content="Next Ayah" side="top">
            <button
              type="button"
              onClick={() => audioController.skipNext()}
              aria-label="Next Ayah"
              className="hidden xs:flex min-w-[44px] min-h-[44px] sm:min-w-[38px] rounded-[var(--ds-radius-control)] items-center justify-center opacity-80 hover:opacity-100 active:scale-[0.95]"
            >
              <SkipForward className="w-4 h-4" weight="fill" />
            </button>
          </Tooltip>

          <div className="min-w-0 ml-1">
            <p className="text-xs font-semibold truncate">
              {audioState.activeTitle}
              {rangeConfig.enabled && (
                <span className="ml-1.5 text-[10px] font-medium text-accent tabular-nums">
                  ({rangeLabel || `${rangeConfig.fromAyah}–${rangeConfig.toAyah}`})
                </span>
              )}
            </p>
            <p className="text-[11px] opacity-75 truncate tabular-nums">
              {audioState.error
                ? audioState.error
                : audioState.delayActive
                  ? `Pause ${rangeConfig.delaySeconds}s to repeat…`
                  : audioState.isLoading
                    ? 'Buffering recitation…'
                    : `${formatTime(audioState.currentTime)} / ${formatTime(audioState.duration)} · ${reciterName}${
                        sleepActive && sleepLabel ? ` · Sleep ${sleepLabel}` : ''
                      }`}
            </p>
          </div>
        </div>

        {/* Right: Reciter quick-switch (lg+), Auto-Scroll, Sleep Timer, Range Repeat, Speed, Close */}
        <div className="flex items-center gap-0.5 shrink-0">
          <select
            aria-label="Quick switch reciter"
            value={reciter}
            onChange={(e) => onChangeReciter(e.target.value as ReciterId)}
            className="hidden xl:block max-w-[165px] h-9 rounded-[var(--ds-radius-inset)] bg-canvas/10 text-canvas text-xs px-2 mr-1 border border-canvas/15 focus:outline-none"
          >
            {RECITERS.map((r) => (
              <option key={r.id} value={r.id} className="text-ink bg-surface">
                {r.name}
              </option>
            ))}
          </select>

          <Tooltip
            content={autoScrollAudio ? 'Auto-scroll active Ayah: On' : 'Auto-scroll active Ayah: Off'}
            side="top"
          >
            <button
              type="button"
              onClick={onToggleAutoScroll}
              aria-label="Toggle auto-scroll to playing verse"
              className={`hidden sm:flex min-w-[40px] min-h-[44px] rounded-[var(--ds-radius-control)] items-center justify-center transition-colors ${
                autoScrollAudio ? 'text-accent' : 'opacity-65 hover:opacity-100'
              }`}
            >
              <ArrowsDownUp className="w-4 h-4" />
            </button>
          </Tooltip>

          <Tooltip
            content={sleepActive ? `Sleep timer: ${sleepLabel}` : 'Audio Sleep Timer'}
            side="top"
          >
            <button
              type="button"
              onClick={() => setSleepDrawerOpen((v) => !v)}
              aria-label="Configure audio sleep timer"
              aria-expanded={sleepDrawerOpen}
              className={`min-w-[44px] min-h-[44px] px-2 rounded-[var(--ds-radius-control)] flex items-center justify-center gap-1 text-xs font-semibold tabular-nums transition-colors ${
                sleepActive || sleepDrawerOpen
                  ? 'bg-accent/25 text-accent'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              <Moon className="w-4 h-4" weight={sleepActive ? 'fill' : 'regular'} />
              {sleepActive && sleepLabel && (
                <span className="hidden sm:inline text-[11px]">{sleepLabel}</span>
              )}
            </button>
          </Tooltip>

          <Tooltip content="Verse Repeat & Hifz Loop" side="top">
            <button
              type="button"
              onClick={onOpenRepeatSheet}
              aria-label="Configure verse and range repeat"
              className={`min-w-[44px] min-h-[44px] px-2 rounded-[var(--ds-radius-control)] flex items-center justify-center gap-1 text-xs font-semibold tabular-nums transition-colors ${
                isRepeatActive ? 'bg-accent/25 text-accent' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <Repeat className="w-4 h-4" />
              {rangeConfig.repeatPerVerse !== 1 && (
                <span className="text-[11px]">
                  {rangeConfig.repeatPerVerse === -1 ? '∞' : `${rangeConfig.repeatPerVerse}×`}
                </span>
              )}
            </button>
          </Tooltip>

          <Tooltip content="Cycle playback speed" side="top">
            <button
              type="button"
              onClick={() => {
                const speeds = [0.75, 1, 1.25, 1.5];
                const nextSpeed = speeds[(speeds.indexOf(playbackSpeed) + 1) % speeds.length];
                onChangeSpeed(nextSpeed);
                audioController.setPlaybackRate(nextSpeed);
              }}
              aria-label="Change playback speed"
              className="min-w-[44px] min-h-[44px] px-2 rounded-[var(--ds-radius-control)] bg-canvas/10 text-xs font-semibold tabular-nums"
            >
              {playbackSpeed}×
            </button>
          </Tooltip>

          <Tooltip content="Close audio player" side="top">
            <button
              type="button"
              onClick={() => audioController.stop()}
              aria-label="Close audio player"
              className="min-w-[44px] min-h-[44px] rounded-[var(--ds-radius-control)] flex items-center justify-center opacity-75 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </Tooltip>
        </div>
      </div>
    </div>
  );
};

export const AudioRangeSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  totalAyahs: number;
  surahName: string;
  browseKind?: 'surah' | 'juz' | 'page';
  ayahKeys?: string[];
  config: AudioRangeConfig;
  onApply: (next: AudioRangeConfig, startNow: boolean) => void;
}> = ({
  open,
  onClose,
  totalAyahs,
  surahName,
  browseKind = 'surah',
  ayahKeys = [],
  config,
  onApply,
}) => {
  const [draft, setDraft] = React.useState<AudioRangeConfig>(config);
  const [sleepState, setSleepState] = React.useState<{
    mode: SleepTimerMode;
    remaining: number | null;
  }>(() => {
    const s = audioController.getState();
    return { mode: s.sleepMode, remaining: s.sleepRemainingSeconds };
  });
  const fromVerseKey = ayahKeys[draft.fromAyah - 1];
  const toVerseKey = ayahKeys[draft.toAyah - 1];
  const isMultiSurahView = browseKind !== 'surah';

  React.useEffect(() => {
    return audioController.subscribe((s) => {
      setSleepState({ mode: s.sleepMode, remaining: s.sleepRemainingSeconds });
    });
  }, []);

  React.useEffect(() => {
    if (open) {
      setDraft({
        ...config,
        fromAyah: Math.max(1, Math.min(totalAyahs, config.fromAyah)),
        toAyah: Math.max(1, Math.min(totalAyahs, config.toAyah || totalAyahs)),
      });
    }
  }, [open, config, totalAyahs]);

  const clampRange = (from: number, to: number) => {
    const safeFrom = Math.max(1, Math.min(totalAyahs, from));
    const safeTo = Math.max(safeFrom, Math.min(totalAyahs, to));
    setDraft((prev) => ({ ...prev, fromAyah: safeFrom, toAyah: safeTo, enabled: true }));
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      desktopVariant="dialog"
      title="Verse Repeat & Hifz Loop"
      subtitle={`${surahName} · ${totalAyahs} verses`}
      footer={
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const reset: AudioRangeConfig = {
                enabled: false,
                fromAyah: 1,
                toAyah: totalAyahs,
                repeatPerVerse: 1,
                repeatRange: 1,
                delaySeconds: 0,
              };
              onApply(reset, false);
              onClose();
            }}
          >
            Reset
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              onApply({ ...draft, enabled: true }, true);
              onClose();
            }}
          >
            <Play className="w-4 h-4" weight="fill" />
            <span>Start Range Loop</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Verse Range Inputs */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between gap-1 mb-1.5">
              <label htmlFor="range-from-ayah" className="text-xs font-medium text-ink-muted">
                {isMultiSurahView ? 'From Verse #' : 'From Ayah'}
              </label>
              {isMultiSurahView && fromVerseKey && (
                <span className="text-[11px] font-semibold text-accent tabular-nums">
                  {fromVerseKey}
                </span>
              )}
            </div>
            <input
              id="range-from-ayah"
              type="number"
              min={1}
              max={totalAyahs}
              value={draft.fromAyah}
              onChange={(e) => clampRange(Number(e.target.value) || 1, draft.toAyah)}
              className="w-full min-h-[44px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-3.5 text-sm font-semibold tabular-nums text-ink"
            />
          </div>
          <div>
            <div className="flex items-center justify-between gap-1 mb-1.5">
              <label htmlFor="range-to-ayah" className="text-xs font-medium text-ink-muted">
                {isMultiSurahView ? 'To Verse #' : 'To Ayah'}
              </label>
              {isMultiSurahView && toVerseKey && (
                <span className="text-[11px] font-semibold text-accent tabular-nums">
                  {toVerseKey}
                </span>
              )}
            </div>
            <input
              id="range-to-ayah"
              type="number"
              min={draft.fromAyah}
              max={totalAyahs}
              value={draft.toAyah}
              onChange={(e) => clampRange(draft.fromAyah, Number(e.target.value) || totalAyahs)}
              className="w-full min-h-[44px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-3.5 text-sm font-semibold tabular-nums text-ink"
            />
          </div>
        </div>

        {/* Repeat Per Verse */}
        <div>
          <p className="text-xs font-medium text-ink-muted mb-2">Repeat Each Verse</p>
          <div className="grid grid-cols-6 gap-1.5">
            {[1, 2, 3, 5, 10, -1].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, repeatPerVerse: n }))}
                className={`min-h-[44px] rounded-[var(--ds-radius-control)] text-xs font-semibold tabular-nums border transition-colors ${
                  draft.repeatPerVerse === n
                    ? 'bg-accent text-accent-ink border-transparent'
                    : 'bg-surface border-hairline-strong text-ink-muted hover:text-ink'
                }`}
              >
                {n === -1 ? '∞' : `${n}×`}
              </button>
            ))}
          </div>
        </div>

        {/* Repeat Full Range */}
        <div>
          <p className="text-xs font-medium text-ink-muted mb-2">Repeat Selected Range</p>
          <div className="grid grid-cols-4 gap-2">
            {[1, 3, 5, -1].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, repeatRange: n }))}
                className={`min-h-[44px] rounded-[var(--ds-radius-control)] text-xs font-semibold tabular-nums border transition-colors ${
                  draft.repeatRange === n
                    ? 'bg-accent text-accent-ink border-transparent'
                    : 'bg-surface border-hairline-strong text-ink-muted hover:text-ink'
                }`}
              >
                {n === -1 ? 'Loop ∞' : `${n}×`}
              </button>
            ))}
          </div>
        </div>

        {/* Delay Between Verses */}
        <div>
          <p className="text-xs font-medium text-ink-muted mb-2">
            Pause Between Verses (listen &amp; recite along)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { sec: 0, label: 'No pause' },
              { sec: 2, label: '2 sec' },
              { sec: 5, label: '5 sec' },
            ].map((opt) => (
              <button
                key={opt.sec}
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, delaySeconds: opt.sec }))}
                className={`min-h-[44px] rounded-[var(--ds-radius-control)] text-xs font-semibold tabular-nums border transition-colors ${
                  draft.delaySeconds === opt.sec
                    ? 'bg-accent text-accent-ink border-transparent'
                    : 'bg-surface border-hairline-strong text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        {/* Audio Sleep Timer */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="text-xs font-medium text-ink-muted flex items-center gap-1.5">
              <Moon className="w-3.5 h-3.5 text-accent" weight="fill" />
              <span>Audio Sleep Timer</span>
            </p>
            {sleepState.mode !== 'off' && (
              <span className="text-[11px] font-semibold text-accent tabular-nums">
                {formatSleepCountdown(sleepState.remaining, sleepState.mode)}
              </span>
            )}
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {SLEEP_TIMER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => audioController.setSleepTimer(opt.id)}
                className={`min-h-[44px] px-1.5 rounded-[var(--ds-radius-control)] text-xs font-semibold tabular-nums border transition-colors ${
                  sleepState.mode === opt.id
                    ? 'bg-accent text-accent-ink border-transparent'
                    : 'bg-surface border-hairline-strong text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </BottomSheet>
  );
};
