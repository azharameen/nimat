import React, { useId, useState } from 'react';
import { clampNumber } from '../../../utils/formControls';

export interface SliderMark {
  value: number;
  label: string;
}

export interface SliderProps {
  id?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  /** Formats the floating tooltip & aria-valuetext (e.g. "28px" or "1:24") */
  formatValue?: (value: number) => string;
  showTooltip?: boolean;
  marks?: ReadonlyArray<SliderMark>;
  size?: 'sm' | 'md';
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}

/**
 * Custom editorial Slider replacing raw OS range inputs:
 * Filled emerald progress track, tactile thumb scaling, floating value tooltip
 * while hovered/focused/dragging, optional stop marks, and full native keyboard support.
 */
export const Slider: React.FC<SliderProps> = ({
  id,
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  formatValue,
  showTooltip = true,
  marks,
  size = 'md',
  disabled = false,
  className = '',
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
}) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const safeMax = max > min ? max : min + 1;
  const clamped = clampNumber(value, min, safeMax);
  const percent = ((clamped - min) / (safeMax - min)) * 100;
  const displayValue = formatValue ? formatValue(clamped) : String(clamped);
  const tooltipVisible = showTooltip && !disabled && (dragging || hovered || focused);

  const trackHeightClass = size === 'sm' ? 'h-1.5' : 'h-2';
  const thumbSizeClass = size === 'sm' ? 'w-4 h-4' : 'w-[18px] h-[18px]';
  const hitHeightClass = size === 'sm' ? 'h-7' : 'h-9';

  return (
    <div className={`w-full min-w-0 ${disabled ? 'opacity-50 pointer-events-none' : ''} ${className}`}>
      <div
        className={`relative flex items-center select-none ${hitHeightClass}`}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => {
          setHovered(false);
          setDragging(false);
        }}
      >
        {/* Background track */}
        <div className={`w-full rounded-full bg-subtle overflow-hidden ${trackHeightClass}`}>
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-75"
            style={{ width: `${percent}%` }}
          />
        </div>

        {/* Visual tactile thumb */}
        <span
          aria-hidden="true"
          style={{ left: `${percent}%` }}
          className={`pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-elevated border-2 border-accent shadow-sm transition-transform duration-150 ${thumbSizeClass} ${
            dragging ? 'scale-115 shadow-md' : hovered || focused ? 'scale-105' : 'scale-100'
          } ${focused ? 'ring-2 ring-accent/35 ring-offset-2 ring-offset-surface' : ''}`}
        />

        {/* Floating live value tooltip */}
        {tooltipVisible && (
          <span
            aria-hidden="true"
            style={{ left: `${percent}%` }}
            className="pointer-events-none absolute -top-6 -translate-x-1/2 whitespace-nowrap rounded-[var(--ds-radius-inset)] bg-ink px-2 py-0.5 type-micro font-semibold text-canvas shadow-md tabular-nums animate-fade-in"
          >
            {displayValue}
          </span>
        )}

        {/* Accessible native range overlay (preserves touch drag, screen readers & keyboard) */}
        <input
          id={inputId}
          type="range"
          min={min}
          max={max}
          step={step}
          value={clamped}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          aria-valuetext={displayValue}
          onChange={(e) => onChange(Number(e.target.value))}
          onPointerDown={() => setDragging(true)}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            setDragging(false);
          }}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed m-0"
        />
      </div>

      {marks && marks.length > 0 && (
        <div className="relative mt-0.5 h-4 w-full" aria-hidden="true">
          {marks.map((mark) => {
            const markPct = clampNumber(((mark.value - min) / (safeMax - min)) * 100, 0, 100);
            const active = Math.abs(clamped - mark.value) < step * 0.6;
            const translateClass =
              markPct <= 2 ? '' : markPct >= 98 ? '-translate-x-full' : '-translate-x-1/2';
            return (
              <span
                key={mark.value}
                style={{ left: `${markPct}%` }}
                className={`absolute top-0 ${translateClass} type-micro text-inherit whitespace-nowrap tabular-nums ${
                  active ? 'text-accent font-semibold' : 'text-ink-muted'
                }`}
              >
                {mark.label}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};
