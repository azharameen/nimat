import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMediaQuery } from '../../../hooks/useReusableLogic';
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
  children,
}) => {
  const isMobile = useMediaQuery('(max-width: 767px)');
  const useSheet = isMobile && !forcePopover;
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<PopoverPositionResult | null>(null);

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

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      onClose();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        anchorRef.current?.focus();
      }
    };

    const handleRelayout = () => updatePosition();

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleRelayout);
    window.addEventListener('scroll', handleRelayout, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleRelayout);
      window.removeEventListener('scroll', handleRelayout, true);
    };
  }, [open, useSheet, onClose, anchorRef, updatePosition]);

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
      role="dialog"
      aria-label={title}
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
      className={`z-[var(--ds-z-popover)] flex flex-col overflow-hidden rounded-[var(--ds-radius-overlay)] border border-hairline-strong bg-elevated shadow-xl animate-scale-in ${maxWidthClass} ${className}`}
    >
      {children}
    </div>,
    document.body,
  );
};
