import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  Brain,
  GraduationCap,
  Lightbulb,
  Microphone,
  Sparkle,
} from '@phosphor-icons/react';
import { Tooltip } from '../ui';

export type HubStudyTab = 'guides' | 'lessons' | 'topics' | 'scholar';
export type HubPracticeTab = 'hifz' | 'tutor';

const BACK_BUTTON_CLASS =
  'min-h-[var(--ds-control-h)] px-2.5 sm:px-3 rounded-[var(--ds-radius-control)] border border-hairline bg-canvas text-xs font-medium text-ink-muted hover:text-ink hover:border-hairline-strong flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors active:scale-[0.98]';

const SUBNAV_BAR_CLASS =
  'mb-3 sm:mb-4 flex items-center gap-1.5 p-1 rounded-[var(--ds-radius-card)] bg-surface border border-hairline overflow-x-auto no-scrollbar shrink-0';

function handleTabListKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
  const buttons = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not([disabled])'),
  );
  if (buttons.length === 0) return;
  const currentIdx = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (currentIdx === -1) return;

  let nextIdx: number | null = null;
  if (event.key === 'ArrowRight') nextIdx = (currentIdx + 1) % buttons.length;
  else if (event.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + buttons.length) % buttons.length;
  else if (event.key === 'Home') nextIdx = 0;
  else if (event.key === 'End') nextIdx = buttons.length - 1;

  if (nextIdx !== null) {
    event.preventDefault();
    buttons[nextIdx].focus();
    buttons[nextIdx].click();
  }
}

export interface HubStudyBarProps {
  active: HubStudyTab;
  onBackToHub: () => void;
  onSelect: (sub: HubStudyTab) => void;
}

const STUDY_ITEMS: ReadonlyArray<{
  id: HubStudyTab;
  label: string;
  tooltip: string;
  icon: typeof BookOpen;
}> = [
  {
    id: 'guides',
    label: 'Guides',
    tooltip: 'Practice & ruling guides (Wudu, Salah & Fiqh)',
    icon: BookOpen,
  },
  {
    id: 'lessons',
    label: 'Lessons',
    tooltip: 'Daily lessons (Tajweed, Arabic roots & Seerah)',
    icon: GraduationCap,
  },
  {
    id: 'topics',
    label: 'Topics',
    tooltip: 'Life guidance topics (Quran & Hadith)',
    icon: Lightbulb,
  },
  {
    id: 'scholar',
    label: 'AI Scholar',
    tooltip: 'Open AI Scholar (Islamic Q&A)',
    icon: Sparkle,
  },
];

export const HubStudyBar: React.FC<HubStudyBarProps> = ({
  active,
  onBackToHub,
  onSelect,
}) => (
  <div
    role="tablist"
    aria-label="Hub Study sections"
    onKeyDown={handleTabListKeyDown}
    className={SUBNAV_BAR_CLASS}
  >
    <Tooltip content="Back to Hub overview" side="bottom">
      <button
        type="button"
        onClick={onBackToHub}
        aria-label="Back to Hub overview"
        className={BACK_BUTTON_CLASS}
      >
        <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
        <span>Hub</span>
      </button>
    </Tooltip>
    <div className="w-px h-5 bg-hairline shrink-0" aria-hidden="true" />
    {STUDY_ITEMS.map((item) => {
      const Icon = item.icon;
      const isActive = active === item.id;
      return (
        <Tooltip key={item.id} content={item.tooltip} side="bottom" className="flex-1 min-w-[78px]">
          <button
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onSelect(item.id)}
            className={`w-full min-h-[var(--ds-control-h)] px-2.5 sm:px-3.5 rounded-[var(--ds-radius-control)] flex items-center justify-center gap-1.5 text-xs sm:text-[13px] font-medium whitespace-nowrap transition-colors shrink-0 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              isActive
                ? 'bg-accent text-accent-ink'
                : 'text-ink-muted hover:bg-subtle hover:text-ink'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" weight={isActive ? 'duotone' : 'regular'} />
            <span>{item.label}</span>
          </button>
        </Tooltip>
      );
    })}
  </div>
);

export interface HubPracticeBarProps {
  active: HubPracticeTab;
  dueHifzCount: number;
  onBackToHub: () => void;
  onSelect: (sub: HubPracticeTab) => void;
}

const PRACTICE_ITEMS: ReadonlyArray<{
  id: HubPracticeTab;
  label: string;
  tooltip: string;
  icon: typeof Brain;
}> = [
  {
    id: 'hifz',
    label: 'Hifz',
    tooltip: 'Memorization studio (Hifz) — Quran & Hadith flashcards',
    icon: Brain,
  },
  {
    id: 'tutor',
    label: 'Tutor',
    tooltip: 'Voice recitation tutor (Tajweed & Makharij)',
    icon: Microphone,
  },
];

export const HubPracticeBar: React.FC<HubPracticeBarProps> = ({
  active,
  dueHifzCount,
  onBackToHub,
  onSelect,
}) => (
  <div
    role="tablist"
    aria-label="Hub Practice sections"
    onKeyDown={handleTabListKeyDown}
    className={SUBNAV_BAR_CLASS}
  >
    <Tooltip content="Back to Hub overview" side="bottom">
      <button
        type="button"
        onClick={onBackToHub}
        aria-label="Back to Hub overview"
        className={BACK_BUTTON_CLASS}
      >
        <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
        <span>Hub</span>
      </button>
    </Tooltip>
    <div className="w-px h-5 bg-hairline shrink-0" aria-hidden="true" />
    {PRACTICE_ITEMS.map((item) => {
      const Icon = item.icon;
      const isActive = active === item.id;
      const tooltipText =
        item.id === 'hifz' && dueHifzCount > 0
          ? `${item.tooltip} · ${dueHifzCount} due`
          : item.tooltip;
      return (
        <Tooltip key={item.id} content={tooltipText} side="bottom" className="flex-1 min-w-[96px]">
          <button
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onSelect(item.id)}
            className={`w-full min-h-[var(--ds-control-h)] px-3 sm:px-4 rounded-[var(--ds-radius-control)] flex items-center justify-center gap-1.5 text-xs sm:text-[13px] font-medium whitespace-nowrap transition-colors shrink-0 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              isActive
                ? 'bg-accent text-accent-ink'
                : 'text-ink-muted hover:bg-subtle hover:text-ink'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" weight={isActive ? 'duotone' : 'regular'} />
            <span>{item.label}</span>
            {item.id === 'hifz' && dueHifzCount > 0 && (
              <span
                className={`type-micro text-inherit font-semibold tabular-nums ${
                  isActive ? 'text-accent-ink/90' : 'text-accent'
                }`}
              >
                {dueHifzCount}
              </span>
            )}
          </button>
        </Tooltip>
      );
    })}
  </div>
);
