import { useEffect, useRef } from 'react';

/* ============================================================================
   Global Overlay Stack — Ensures Escape only dismisses the topmost overlay
   ============================================================================ */
type OverlayEntry = {
  id: number;
  onClose: () => void;
};

let nextOverlayId = 1;
const overlayStack: OverlayEntry[] = [];

function getTopOverlay(): OverlayEntry | undefined {
  return overlayStack[overlayStack.length - 1];
}

export function isTopOverlayOpen(): boolean {
  return overlayStack.length > 0;
}

/**
 * Registers an active modal/sheet layer on a LIFO stack so pressing Escape
 * closes ONLY the topmost layer rather than dismissing parent sheets beneath it.
 */
export function useEscapeKey(active: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!active || typeof window === 'undefined') return;

    const entry: OverlayEntry = {
      id: nextOverlayId++,
      onClose: () => onCloseRef.current(),
    };
    overlayStack.push(entry);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (event.defaultPrevented) return;
      if (getTopOverlay()?.id !== entry.id) return;
      event.preventDefault();
      event.stopPropagation();
      entry.onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      const idx = overlayStack.findIndex((item) => item.id === entry.id);
      if (idx !== -1) {
        overlayStack.splice(idx, 1);
      }
    };
  }, [active]);
}

/**
 * Shared Escape-to-return hook for full-page views (e.g., Settings, AI Scholar).
 * Blurs active inputs first and yields to any open dialog/sheet/overlay.
 */
export function useBackOnEscape(active: boolean, onBack: () => void): void {
  const onBackRef = useRef(onBack);
  useEffect(() => {
    onBackRef.current = onBack;
  }, [onBack]);

  useEffect(() => {
    if (!active || typeof window === 'undefined') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (isTopOverlayOpen()) return;
      const focused = document.activeElement as HTMLElement | null;
      if (
        focused &&
        (focused.tagName === 'TEXTAREA' ||
          focused.tagName === 'INPUT' ||
          focused.tagName === 'SELECT')
      ) {
        focused.blur();
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;
      onBackRef.current();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [active]);
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Traps keyboard Tab / Shift+Tab focus inside an open modal dialog
 * and restores focus to the triggering element when closed.
 */
export function useFocusTrap(
  containerRef: React.RefObject<HTMLElement | null>,
  active: boolean,
): void {
  useEffect(() => {
    if (!active || typeof document === 'undefined') return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const container = containerRef.current;

    const raf = window.requestAnimationFrame(() => {
      if (!container) return;
      if (container.contains(document.activeElement)) return;
      const focusables = container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      const first = focusables[0];
      if (first) {
        first.focus({ preventScroll: true });
      } else {
        container.focus({ preventScroll: true });
      }
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !containerRef.current) return;
      const root = containerRef.current;
      const focusables = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const current = document.activeElement as HTMLElement | null;

      if (event.shiftKey) {
        if (!current || !root.contains(current) || current === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (!current || !root.contains(current) || current === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [active, containerRef]);
}
