import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Plus } from '@phosphor-icons/react';
import { clampNumber, parseNumericInput, stepNumber } from '../../../utils/formControls';

export interface NumberInputProps {
  id?: string;
  name?: string;
  value: number | string;
  onValueChange: (value: number) => void;
  /** Optional raw string callback for forms that allow temporarily clearing input */
  onRawChange?: (raw: string) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  surface?: 'surface' | 'canvas';
  size?: 'sm' | 'md';
  /** Hide stepper buttons for ultra-dense inline numeric cells */
  hideSteppers?: boolean;
  invalid?: boolean;
  disabled?: boolean;
  align?: 'left' | 'center';
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}

/**
 * Editorial NumberInput with tactile minus/plus steppers, min/max clamping,
 * decimal precision rounding, hold-to-step repeat, and tabular numerals.
 */
export const NumberInput: React.FC<NumberInputProps> = ({
  id,
  name,
  value,
  onValueChange,
  onRawChange,
  min,
  max,
  step = 1,
  placeholder,
  prefix,
  suffix,
  surface = 'surface',
  size = 'md',
  hideSteppers = false,
  invalid = false,
  disabled = false,
  align = 'left',
  className = '',
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
}) => {
  const [draft, setDraft] = useState<string>(value === '' ? '' : String(value));
  const [focused, setFocused] = useState(false);
  const holdTimeoutRef = useRef<number | null>(null);
  const holdIntervalRef = useRef<number | null>(null);
  const latestValueRef = useRef<number>(
    typeof value === 'number' ? value : parseNumericInput(String(value)) ?? min ?? 0,
  );

  useEffect(() => {
    const numeric =
      typeof value === 'number' ? value : parseNumericInput(String(value)) ?? min ?? 0;
    latestValueRef.current = numeric;
    if (!focused) {
      setDraft(value === '' ? '' : String(value));
    }
  }, [value, focused, min]);

  const stopHold = useCallback(() => {
    if (holdTimeoutRef.current !== null) {
      window.clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (holdIntervalRef.current !== null) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  }, []);

  useEffect(() => stopHold, [stopHold]);

  const performStep = useCallback(
    (delta: number) => {
      if (disabled) return;
      const next = stepNumber(latestValueRef.current, delta, step, min, max);
      latestValueRef.current = next;
      setDraft(String(next));
      onRawChange?.(String(next));
      onValueChange(next);
    },
    [disabled, step, min, max, onRawChange, onValueChange],
  );

  const startHold = (delta: number) => {
    if (disabled) return;
    performStep(delta);
    stopHold();
    holdTimeoutRef.current = window.setTimeout(() => {
      holdIntervalRef.current = window.setInterval(() => performStep(delta), 85);
    }, 380);
  };

  const currentNumeric =
    typeof value === 'number' ? value : parseNumericInput(String(value));
  const atMin =
    typeof min === 'number' && currentNumeric !== null && currentNumeric <= min;
  const atMax =
    typeof max === 'number' && currentNumeric !== null && currentNumeric >= max;

  const heightClass =
    size === 'sm' ? 'min-h-[40px] sm:min-h-[34px]' : 'min-h-[44px] sm:min-h-[40px]';
  const btnWidthClass =
    size === 'sm' ? 'w-9 sm:w-8' : 'w-11 sm:w-9';

  return (
    <div
      className={`flex items-stretch overflow-hidden rounded-[var(--ds-radius-control)] border transition-colors focus-within:border-accent ${
        surface === 'canvas' ? 'bg-canvas' : 'bg-surface'
      } ${invalid ? 'border-danger' : 'border-hairline-strong'} ${
        disabled ? 'opacity-50 pointer-events-none' : ''
      } ${heightClass} ${className}`}
    >
      {!hideSteppers && (
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled || atMin}
          aria-label="Decrease value"
          onPointerDown={() => startHold(-1)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          className={`${btnWidthClass} shrink-0 flex items-center justify-center border-r border-hairline text-ink-muted hover:text-ink hover:bg-subtle active:bg-subtle/90 disabled:opacity-35 disabled:cursor-not-allowed transition-colors select-none`}
        >
          <Minus className="w-3.5 h-3.5" weight="bold" aria-hidden="true" />
        </button>
      )}

      <div className="flex-1 min-w-0 flex items-center px-2.5 gap-1.5">
        {prefix && (
          <span className="text-xs font-medium text-ink-muted shrink-0 select-none">
            {prefix}
          </span>
        )}
        <input
          id={id}
          name={name}
          type="text"
          inputMode={step < 1 ? 'decimal' : 'numeric'}
          value={draft}
          disabled={disabled}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          aria-invalid={invalid || undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            const parsed = parseNumericInput(draft);
            if (parsed === null) {
              if (onRawChange) {
                setDraft('');
                onRawChange('');
              } else {
                const fallback = clampNumber(min ?? 0, min, max);
                setDraft(String(fallback));
                onValueChange(fallback);
              }
              return;
            }
            const clamped = clampNumber(parsed, min, max);
            latestValueRef.current = clamped;
            setDraft(String(clamped));
            onRawChange?.(String(clamped));
            onValueChange(clamped);
          }}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            onRawChange?.(raw);
            const parsed = parseNumericInput(raw);
            if (parsed !== null) {
              const clamped = clampNumber(parsed, min, max);
              latestValueRef.current = clamped;
              onValueChange(clamped);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              performStep(1);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              performStep(-1);
            }
          }}
          className={`flex-1 min-w-0 bg-transparent py-1.5 text-sm sm:text-xs font-medium text-ink placeholder:text-ink-muted/70 tabular-nums focus:outline-none ${
            align === 'center' || (!hideSteppers && !prefix && !suffix)
              ? 'text-center'
              : 'text-left'
          }`}
        />
        {suffix && (
          <span className="type-micro font-medium shrink-0 select-none">
            {suffix}
          </span>
        )}
      </div>

      {!hideSteppers && (
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled || atMax}
          aria-label="Increase value"
          onPointerDown={() => startHold(1)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          className={`${btnWidthClass} shrink-0 flex items-center justify-center border-l border-hairline text-ink-muted hover:text-ink hover:bg-subtle active:bg-subtle/90 disabled:opacity-35 disabled:cursor-not-allowed transition-colors select-none`}
        >
          <Plus className="w-3.5 h-3.5" weight="bold" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
