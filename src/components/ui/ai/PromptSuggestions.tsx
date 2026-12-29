import React from 'react';
import { ArrowUpRight } from '@phosphor-icons/react';

/* ============================================================================
   PromptGrid & FollowUpList — Empty-State Starters & Follow-Up Questions
   ============================================================================ */
export interface PromptGridProps extends React.HTMLAttributes<HTMLDivElement> {
  columns?: 1 | 2;
}

export const PromptGrid: React.FC<PromptGridProps> = ({
  columns = 2,
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`grid gap-2.5 ${
      columns === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
    } ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export interface PromptGridItemProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'title'> {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
}

export const PromptGridItem: React.FC<PromptGridItemProps> = ({
  eyebrow,
  title,
  description,
  icon,
  type = 'button',
  className = '',
  ...rest
}) => (
  <button
    type={type}
    className={`group w-full min-h-[76px] p-3.5 rounded-[var(--ds-radius-control)] border border-hairline bg-surface hover:bg-subtle/60 hover:border-hairline-strong text-left transition-colors duration-150 flex flex-col justify-between gap-2 active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-45 disabled:pointer-events-none ${className}`}
    {...rest}
  >
    <div className="flex items-start justify-between gap-2 w-full min-w-0">
      <div className="flex items-center gap-1.5 min-w-0">
        {icon && (
          <span className="text-accent shrink-0" aria-hidden="true">
            {icon}
          </span>
        )}
        {eyebrow && (
          <span className="type-micro font-medium text-ink-muted truncate">{eyebrow}</span>
        )}
      </div>
      <ArrowUpRight
        className="w-3.5 h-3.5 text-ink-muted/60 group-hover:text-accent transition-colors shrink-0"
        aria-hidden="true"
      />
    </div>
    <div className="min-w-0">
      <p className="text-xs font-semibold text-ink leading-snug">{title}</p>
      {description && (
        <p className="mt-0.5 type-micro text-ink-muted leading-snug line-clamp-2">
          {description}
        </p>
      )}
    </div>
  </button>
);

export interface FollowUpListProps {
  items: ReadonlyArray<string>;
  onSelect: (question: string) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export const FollowUpList: React.FC<FollowUpListProps> = ({
  items,
  onSelect,
  label = 'Continue exploring',
  disabled = false,
  className = '',
}) => {
  if (items.length === 0) return null;
  return (
    <div className={`mt-3 pt-2.5 border-t border-hairline/70 space-y-1.5 ${className}`}>
      <p className="type-micro font-medium text-ink-muted">{label}</p>
      <div className="flex flex-col divide-y divide-hairline/60">
        {items.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(prompt)}
            className="group min-h-[var(--ds-row-h)] py-1.5 flex items-center justify-between gap-2 text-left text-xs text-ink-body hover:text-accent transition-colors disabled:opacity-45 disabled:pointer-events-none"
          >
            <span className="min-w-0 flex-1 leading-snug">{prompt}</span>
            <ArrowUpRight
              className="w-3.5 h-3.5 shrink-0 text-ink-muted/60 group-hover:text-accent transition-colors"
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
    </div>
  );
};
