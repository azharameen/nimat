import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useEscapeKey } from '../../../hooks/useDialogA11y';
import { useMediaQuery, useOnClickOutside } from '../../../hooks/useReusableLogic';
import { computePopoverPosition, type PopoverPositionResult } from '../../../utils/formControls';
import { BottomSheet } from '../BottomSheet';

export interface PopoverSurfaceProps {
  open: boolean;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  title: string;
  subtitle?: string;
  align?: 'start' | 'end';
  minWidth?: number;
  maxWidthClass?: string;
  maxHeightCap?: number;
  /** Optional mobile sheet footer */
  mobileFooter?: React.ReactNode | null;
  /** Optional class for desktop floating surface */
  className?: string;
  /** Disable auto mobile BottomSheet fallback (rare compact popovers) */
  forcePopover?: boolean;
  /** Desktop positioning mode (default 'auto' flips vertically; 'right-bottom' anchors beside a rail/sidebar) */
  placement?: 'auto' | 'right-bottom';
  /** Surface fill token on desktop popover */
  surface?: 'elevated' | 'surface';
  /** Whether the popover panel itself scrolls vertically */
  scrollable?: boolean;
  /** Override ARIA role on desktop portal container (use 'none' when child owns role='menu') */
  role?: 'dialog' | 'none';
  children: React.ReactNode;
}

/**
 * Adaptive overlay container for form pickers (Select, DatePicker, TimePicker, ColorSwatchPicker):
 * - Desktop/Tablet (>= 768px): Viewport-clamped, auto-flipping portal popover.
 * - Mobile (< 768px): Swipe-to-dismiss BottomSheet with generous thumb targets.
 */
export const PopoverSurface: React.FC<PopoverSurfaceProps> = ({
  open,
  onClose,
  anchorRef,
  title,
  subtitle,
  align = 'start',
  minWidth,
  maxWidthClass = 'max-w-[360px]',
  maxHeightCap = 340,
  mobileFooter = null,
  className = '',
  forcePopover = false,
  placement = 'auto',
  surface = 'elevated',
  scrollable = false,
  role = 'dialog',
  children,
}) => {
  const isMobile = useMediaQuery('(max-width: 767px)');
  const useSheet = isMobile && !forcePopover;
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<PopoverPositionResult | null>(null);

  const handleCloseAndRestore = useCallback(() => {
    onClose();
    anchorRef.current?.focus();
  }, [onClose, anchorRef]);

  useEscapeKey(open && !useSheet, handleCloseAndRestore);
  useOnClickOutside([panelRef, anchorRef], onClose, open && !useSheet);

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor || typeof window === 'undefined') return;
    const rect = anchor.getBoundingClientRect();
    const panel = panelRef.current;
    const measuredWidth = panel?.offsetWidth ?? Math.max(rect.width, minWidth ?? 220);
    const measuredHeight = panel?.offsetHeight ?? Math.min(280, maxHeightCap);
    if (placement === 'right-bottom') {
      const gap = 10;
      const clampedW = Math.max(measuredWidth, minWidth ?? 0);
      const maxH = Math.min(maxHeightCap, window.innerHeight - 28);
      const left = Math.max(12, Math.min(window.innerWidth - clampedW - 12, rect.right + gap));
      const bottomEdge = Math.max(12, window.innerHeight - rect.bottom);
      const top = Math.max(12, window.innerHeight - bottomEdge - Math.min(measuredHeight, maxH));
      setPosition({ top, left, maxHeight: maxH, minWidth: minWidth ?? 0, placement: 'top' });
      return;
    }
    const next = computePopoverPosition(
      rect,
      { width: Math.max(measuredWidth, minWidth ?? 0), height: measuredHeight },
      { width: window.innerWidth, height: window.innerHeight },
      { align, maxHeightCap },
    );
    setPosition(next);
  }, [align, anchorRef, maxHeightCap, minWidth, placement]);

  useLayoutEffect(() => {
    if (!open || useSheet) {
      setPosition(null);
      return;
    }
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    return () => window.cancelAnimationFrame(raf);
  }, [open, useSheet, updatePosition]);

  useEffect(() => {
    if (!open || useSheet) return;
    const handleRelayout = () => updatePosition();
    window.addEventListener('resize', handleRelayout);
    window.addEventListener('scroll', handleRelayout, true);
    return () => {
      window.removeEventListener('resize', handleRelayout);
      window.removeEventListener('scroll', handleRelayout, true);
    };
  }, [open, useSheet, updatePosition]);

  if (useSheet) {
    return (
      <BottomSheet
        open={open}
        onClose={onClose}
        title={title}
        subtitle={subtitle}
        footer={mobileFooter}
        bodyClassName="py-2"
      >
        {children}
      </BottomSheet>
    );
  }

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={panelRef}
      role={role === 'none' ? undefined : role}
      aria-label={role === 'none' ? undefined : title}
      style={{
        position: 'fixed',
        top: position ? `${position.top}px` : '-9999px',
        left: position ? `${position.left}px` : '-9999px',
        minWidth: position
          ? `${Math.max(position.minWidth, minWidth ?? 0)}px`
          : minWidth
            ? `${minWidth}px`
            : undefined,
        maxHeight: position ? `${position.maxHeight}px` : `${maxHeightCap}px`,
        visibility: position ? 'visible' : 'hidden',
      }}
      className={`z-[var(--ds-z-popover)] flex flex-col rounded-[var(--ds-radius-overlay)] border border-hairline-strong ${
        scrollable ? 'overflow-y-auto ds-scrollbar' : 'overflow-hidden'
      } ${surface === 'surface' ? 'bg-surface shadow-2xl' : 'bg-elevated shadow-xl'} animate-scale-in ${maxWidthClass} ${className}`}
    >
      {children}
    </div>,
    document.body,
  );
};
