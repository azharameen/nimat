import React from 'react';

/* ============================================================================
   PromptComposer — Unified Single-Elevation Rounded Input Footer
   Houses attachment tray, auto-growing borderless textarea, and inline toolbar.
   ============================================================================ */
export interface PromptComposerProps extends React.HTMLAttributes<HTMLDivElement> {
  banner?: React.ReactNode;
  footerNote?: React.ReactNode;
  maxWidthClass?: string;
}

export const PromptComposer: React.FC<PromptComposerProps> = ({
  banner,
  footerNote,
  maxWidthClass = 'max-w-3xl',
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`shrink-0 border-t border-hairline bg-canvas/95 backdrop-blur-md px-3 sm:px-6 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] ${className}`}
    {...rest}
  >
    <div className={`${maxWidthClass} mx-auto space-y-2`}>
      {banner}
      <div className="rounded-[var(--ds-radius-card)] border border-hairline-strong bg-surface shadow-xs transition-colors focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15">
        {children}
      </div>
      {footerNote && (
        <div className="px-1 type-micro text-ink-muted text-center">{footerNote}</div>
      )}
    </div>
  </div>
);

export const PromptComposerAttachments: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`flex flex-wrap items-center gap-1.5 px-3 pt-2.5 pb-1 ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export type PromptComposerTextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const PromptComposerTextarea = React.forwardRef<
  HTMLTextAreaElement,
  PromptComposerTextareaProps
>(({ className = '', ...rest }, ref) => (
  <textarea
    ref={ref}
    className={`w-full resize-none bg-transparent px-3.5 pt-3 pb-1.5 text-sm text-ink placeholder:text-ink-muted/80 leading-relaxed focus:outline-none disabled:opacity-50 max-h-[160px] overflow-y-auto ds-scrollbar ${className}`}
    {...rest}
  />
));
PromptComposerTextarea.displayName = 'PromptComposerTextarea';

export interface PromptComposerToolbarProps extends React.HTMLAttributes<HTMLDivElement> {
  left?: React.ReactNode;
  right?: React.ReactNode;
}

export const PromptComposerToolbar: React.FC<PromptComposerToolbarProps> = ({
  left,
  right,
  className = '',
  ...rest
}) => (
  <div
    className={`flex items-center justify-between gap-2 px-2 pb-2 pt-0.5 min-w-0 ${className}`}
    {...rest}
  >
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-0 flex-wrap">{left}</div>
    <div className="flex items-center gap-1 shrink-0">{right}</div>
  </div>
);
