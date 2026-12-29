import React, { useRef } from 'react';

export interface RadioOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
}

export interface RadioGroupProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<RadioOption<T>>;
  ariaLabel: string;
  orientation?: 'vertical' | 'horizontal';
  variant?: 'plain' | 'card';
  disabled?: boolean;
  className?: string;
}

/**
 * Accessible editorial RadioGroup supporting plain rows, hairline card rows,
 * vertical/horizontal layouts, and arrow-key roving focus.
 */
export function RadioGroup<T extends string = string>({
  value,
  onChange,
  options,
  ariaLabel,
  orientation = 'vertical',
  variant = 'plain',
  disabled = false,
  className = '',
}: RadioGroupProps<T>) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let delta = 0;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') delta = 1;
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') delta = -1;
    else return;

    event.preventDefault();
    let next = index;
    for (let i = 0; i < options.length; i += 1) {
      next = (next + delta + options.length) % options.length;
      if (!options[next].disabled && !disabled) {
        onChange(options[next].value);
        buttonRefs.current[next]?.focus();
        break;
      }
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`${
        orientation === 'horizontal' ? 'flex flex-wrap gap-2' : 'space-y-1.5'
      } ${className}`}
    >
      {options.map((opt, idx) => {
        const selected = opt.value === value;
        const isDisabled = disabled || Boolean(opt.disabled);
        return (
          <button
            key={opt.value}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            disabled={isDisabled}
            onClick={() => !isDisabled && onChange(opt.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`group flex items-start gap-2.5 text-left min-h-[44px] sm:min-h-[38px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-45 disabled:cursor-not-allowed ${
              orientation === 'vertical' ? 'w-full' : ''
            } ${
              variant === 'card'
                ? `px-3 py-2.5 rounded-[var(--ds-radius-control)] border ${
                    selected
                      ? 'border-accent/65 bg-accent/6'
                      : 'border-hairline bg-surface hover:border-hairline-strong'
                  }`
                : 'py-1.5 px-1 rounded-[var(--ds-radius-inset)]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`mt-0.5 w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                selected
                  ? 'border-accent bg-surface'
                  : 'border-hairline-strong bg-surface group-hover:border-accent/65'
              }`}
            >
              {selected && <span className="w-2.5 h-2.5 rounded-full bg-accent" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm sm:text-xs font-medium text-ink leading-snug">
                {opt.label}
              </span>
              {opt.description && (
                <span className="block mt-0.5 type-micro leading-snug">
                  {opt.description}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
