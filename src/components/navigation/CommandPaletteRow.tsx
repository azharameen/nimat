import React from 'react';
import {
  BookOpen,
  Books,
  Brain,
  CalendarBlank,
  Compass,
  GearSix,
  GraduationCap,
  Heart,
  KeyReturn,
  Keyboard,
  Palette,
  Sparkle,
  Sun,
} from '@phosphor-icons/react';
import { parseSearchHighlights } from '../../services/quranTextParser';
import type { PaletteIconKind, PaletteResultItem } from '../../utils/commandPaletteSearch';

const PALETTE_ICON_MAP: Record<PaletteIconKind, React.ReactNode> = {
  quran: <BookOpen className="w-4 h-4 text-accent" weight="duotone" />,
  hadith: <Books className="w-4 h-4 text-gold" weight="duotone" />,
  names: <Sun className="w-4 h-4 text-gold" weight="duotone" />,
  worship: <Compass className="w-4 h-4 text-accent" weight="duotone" />,
  hifz: <Brain className="w-4 h-4 text-accent" weight="duotone" />,
  scholar: <Sparkle className="w-4 h-4 text-accent" weight="duotone" />,
  guide: <GraduationCap className="w-4 h-4 text-accent" weight="duotone" />,
  dua: <Heart className="w-4 h-4 text-gold" weight="duotone" />,
  event: <CalendarBlank className="w-4 h-4 text-accent" weight="duotone" />,
  theme: <Palette className="w-4 h-4 text-ink-muted" weight="duotone" />,
  settings: <GearSix className="w-4 h-4 text-accent" weight="duotone" />,
  shortcuts: <Keyboard className="w-4 h-4 text-accent" weight="duotone" />,
};

export interface CommandPaletteRowProps {
  item: PaletteResultItem;
  index: number;
  active: boolean;
  showGroup: boolean;
  onHover: (index: number) => void;
  onExecute: (item: PaletteResultItem) => void;
}

export const CommandPaletteRow: React.FC<CommandPaletteRowProps> = ({
  item,
  index,
  active,
  showGroup,
  onHover,
  onExecute,
}) => {
  const highlightParts = item.highlightedHtml
    ? parseSearchHighlights(item.highlightedHtml)
    : null;

  return (
    <React.Fragment>
      {showGroup && (
        <p className="px-2.5 pt-2.5 pb-1 type-micro font-semibold">
          {item.group}
        </p>
      )}
      <button
        type="button"
        data-idx={index}
        onMouseEnter={() => onHover(index)}
        onClick={() => onExecute(item)}
        className={`w-full min-h-[var(--ds-row-h)] px-3 py-[var(--ds-row-py)] rounded-[var(--ds-radius-control)] flex items-center justify-between gap-3 text-left transition-colors ${
          active ? 'bg-accent/12 text-ink' : 'hover:bg-subtle text-ink'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`w-8 h-8 rounded-[var(--ds-radius-inset)] flex items-center justify-center shrink-0 ${
              active ? 'bg-surface border border-accent/25' : 'bg-subtle'
            }`}
          >
            {PALETTE_ICON_MAP[item.icon]}
          </span>
          <div className="min-w-0">
            <p className="text-sm sm:text-xs font-medium text-ink truncate">{item.title}</p>
            {highlightParts && highlightParts.length > 0 ? (
              <p className="type-meta line-clamp-2 leading-snug mt-0.5">
                {highlightParts.map((seg, sIdx) =>
                  seg.highlighted ? (
                    <mark
                      key={sIdx}
                      className="bg-accent/18 text-ink rounded px-0.5 font-medium"
                    >
                      {seg.text}
                    </mark>
                  ) : (
                    <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                  ),
                )}
              </p>
            ) : (
              <p className="type-meta truncate">{item.subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {item.arabic && (
            <span
              dir="rtl"
              className="font-uthmani text-base text-ink-muted max-w-[130px] truncate"
            >
              {item.arabic}
            </span>
          )}
          {active && (
            <KeyReturn className="hidden md:block w-3.5 h-3.5 text-accent" />
          )}
        </div>
      </button>
    </React.Fragment>
  );
};
