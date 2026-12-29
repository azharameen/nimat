import React from 'react';
import { Tooltip } from '../Tooltip';

/* ============================================================================
   ChatMessage & ChatBubble — Open Editorial Assistant + Subtle User Bubble
   ============================================================================ */
export interface ChatMessageProps extends React.HTMLAttributes<HTMLElement> {
  role: 'user' | 'assistant';
  align?: 'start' | 'end';
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  role,
  align,
  className = '',
  children,
  ...rest
}) => {
  const resolvedAlign = align ?? (role === 'user' ? 'end' : 'start');
  return (
    <article
      data-role={role}
      className={`min-w-0 flex flex-col ${
        resolvedAlign === 'end' ? 'items-end' : 'items-stretch'
      } ${className}`}
      {...rest}
    >
      {children}
    </article>
  );
};

export interface ChatBubbleProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'user' | 'editorial';
}

export const ChatBubble: React.FC<ChatBubbleProps> = ({
  variant = 'user',
  className = '',
  children,
  ...rest
}) =>
  variant === 'editorial' ? (
    <div className={`min-w-0 max-w-[68ch] text-ink-body ${className}`} {...rest}>
      {children}
    </div>
  ) : (
    <div
      className={`min-w-0 max-w-[88%] sm:max-w-[78%] rounded-[var(--ds-radius-card)] rounded-br-[var(--ds-radius-inset)] bg-subtle border border-hairline px-3.5 sm:px-4 py-2.5 text-ink ${className}`}
      {...rest}
    >
      {children}
    </div>
  );

export interface ChatMessageHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  leading?: React.ReactNode;
  title: React.ReactNode;
  meta?: React.ReactNode;
  trailing?: React.ReactNode;
}

export const ChatMessageHeader: React.FC<ChatMessageHeaderProps> = ({
  leading,
  title,
  meta,
  trailing,
  className = '',
  ...rest
}) => (
  <div
    className={`flex items-center justify-between gap-2 min-w-0 mb-1.5 ${className}`}
    {...rest}
  >
    <div className="flex items-center gap-2 min-w-0">
      {leading && <span className="shrink-0 flex items-center">{leading}</span>}
      <span className="text-xs font-semibold text-ink truncate">{title}</span>
      {meta && (
        <span className="type-micro text-ink-muted inline-flex items-center gap-1.5 min-w-0">
          <span aria-hidden="true" className="opacity-50 select-none">
            ·
          </span>
          <span className="truncate">{meta}</span>
        </span>
      )}
    </div>
    {trailing && <div className="shrink-0 flex items-center gap-1">{trailing}</div>}
  </div>
);

export const ChatMessageActions: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`mt-2.5 flex flex-wrap items-center gap-1 ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export interface ChatMessageActionProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  label?: string;
  tooltip?: string;
  active?: boolean;
}

export const ChatMessageAction: React.FC<ChatMessageActionProps> = ({
  icon,
  label,
  tooltip,
  active = false,
  type = 'button',
  className = '',
  ...rest
}) => {
  const btn = (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--ds-radius-inset)] transition-colors duration-150 shrink-0 active:scale-[0.96] disabled:opacity-45 disabled:pointer-events-none ${
        label
          ? 'min-h-[var(--ds-control-h-sm)] px-2 py-1 text-xs font-medium'
          : 'min-w-[var(--ds-control-h-sm)] min-h-[var(--ds-control-h-sm)]'
      } ${
        active
          ? 'bg-accent/10 text-accent'
          : 'text-ink-muted hover:text-ink hover:bg-subtle'
      } ${className}`}
      {...rest}
    >
      <span className="shrink-0 flex items-center" aria-hidden="true">
        {icon}
      </span>
      {label && <span>{label}</span>}
    </button>
  );

  if (tooltip && !label) {
    return <Tooltip content={tooltip}>{btn}</Tooltip>;
  }
  return btn;
};
