import React, { useEffect } from 'react';
import {
  Pause,
  Play,
  Queue,
  SkipBack,
  SkipForward,
  SpeakerHigh,
  X,
} from '@phosphor-icons/react';
import { useOptionalChrome } from '../../context/ChromeContext';
import {
  hadithSpeechController,
  type HadithSpeechLanguageMode,
  type HadithSpeechSpeed,
  type HadithSpeechState,
} from '../../services/hadithSpeechController';
import { Tooltip } from '../ui';

const SPEEDS: HadithSpeechSpeed[] = [0.75, 1, 1.25];

const MODE_LABELS: Record<HadithSpeechLanguageMode, string> = {
  english: 'EN',
  both: 'AR + EN',
  arabic: 'AR',
};

export interface HadithNarrationDockProps {
  speechState: HadithSpeechState;
  sidebarCollapsed: boolean;
  chromeHidden?: boolean;
  hasPrev: boolean;
  hasNext: boolean;
}

export const HadithNarrationDock: React.FC<HadithNarrationDockProps> = ({
  speechState,
  sidebarCollapsed,
  chromeHidden = false,
  hasPrev,
  hasNext,
}) => {
  const { setHasBottomDock } = useOptionalChrome();
  const isVisible = Boolean(speechState.activeHadithId);

  useEffect(() => {
    setHasBottomDock(isVisible);
    return () => setHasBottomDock(false);
  }, [isVisible, setHasBottomDock]);

  if (!isVisible) return null;

  const statusText = speechState.notice
    ? speechState.notice
    : speechState.isPaused
      ? 'Paused · Device narration'
      : speechState.isPlaying
        ? speechState.currentSegment === 'arabic'
          ? 'Narrating Arabic · Device voice'
          : 'Narrating English · Device voice'
        : 'Narration finished · Tap Play to replay';

  const handleCycleSpeed = () => {
    const idx = SPEEDS.indexOf(speechState.rate);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    hadithSpeechController.setRate(next);
  };

  return (
    <div
      role="region"
      aria-label="Hadith narration player"
      className={`fixed left-[var(--ds-gutter-x)] right-[var(--ds-gutter-x)] z-30 rounded-[var(--ds-radius-card)] bg-ink text-canvas shadow-2xl overflow-hidden transition-all duration-200 ${
        chromeHidden
          ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+10px)]'
          : 'bottom-[calc(var(--mobile-nav-h)+env(safe-area-inset-bottom,0px)+8px)]'
      } md:bottom-4 ${
        sidebarCollapsed
          ? 'md:left-[calc(var(--ds-sidebar-collapsed-w)+var(--ds-gutter-x))]'
          : 'md:left-[calc(var(--ds-sidebar-collapsed-w)+var(--ds-gutter-x))] lg:left-[calc(var(--ds-sidebar-w)+var(--ds-gutter-x))]'
      }`}
    >
      {/* Subtle active narration status bar */}
      <div className="h-1 bg-canvas/15 overflow-hidden">
        <div
          className={`h-full bg-accent transition-all duration-300 ${
            speechState.isPlaying
              ? speechState.currentSegment === 'arabic'
                ? 'w-1/2'
                : 'w-full'
              : speechState.isPaused
                ? 'w-2/3 opacity-60'
                : 'w-0'
          }`}
        />
      </div>

      <div className="px-2.5 sm:px-3.5 py-1.5 flex items-center justify-between gap-2">
        {/* Left: Prev / Play-Pause / Next + Active Hadith Info */}
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
          <Tooltip content="Previous Hadith" side="top">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={() => hadithSpeechController.skipPrevious()}
              aria-label="Previous Hadith"
              className="hidden xs:flex min-w-[44px] min-h-[44px] sm:min-w-[38px] rounded-[var(--ds-radius-control)] items-center justify-center opacity-80 hover:opacity-100 disabled:opacity-30 disabled:pointer-events-none active:scale-[0.95]"
            >
              <SkipBack className="w-4 h-4" weight="fill" />
            </button>
          </Tooltip>

          <Tooltip
            content={speechState.isPlaying ? 'Pause narration' : 'Play / Resume narration'}
            side="top"
          >
            <button
              type="button"
              onClick={() => hadithSpeechController.togglePlayPause()}
              aria-label={speechState.isPlaying ? 'Pause Hadith narration' : 'Play Hadith narration'}
              className="min-w-[44px] min-h-[44px] rounded-[var(--ds-radius-control)] bg-accent text-accent-ink flex items-center justify-center shrink-0 active:scale-[0.95] transition-transform"
            >
              {speechState.isPlaying ? (
                <Pause className="w-4 h-4" weight="fill" />
              ) : (
                <Play className="w-4 h-4" weight="fill" />
              )}
            </button>
          </Tooltip>

          <Tooltip content="Next Hadith" side="top">
            <button
              type="button"
              disabled={!hasNext}
              onClick={() => hadithSpeechController.skipNext()}
              aria-label="Next Hadith"
              className="hidden xs:flex min-w-[44px] min-h-[44px] sm:min-w-[38px] rounded-[var(--ds-radius-control)] items-center justify-center opacity-80 hover:opacity-100 disabled:opacity-30 disabled:pointer-events-none active:scale-[0.95]"
            >
              <SkipForward className="w-4 h-4" weight="fill" />
            </button>
          </Tooltip>

          <div className="min-w-0 ml-1">
            <p className="text-xs font-semibold truncate flex items-center gap-1.5">
              <SpeakerHigh className="w-3.5 h-3.5 text-accent shrink-0 hidden sm:inline" weight="duotone" />
              <span className="truncate">{speechState.activeTitle}</span>
            </p>
            <p className="text-[11px] opacity-75 truncate">{statusText}</p>
          </div>
        </div>

        {/* Right: Language Mode, Auto-Advance, Speed, Close */}
        <div className="flex items-center gap-1 shrink-0">
          <Tooltip content="Narration language (English, Arabic + English, or Arabic)" side="top">
            <select
              aria-label="Narration language mode"
              value={speechState.mode}
              onChange={(e) =>
                hadithSpeechController.setMode(e.target.value as HadithSpeechLanguageMode)
              }
              className="min-h-[44px] rounded-[var(--ds-radius-control)] bg-canvas/10 text-canvas text-xs font-semibold px-2 border border-canvas/15 focus:outline-none whitespace-nowrap shrink-0 cursor-pointer"
            >
              {(Object.keys(MODE_LABELS) as HadithSpeechLanguageMode[]).map((modeKey) => (
                <option key={modeKey} value={modeKey} className="text-ink bg-surface">
                  {MODE_LABELS[modeKey]}
                </option>
              ))}
            </select>
          </Tooltip>

          <Tooltip
            content={
              speechState.autoAdvance
                ? 'Auto-advance to next Hadith: On'
                : 'Auto-advance to next Hadith: Off'
            }
            side="top"
          >
            <button
              type="button"
              onClick={() => hadithSpeechController.setAutoAdvance(!speechState.autoAdvance)}
              aria-label="Toggle auto-advance chapter narration"
              aria-pressed={speechState.autoAdvance}
              className={`hidden sm:flex min-w-[44px] min-h-[44px] px-2 rounded-[var(--ds-radius-control)] items-center justify-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                speechState.autoAdvance
                  ? 'bg-accent/20 text-accent'
                  : 'opacity-65 hover:opacity-100'
              }`}
            >
              <Queue className="w-4 h-4 shrink-0" weight={speechState.autoAdvance ? 'fill' : 'regular'} />
              <span className="hidden lg:inline">Auto-next</span>
            </button>
          </Tooltip>

          <Tooltip content="Cycle narration speed" side="top">
            <button
              type="button"
              onClick={handleCycleSpeed}
              aria-label="Change narration speed"
              className="min-w-[44px] min-h-[44px] px-2 rounded-[var(--ds-radius-control)] bg-canvas/10 text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 hover:bg-canvas/15"
            >
              {speechState.rate}×
            </button>
          </Tooltip>

          <Tooltip content="Stop narration" side="top">
            <button
              type="button"
              onClick={() => hadithSpeechController.stop()}
              aria-label="Close Hadith narration player"
              className="min-w-[44px] min-h-[44px] rounded-[var(--ds-radius-control)] flex items-center justify-center opacity-75 hover:opacity-100 active:scale-[0.95] shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </Tooltip>
        </div>
      </div>
    </div>
  );
};
