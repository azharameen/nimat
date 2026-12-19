import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DotsThree } from '@phosphor-icons/react';
import { IconButton } from './Primitives';

export type SpaceTier = 'compact' | 'medium' | 'spacious' | 'full';

export interface ToolbarAction {
  id: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void | Promise<void>;
  /**
   * Priority tier controlling which actions stay directly visible first as space grows.
   * - 'compact': highest priority (stays visible on narrowest cards)
   * - 'medium': high priority
   * - 'spacious': medium priority
   * - 'full': lowest priority (collapses into overflow menu first)
   * Defaults to 'spacious'.
   */
  minTier?: SpaceTier;
  active?: boolean;
  tone?: 'default' | 'gold' | 'danger' | 'accent';
  tooltip?: string;
  tooltipShortcut?: string;
  badge?: string;
  subtitle?: string;
  hidden?: boolean;
  ariaLabel?: string;
}

export interface AdaptiveActionToolbarProps {
  actions: ToolbarAction[];
  /** Optional explicit header/container width in pixels; if omitted, observes parent element directly */
  availableWidth?: number;
  /** Maximum fraction of the parent header width the toolbar may occupy (default 0.42 = 42%) */
  maxToolbarRatio?: number;
  /** Hard maximum width ceiling in pixels for the toolbar even on ultrawide screens (default 280px) */
  maxToolbarWidthPx?: number;
  /** Minimum number of direct actions kept visible alongside the overflow trigger (default 1) */
  minVisibleActions?: number;
  /** Optional controlled popover open state */
  isPopoverOpen?: boolean;
  onTogglePopover?: () => void;
  onClosePopover?: () => void;
  /** Title displayed in the popover menu header */
  popoverTitle?: string;
  /** Subtitle/reference displayed in the popover menu header */
  popoverSubtitle?: string;
  /** Accessibility toolbar label */
  ariaLabel?: string;
  className?: string;
}

const TIER_ORDER: Record<SpaceTier, number> = {
  compact: 0,
  medium: 1,
  spacious: 2,
  full: 3,
};

// Shared singleton ResizeObserver across all mounted toolbars to avoid per-card observer overhead
const observerCallbacks = new WeakMap<Element, Set<(width: number) => void>>();
let sharedResizeObserver: ResizeObserver | null = null;

function observeElementWidth(el: Element, cb: (width: number) => void): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {};
  if (!sharedResizeObserver) {
    sharedResizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = Math.round(entry.contentRect.width);
        if (width <= 0) continue;
        const listeners = observerCallbacks.get(entry.target);
        if (listeners) {
          listeners.forEach((fn) => fn(width));
        }
      }
    });
  }

  let set = observerCallbacks.get(el);
  if (!set) {
    set = new Set();
    observerCallbacks.set(el, set);
    sharedResizeObserver.observe(el);
  }
  set.add(cb);

  return () => {
    const current = observerCallbacks.get(el);
    if (!current) return;
    current.delete(cb);
    if (current.size === 0) {
      sharedResizeObserver?.unobserve(el);
      observerCallbacks.delete(el);
    }
  };
}

export const AdaptiveActionToolbar: React.FC<AdaptiveActionToolbarProps> = ({
  actions,
  availableWidth,
  maxToolbarRatio = 0.42,
  maxToolbarWidthPx = 280,
  minVisibleActions = 1,
  isPopoverOpen: controlledOpen,
  onTogglePopover: controlledToggle,
  onClosePopover: controlledClose,
  popoverTitle,
  popoverSubtitle,
  ariaLabel = 'Action toolbar',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const [internalOpen, setInternalOpen] = useState(false);
  const isPopoverOpen = controlledOpen ?? internalOpen;

  const handleToggle = () => {
    if (controlledToggle) {
      controlledToggle();
    } else {
      setInternalOpen((prev) => !prev);
    }
  };

  const handleClose = () => {
    if (controlledClose) {
      controlledClose();
    } else {
      setInternalOpen(false);
    }
  };

  const [measuredHeaderWidth, setMeasuredHeaderWidth] = useState<number>(
    typeof availableWidth === 'number' && availableWidth > 0 ? availableWidth : 520,
  );

  // Always prefer measuring the actual parent header row directly when availableWidth is not forced
  useLayoutEffect(() => {
    const parentEl = containerRef.current?.parentElement;
    if (parentEl) {
      const initialW = Math.round(parentEl.getBoundingClientRect().width);
      if (initialW > 0) {
        setMeasuredHeaderWidth(initialW);
      }
      return observeElementWidth(parentEl, (w) => {
        setMeasuredHeaderWidth((prev) => (Math.abs(prev - w) >= 2 ? w : prev));
      });
    }
    if (typeof availableWidth === 'number' && availableWidth > 0) {
      setMeasuredHeaderWidth(availableWidth);
    }
    return undefined;
  }, [availableWidth]);

  // Click outside and Escape dismiss
  useEffect(() => {
    if (!isPopoverOpen) return;

    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        handleClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutsideClick, true);
    document.addEventListener('touchstart', handleOutsideClick, true);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick, true);
      document.removeEventListener('touchstart', handleOutsideClick, true);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isPopoverOpen]);

  // Compute exact slot budget based on real header width, ratio cap, and hard max-width ceiling
  const { toolbarActions, overflowActions } = useMemo(() => {
    const visible = actions.filter((a) => !a.hidden);

    // Stable priority ordering by minTier so highest-priority buttons stay visible first
    const prioritized = visible
      .map((action, index) => ({
        action,
        rank: TIER_ORDER[action.minTier ?? 'spacious'],
        index,
      }))
      .sort((a, b) => a.rank - b.rank || a.index - b.index)
      .map((item) => item.action);

    // IconButton is 44px on narrow widths and 38px on wider cards, plus 2px gap
    const slotPx = measuredHeaderWidth < 460 ? 46 : 40;

    // Toolbar budget is strictly bounded by both percentage of header AND max pixel ceiling
    const ratioBudget = measuredHeaderWidth * maxToolbarRatio;
    const clampedBudget = Math.min(ratioBudget, maxToolbarWidthPx);
    const effectiveMinVisible =
      measuredHeaderWidth < 360 ? Math.min(1, minVisibleActions) : minVisibleActions;
    const maxSlots = Math.max(
      effectiveMinVisible + 1,
      Math.floor(clampedBudget / slotPx),
    );

    if (prioritized.length <= maxSlots) {
      return {
        toolbarActions: prioritized,
        overflowActions: [] as ToolbarAction[],
      };
    }

    // Reserve 1 slot for the More options trigger button
    const directCount = Math.max(effectiveMinVisible, maxSlots - 1);
    return {
      toolbarActions: prioritized.slice(0, directCount),
      overflowActions: prioritized.slice(directCount),
    };
  }, [actions, measuredHeaderWidth, maxToolbarRatio, maxToolbarWidthPx, minVisibleActions]);

  const hasOverflow = overflowActions.length > 0;
  const hasActiveItemInOverflow = overflowActions.some((a) => Boolean(a.active || a.badge));

  return (
    <div
      ref={containerRef}
      className={`flex items-center justify-end gap-0.5 shrink-0 max-w-[46%] sm:max-w-[42%] relative ${className}`}
      role="toolbar"
      aria-label={ariaLabel}
    >
      {/* Direct Toolbar Action Buttons */}
      {toolbarActions.map((action) => (
        <IconButton
          key={action.id}
          active={action.active}
          tone={action.tone ?? 'default'}
          tooltip={action.tooltip ?? action.label}
          tooltipShortcut={action.tooltipShortcut}
          onClick={action.onClick}
          aria-label={action.ariaLabel ?? action.label}
        >
          {action.icon}
        </IconButton>
      ))}

      {/* Overflow "More Options" Popover Menu Trigger */}
      {hasOverflow && (
        <div className="relative inline-flex items-center">
          <button
            ref={triggerRef}
            type="button"
            onClick={handleToggle}
            aria-expanded={isPopoverOpen}
            aria-haspopup="menu"
            aria-label={`${ariaLabel} - More options (${overflowActions.length})`}
            title="More options"
            className={`min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] inline-flex items-center justify-center rounded-[var(--ds-radius-control)] transition-all duration-150 active:scale-[0.95] shrink-0 relative ${
              isPopoverOpen
                ? 'bg-accent/15 text-accent ring-1 ring-accent/30'
                : hasActiveItemInOverflow
                  ? 'text-accent bg-accent/8 hover:bg-accent/14'
                  : 'text-ink-muted hover:text-ink hover:bg-subtle'
            }`}
          >
            <DotsThree
              className="w-5 h-5"
              weight={isPopoverOpen || hasActiveItemInOverflow ? 'bold' : 'regular'}
            />
          </button>

          {/* Floating Popover Menu */}
          {isPopoverOpen && (
            <div
              ref={popoverRef}
              role="menu"
              aria-label={popoverTitle ?? ariaLabel}
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-full mt-1.5 z-40 w-56 sm:w-64 max-w-[calc(100vw-32px)] rounded-[var(--ds-radius-card)] bg-elevated/95 backdrop-blur-md shadow-xl p-1.5 animate-scale-in text-left divide-y divide-hairline/60"
            >
              {(popoverTitle || popoverSubtitle) && (
                <div className="px-2.5 py-1.5 text-[11px] font-semibold text-ink-muted flex items-center justify-between">
                  <span className="truncate">{popoverTitle ?? 'More Options'}</span>
                  {popoverSubtitle && (
                    <span className="text-[10px] text-accent tabular-nums shrink-0 ml-1.5">
                      {popoverSubtitle}
                    </span>
                  )}
                </div>
              )}
              <div className="pt-1 space-y-0.5">
                {overflowActions.map((action) => (
                  <button
                    key={action.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      action.onClick();
                      handleClose();
                    }}
                    className="w-full min-h-[44px] sm:min-h-[38px] px-2.5 py-2 rounded-[var(--ds-radius-inset)] text-left flex items-center justify-between gap-2.5 text-xs font-medium text-ink hover:bg-subtle active:bg-subtle/80 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="shrink-0 transition-transform group-hover:scale-110">
                        {action.icon}
                      </span>
                      <div className="min-w-0">
                        <span className="block truncate">{action.label}</span>
                        {action.subtitle && (
                          <span className="block text-[10px] text-ink-muted truncate">
                            {action.subtitle}
                          </span>
                        )}
                      </div>
                    </div>
                    {action.badge && (
                      <span className="text-[10px] font-semibold text-accent shrink-0 px-1.5 py-0.5 rounded bg-accent/10 border border-accent/20 truncate max-w-[100px]">
                        {action.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
