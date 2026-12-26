import React from 'react';
import type { ReviewQuality } from '../../services/sm2';
import { Button, KeyboardShortcut } from '../ui';

export interface HifzRecallRatingBarProps {
  onRate: (quality: ReviewQuality) => void;
}

const RATING_OPTIONS: ReadonlyArray<{
  quality: ReviewQuality;
  label: string;
  shortcut: string;
  sublabel: string;
  variant: 'danger-subtle' | 'secondary' | 'primary';
  className: string;
}> = [
  {
    quality: 1,
    label: 'Again',
    shortcut: 'A',
    sublabel: '10 min',
    variant: 'danger-subtle',
    className: '!min-h-[48px] flex-col gap-0 !py-2 !border !border-danger/30',
  },
  {
    quality: 3,
    label: 'Hard',
    shortcut: 'H',
    sublabel: 'Soon',
    variant: 'secondary',
    className:
      '!min-h-[48px] flex-col gap-0 !py-2 !border-warning/35 !bg-warning/10 !text-warning hover:!bg-warning/18',
  },
  {
    quality: 4,
    label: 'Good',
    shortcut: 'G',
    sublabel: 'Next Step',
    variant: 'secondary',
    className:
      '!min-h-[48px] flex-col gap-0 !py-2 !border-accent/35 !bg-accent/10 !text-accent hover:!bg-accent/18',
  },
  {
    quality: 5,
    label: 'Easy',
    shortcut: 'E',
    sublabel: 'Mastered',
    variant: 'primary',
    className: '!min-h-[48px] flex-col gap-0 !py-2',
  },
];

export const HifzRecallRatingBar: React.FC<HifzRecallRatingBarProps> = ({ onRate }) => (
  <div className="pt-3 border-t border-hairline space-y-2.5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs font-medium text-ink-muted">
        Rate your recall to schedule next review:
      </p>
      <span className="sm:hidden type-micro">
        Swipe card right: Good · left: Again
      </span>
      <span className="hidden sm:inline type-micro">
        Shortcuts: Space play · M mode · A / H / G / E rate
      </span>
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {RATING_OPTIONS.map((opt) => (
        <Button
          key={opt.quality}
          variant={opt.variant}
          onClick={() => onRate(opt.quality)}
          className={opt.className}
        >
          <span className="text-xs font-semibold inline-flex items-center gap-1.5">
            <span>{opt.label}</span>
            <KeyboardShortcut
              shortcut={opt.shortcut}
              size="xs"
              tone="inverse"
              deviceOnly
            />
          </span>
          <span className="type-micro text-inherit opacity-85 tabular-nums">{opt.sublabel}</span>
        </Button>
      ))}
    </div>
  </div>
);
