import React from 'react';
import { BookOpen } from '@phosphor-icons/react';
import { Collapsible } from '../Accordion';
import { ShimmerText, StatusDot } from '../StandardExtras';

/* ============================================================================
   StreamingStatus — Subtle Live Researching / Streaming Indicator with Shimmer
   ============================================================================ */
export interface StreamingStatusProps {
  label: string;
  active?: boolean;
  className?: string;
}

export const StreamingStatus: React.FC<StreamingStatusProps> = ({
  label,
  active = true,
  className = '',
}) => (
  <div
    role="status"
    aria-live="polite"
    className={`inline-flex items-center gap-2 min-w-0 ${className}`}
  >
    <StatusDot tone="accent" size="xs" live={active} />
    <ShimmerText active={active} className="text-xs font-medium truncate">
      {label}
    </ShimmerText>
  </div>
);

/* ============================================================================
   CitationMarker — Tappable Inline Scripture / Source Reference Marker
   ============================================================================ */
export interface CitationMarkerProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon?: React.ReactNode;
}

export const CitationMarker: React.FC<CitationMarkerProps> = ({
  label,
  icon,
  type = 'button',
  className = '',
  ...rest
}) => (
  <button
    type={type}
    className={`inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 rounded-[var(--ds-radius-inset)] bg-accent/8 border border-accent/20 text-accent hover:bg-accent/15 hover:border-accent/40 type-micro font-medium align-baseline transition-colors cursor-pointer tabular-nums active:scale-[0.97] ${className}`}
    {...rest}
  >
    {icon ?? <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />}
    <span>{label}</span>
  </button>
);

/* ============================================================================
   SourcesPanel — Collapsible Real Citations & Sources Strip
   ============================================================================ */
export interface SourceEntry {
  id: string;
  label: string;
  sublabel?: string;
  onClick?: () => void;
}

export interface SourcesPanelProps {
  sources: ReadonlyArray<SourceEntry>;
  title?: string;
  defaultOpen?: boolean;
  className?: string;
}

export const SourcesPanel: React.FC<SourcesPanelProps> = ({
  sources,
  title,
  defaultOpen = false,
  className = '',
}) => {
  if (sources.length === 0) return null;
  const heading = title ?? `Sources · ${sources.length}`;

  return (
    <Collapsible
      defaultOpen={defaultOpen}
      className={`mt-3 rounded-[var(--ds-radius-control)] border border-hairline bg-surface/70 ${className}`}
      triggerClassName="min-h-[var(--ds-control-h-sm)] px-3 py-1.5 hover:bg-subtle/50 rounded-[var(--ds-radius-control)]"
      contentClassName="px-3 pb-2.5 pt-1 border-t border-hairline/70"
      trigger={
        <span className="inline-flex items-center gap-1.5 type-micro font-semibold text-ink-muted">
          <BookOpen className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
          <span className="tabular-nums">{heading}</span>
        </span>
      }
    >
      <div className="flex flex-wrap gap-1.5 pt-1">
        {sources.map((src) => (
          <button
            key={src.id}
            type="button"
            onClick={src.onClick}
            className="min-h-[32px] px-2.5 py-1 rounded-[var(--ds-radius-inset)] border border-hairline bg-canvas hover:border-accent/40 hover:text-accent text-xs font-medium text-ink transition-colors inline-flex items-center gap-1.5 active:scale-[0.98]"
          >
            <span className="tabular-nums">{src.label}</span>
            {src.sublabel && (
              <span className="type-micro text-ink-muted">· {src.sublabel}</span>
            )}
          </button>
        ))}
      </div>
    </Collapsible>
  );
};
