import React, { useId } from 'react';
import { Check, Minus } from '@phosphor-icons/react';

export interface CheckboxProps {
  id?: string;
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
  /** Optional subtle surface border box for selectable card rows */
  variant?: 'plain' | 'card';
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  'aria-label'?: string;
}

/**
 * Custom editorial Checkbox with animated emerald check, indeterminate support,
 * optional description, and full-row >= 44px mobile touch target.
 */
export const Checkbox: React.FC<CheckboxProps> = ({
  id,
  checked,
  indeterminate = false,
  onChange,
  label,
  description,
  variant = 'plain',
  disabled = false,
  invalid = false,
  className = '',
  'aria-label': ariaLabel,
}) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const active = checked || indeterminate;

  return (
    <label
      htmlFor={inputId}
      className={`group flex items-start gap-2.5 min-h-[44px] sm:min-h-[36px] py-1.5 cursor-pointer select-none min-w-0 ${
        variant === 'card'
          ? `px-3 py-2.5 rounded-[var(--ds-radius-control)] border transition-colors ${
              active
                ? 'border-accent/55 bg-accent/6'
                : invalid
                  ? 'border-danger bg-surface'
                  : 'border-hairline bg-surface hover:border-hairline-strong'
            }`
          : ''
      } ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
    >
      <span className="relative flex items-center justify-center shrink-0 mt-0.5">
        <input
          id={inputId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-checked={indeterminate ? 'mixed' : checked}
          aria-label={ariaLabel}
          aria-invalid={invalid || undefined}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={`w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center transition-colors duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-surface ${
            active
              ? 'bg-accent border-accent text-accent-ink'
              : invalid
                ? 'bg-surface border-danger'
                : 'bg-surface border-hairline-strong group-hover:border-accent/70'
          }`}
        >
          {indeterminate ? (
            <Minus className="w-3 h-3" weight="bold" />
          ) : checked ? (
            <Check className="w-3 h-3" weight="bold" />
          ) : null}
        </span>
      </span>

      {(label || description) && (
        <span className="min-w-0 flex-1">
          {label && (
            <span className="block text-sm sm:text-xs font-medium text-ink leading-snug">
              {label}
            </span>
          )}
          {description && (
            <span className="block mt-0.5 type-micro leading-snug">
              {description}
            </span>
          )}
        </span>
      )}
    </label>
  );
};
