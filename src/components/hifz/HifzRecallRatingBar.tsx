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
  variant: 'danger-subtle' | 'warning-subtle' | 'accent-subtle' | 'primary';
}> = [
  {
    quality: 1,
    label: 'Again',
    shortcut: 'A',
    sublabel: '10 min',
    variant: 'danger-subtle',
  },
  {
    quality: 3,
    label: 'Hard',
    shortcut: 'H',
    sublabel: 'Soon',
    variant: 'warning-subtle',
  },
  {
    quality: 4,
    label: 'Good',
    shortcut: 'G',
    sublabel: 'Next Step',
    variant: 'accent-subtle',
  },
  {
    quality: 5,
    label: 'Easy',
    shortcut: 'E',
    sublabel: 'Mastered',
    variant: 'primary',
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
          size="tile"
          onClick={() => onRate(opt.quality)}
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
