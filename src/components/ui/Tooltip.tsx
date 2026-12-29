import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m } from 'motion/react';
import { KeyboardShortcut } from './KeyboardShortcut';
import { GENTLE_EASE } from './motionTokens';

export interface TooltipProps {
  content: React.ReactNode;
  shortcut?: string;
  side?: 'top' | 'bottom' | 'right' | 'left';
  delayMs?: number;
  disabled?: boolean;
  /** Optional layout classes for the trigger wrapper (defaults to 'inline-flex') */
  className?: string;
  children: React.ReactElement;
}

interface Coords {
  top: number;
  left: number;
}

const VIEWPORT_MARGIN = 12;

/**
 * Accessible portal-rendered tooltip that never clips inside overflow containers
 * or past viewport edges (even for right-aligned top-bar buttons).
 */
export const Tooltip: React.FC<TooltipProps> = ({
  content,
  shortcut,
  side = 'top',
  delayMs = 220,
  disabled = false,
  className = '',
  children,
}) => {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<Coords>({ top: 0, left: 0 });
  const [resolvedSide, setResolvedSide] = useState<'top' | 'bottom' | 'right' | 'left'>(side);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const bubble = bubbleRef.current;
    const bubbleW = bubble?.offsetWidth ?? 0;
    const bubbleH = bubble?.offsetHeight ?? 0;
    const gap = 8;

    let nextSide = side;
    if (nextSide === 'top' && rect.top - gap - bubbleH < VIEWPORT_MARGIN) {
      nextSide = 'bottom';
    } else if (
      nextSide === 'bottom' &&
      rect.bottom + gap + bubbleH > window.innerHeight - VIEWPORT_MARGIN
    ) {
      nextSide = 'top';
    } else if (
      nextSide === 'right' &&
      rect.right + gap + bubbleW > window.innerWidth - VIEWPORT_MARGIN
    ) {
      nextSide = 'left';
    } else if (nextSide === 'left' && rect.left - gap - bubbleW < VIEWPORT_MARGIN) {
      nextSide = 'right';
    }

    let top = 0;
    let left = 0;

    if (nextSide === 'top') {
      top = rect.top - gap - bubbleH;
      left = rect.left + rect.width / 2 - bubbleW / 2;
    } else if (nextSide === 'bottom') {
      top = rect.bottom + gap;
      left = rect.left + rect.width / 2 - bubbleW / 2;
    } else if (nextSide === 'right') {
      top = rect.top + rect.height / 2 - bubbleH / 2;
      left = rect.right + gap;
    } else {
      top = rect.top + rect.height / 2 - bubbleH / 2;
      left = rect.left - gap - bubbleW;
    }

    // Clamp cleanly inside viewport safe margins using actual rendered size
    const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - VIEWPORT_MARGIN - bubbleW);
    const maxTop = Math.max(VIEWPORT_MARGIN, window.innerHeight - VIEWPORT_MARGIN - bubbleH);
    left = Math.max(VIEWPORT_MARGIN, Math.min(maxLeft, left));
    top = Math.max(VIEWPORT_MARGIN, Math.min(maxTop, top));

    setResolvedSide(nextSide);
    setCoords({ top, left });
  }, [side]);

  const handleOpen = useCallback(() => {
    if (disabled) return;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      updatePosition();
      setOpen(true);
    }, delayMs);
  }, [clearTimer, delayMs, disabled, updatePosition]);

  const handleClose = useCallback(() => {
    clearTimer();
    setOpen(false);
  }, [clearTimer]);

  // Re-measure once the portal mounts so edge clamping accounts for exact tooltip dimensions
  useLayoutEffect(() => {
    if (!open || disabled) return;
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    return () => window.cancelAnimationFrame(raf);
  }, [open, disabled, content, shortcut, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('scroll', handleClose, { passive: true, capture: true });
    window.addEventListener('resize', handleClose, { passive: true });
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('scroll', handleClose, { capture: true });
      window.removeEventListener('resize', handleClose);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, handleClose]);

  useEffect(() => {
    if (disabled) {
      handleClose();
    }
  }, [disabled, handleClose]);

  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  const initialOffset =
    resolvedSide === 'top'
      ? { y: 4, x: 0 }
      : resolvedSide === 'bottom'
        ? { y: -4, x: 0 }
        : resolvedSide === 'right'
          ? { x: -4, y: 0 }
          : { x: 4, y: 0 };

  return (
    <>
      <span
        ref={triggerRef}
        onMouseEnter={handleOpen}
        onMouseLeave={handleClose}
        onFocus={handleOpen}
        onBlur={handleClose}
        onPointerDown={handleClose}
        aria-describedby={open ? tooltipId : undefined}
        className={`max-w-full ${className || 'inline-flex'}`}
      >
        {children}
      </span>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && !disabled && (
              <div
                ref={bubbleRef}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  zIndex: 'var(--ds-z-tooltip)',
                  pointerEvents: 'none',
                }}
              >
                <m.div
                  id={tooltipId}
                  role="tooltip"
                  initial={{ opacity: 0, ...initialOffset, scale: 0.96 }}
                  animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.13, ease: GENTLE_EASE }}
                  className="max-w-[min(280px,calc(100vw-24px))] px-2.5 py-1.5 rounded-[var(--ds-radius-inset)] bg-ink text-canvas shadow-lg type-micro font-medium leading-snug flex items-center gap-2"
                >
                  <span className="break-words">{content}</span>
                  {shortcut && (
                    <KeyboardShortcut
                      shortcut={shortcut}
                      size="xs"
                      tone="inverse"
                      deviceOnly
                    />
                  )}
                </m.div>
              </div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
};
