import React, { useEffect, useState } from 'react';
import { Check } from '@phosphor-icons/react';
import {
  getContrastTextColor,
  isValidHexColor,
  normalizeHexColor,
} from '../../../utils/formControls';

export interface ColorSwatchOption {
  value: string; // Hex color string e.g. "#125B43"
  label: string;
}

export interface ColorSwatchPickerProps {
  value: string;
  onChange: (hexColor: string) => void;
  swatches: ReadonlyArray<ColorSwatchOption>;
  allowCustomHex?: boolean;
  ariaLabel?: string;
  shape?: 'circle' | 'rounded';
  disabled?: boolean;
  className?: string;
}

export const DEFAULT_NIMAT_SWATCHES: ReadonlyArray<ColorSwatchOption> = [
  { value: '#125B43', label: 'Sanctuary Emerald' },
  { value: '#96681B', label: 'Antique Brass' },
  { value: '#0E6982', label: 'Indigo Teal' },
  { value: '#1D4ED8', label: 'Lapis Blue' },
  { value: '#8E1546', label: 'Rose Garnet' },
  { value: '#A14A06', label: 'Amber Ochre' },
  { value: '#4A6356', label: 'Calm Sage' },
  { value: '#2F2B22', label: 'Ink Charcoal' },
];

/**
 * Accessible ColorSwatchPicker with contrast-aware checkmark indicators
 * and optional validated hex input.
 */
export const ColorSwatchPicker: React.FC<ColorSwatchPickerProps> = ({
  value,
  onChange,
  swatches = DEFAULT_NIMAT_SWATCHES,
  allowCustomHex = false,
  ariaLabel = 'Choose color',
  shape = 'circle',
  disabled = false,
  className = '',
}) => {
  const [hexDraft, setHexDraft] = useState(value);
  const normalizedSelected = normalizeHexColor(value);

  useEffect(() => {
    setHexDraft(value);
  }, [value]);

  const hexInvalid = hexDraft.trim().length > 0 && !isValidHexColor(hexDraft);
  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-[var(--ds-radius-inset)]';

  return (
    <div className={`space-y-2.5 ${disabled ? 'opacity-50 pointer-events-none' : ''} ${className}`}>
      <div role="radiogroup" aria-label={ariaLabel} className="flex flex-wrap gap-2">
        {swatches.map((swatch) => {
          const normalized = normalizeHexColor(swatch.value);
          const selected = normalized !== null && normalized === normalizedSelected;
          const checkColor = getContrastTextColor(swatch.value);
          return (
            <button
              key={swatch.value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={swatch.label}
              title={swatch.label}
              disabled={disabled}
              onClick={() => {
                const next = normalized ?? swatch.value;
                setHexDraft(next);
                onChange(next);
              }}
              style={{ backgroundColor: swatch.value }}
              className={`min-w-[var(--ds-control-h)] min-h-[var(--ds-control-h)] md:w-8 md:h-8 md:min-w-0 md:min-h-0 ${shapeClass} border border-ink/15 flex items-center justify-center transition-transform hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
                selected ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : ''
              }`}
            >
              {selected && (
                <Check className="w-4 h-4" weight="bold" style={{ color: checkColor }} aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {allowCustomHex && (
        <div className="flex items-center gap-2 max-w-[180px]">
          <span
            aria-hidden="true"
            style={{
              backgroundColor: isValidHexColor(hexDraft) ? hexDraft : 'transparent',
            }}
            className={`w-6 h-6 ${shapeClass} border border-hairline-strong shrink-0`}
          />
          <input
            type="text"
            value={hexDraft}
            aria-label="Custom hex color"
            aria-invalid={hexInvalid || undefined}
            placeholder="#125B43"
            onChange={(e) => {
              const raw = e.target.value;
              setHexDraft(raw);
              const normalized = normalizeHexColor(raw);
              if (normalized) onChange(normalized);
            }}
            className={`flex-1 min-w-0 min-h-[var(--ds-control-h)] sm:min-h-[var(--ds-control-h-sm)] rounded-[var(--ds-radius-control)] border px-2.5 py-1 font-mono text-xs text-ink bg-surface focus:outline-none focus:border-accent ${
              hexInvalid ? 'border-danger' : 'border-hairline-strong'
            }`}
          />
        </div>
      )}
    </div>
  );
};
