import React from 'react';
import { WarningCircle } from '@phosphor-icons/react';

export interface FormFieldProps {
  label?: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  error?: string | null;
  required?: boolean;
  optional?: boolean;
  /** Optional live character count display (e.g. for Textarea) */
  charCount?: number;
  maxLength?: number;
  /** Optional trailing metadata element aligned opposite the label */
  labelTrailing?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/**
 * Editorial FormField shell unifying labels, quiet helper hints, inline
 * validation messages (icon + text, never hue alone), and character counts.
 */
export const FormField: React.FC<FormFieldProps> = ({
  label,
  htmlFor,
  hint,
  error,
  required = false,
  optional = false,
  charCount,
  maxLength,
  labelTrailing,
  className = '',
  children,
}) => {
  const showMetaRow = Boolean(error) || Boolean(hint) || (typeof charCount === 'number' && typeof maxLength === 'number');

  return (
    <div className={`min-w-0 space-y-1.5 ${className}`}>
      {(label || labelTrailing) && (
        <div className="flex items-baseline justify-between gap-2 min-w-0">
          {label ? (
            <label
              htmlFor={htmlFor}
              className="text-xs font-medium text-ink-body leading-snug min-w-0"
            >
              <span>{label}</span>
              {required && (
                <span className="text-danger ml-0.5" aria-hidden="true">
                  *
                </span>
              )}
              {optional && !required && (
                <span className="font-normal ml-1.5 type-micro">
                  Optional
                </span>
              )}
            </label>
          ) : (
            <span />
          )}
          {labelTrailing && (
            <span className="type-micro shrink-0">
              {labelTrailing}
            </span>
          )}
        </div>
      )}

      {children}

      {showMetaRow && (
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0">
            {error ? (
              <p
                role="alert"
                className="flex items-start gap-1 type-micro font-medium text-danger leading-snug"
              >
                <WarningCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" weight="fill" aria-hidden="true" />
                <span>{error}</span>
              </p>
            ) : hint ? (
              <p className="type-micro leading-snug">{hint}</p>
            ) : null}
          </div>
          {typeof charCount === 'number' && typeof maxLength === 'number' && (
            <span
              className={`type-micro shrink-0 ${
                charCount > maxLength ? 'text-danger font-medium' : ''
              }`}
            >
              {charCount}/{maxLength}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export interface FormSectionProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/**
 * Hairline-divided editorial grouping for multi-field forms inside cards or sheets.
 */
export const FormSection: React.FC<FormSectionProps> = ({
  title,
  description,
  action,
  className = '',
  children,
}) => (
  <fieldset className={`min-w-0 space-y-3 border-0 p-0 m-0 ${className}`}>
    <div className="flex items-start justify-between gap-3 pb-2 border-b border-hairline">
      <div className="min-w-0">
        <legend className="text-sm font-semibold text-ink leading-snug">{title}</legend>
        {description && (
          <p className="mt-0.5 text-xs text-ink-muted leading-relaxed">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
    <div className="space-y-3 min-w-0">{children}</div>
  </fieldset>
);

export const FormGrid: React.FC<{
  columns?: 1 | 2 | 3 | 4;
  className?: string;
  children: React.ReactNode;
}> = ({ columns = 2, className = '', children }) => {
  const colClass =
    columns === 1
      ? 'grid-cols-1'
      : columns === 3
        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        : columns === 4
          ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
          : 'grid-cols-1 sm:grid-cols-2';
  return <div className={`grid gap-3 min-w-0 ${colClass} ${className}`}>{children}</div>;
};
