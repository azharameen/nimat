import React, { useEffect, useRef } from 'react';
import { X } from '@phosphor-icons/react';
import { AnimatePresence, m, useDragControls, type PanInfo } from 'motion/react';
import { useEscapeKey, useFocusTrap } from '../../hooks/useDialogA11y';
import { useMediaQuery } from '../../hooks/useReusableLogic';
import { GENTLE_EASE, SHEET_SPRING } from './motionTokens';
import { ScrollArea } from './ScrollArea';

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** Optional custom header slot (replaces standard title/subtitle block while keeping mobile drag handle) */
  headerContent?: React.ReactNode;
  /** On md+ viewports: centered modal dialog, right-aligned side drawer, or top-aligned command dialog */
  desktopVariant?: 'dialog' | 'drawer' | 'command';
  maxHeightClass?: string;
  maxWidthClass?: string;
  /** Pinned footer bar; defaults to a clean Close action if omitted unless explicitly set to null */
  footer?: React.ReactNode | null;
  /** Optional override for ScrollArea body padding/classes */
  bodyClassName?: string;
  /** Optional ref forwarded to the scrollable body container */
  bodyRef?: React.RefObject<HTMLDivElement | null>;
  children: React.ReactNode;
}

/**
 * Unified adaptive overlay shell enforcing Header · Scrollable Body · Pinned Footer:
 * - Mobile (<md): Spring slide-up bottom sheet (24px top radius) with swipe-to-dismiss drag header.
 * - Tablet/Desktop (md+): Centered modal dialog, top-aligned command dialog, or full-height side drawer (16px radius).
 */
export const BottomSheet: React.FC<BottomSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  headerContent,
  desktopVariant = 'dialog',
  maxHeightClass = 'max-h-[85dvh]',
  maxWidthClass = 'md:max-w-md',
  footer,
  bodyClassName = '',
  bodyRef,
  children,
}) => {
  const panelRef = useRef<HTMLDivElement | null>(null);
  useEscapeKey(open, onClose);
  useFocusTrap(panelRef, open);
  const dragControls = useDragControls();
  const isMobile = useMediaQuery('(max-width: 767px)');

  // Lock background page scroll while overlay is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const isDrawer = desktopVariant === 'drawer';
  const isCommand = desktopVariant === 'command';

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 90 || info.velocity.y > 450) {
      onClose();
    }
  };

  const initialMotion = isMobile
    ? { y: '100%', opacity: 0.85 }
    : isDrawer
      ? { x: 40, opacity: 0 }
      : { y: 14, scale: 0.985, opacity: 0 };

  const animateMotion = isMobile
    ? { y: 0, opacity: 1 }
    : isDrawer
      ? { x: 0, opacity: 1 }
      : { y: 0, scale: 1, opacity: 1 };

  const exitMotion = isMobile
    ? { y: '100%', opacity: 0.75 }
    : isDrawer
      ? { x: 32, opacity: 0 }
      : { y: 10, scale: 0.985, opacity: 0 };

  const resolvedFooter =
    footer === null ? null : footer !== undefined ? (
      footer
    ) : (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-[var(--ds-radius-control)] bg-surface border border-hairline-strong text-xs font-semibold text-ink hover:bg-subtle transition-colors active:scale-[0.98]"
        >
          Done
        </button>
      </div>
    );

  const backdropPositionClass = isDrawer
    ? 'items-end md:items-stretch justify-center md:justify-end'
    : isCommand
      ? 'items-end md:items-start justify-center md:pt-[11vh] md:px-[var(--ds-space-4)]'
      : 'items-end md:items-center justify-center md:p-[var(--ds-space-4)]';

  const surfaceGeometryClass = isDrawer
    ? `rounded-t-[var(--ds-radius-sheet)] md:rounded-none md:rounded-l-[var(--ds-radius-overlay)] ${maxWidthClass} ${maxHeightClass} md:max-h-none md:h-full md:border-r-0 md:border-y-0`
    : `rounded-t-[var(--ds-radius-sheet)] md:rounded-[var(--ds-radius-overlay)] ${maxWidthClass} ${maxHeightClass}`;

  return (
    <AnimatePresence>
      {open && (
        <m.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: GENTLE_EASE }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className={`fixed inset-0 z-[var(--ds-z-sheet)] flex bg-[var(--ds-scrim)] backdrop-blur-sm ${backdropPositionClass}`}
        >
          <m.div
            ref={panelRef}
            tabIndex={-1}
            initial={initialMotion}
            animate={animateMotion}
            exit={exitMotion}
            transition={SHEET_SPRING}
            drag={isMobile ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.08, bottom: 0.55 }}
            onDragEnd={isMobile ? handleDragEnd : undefined}
            className={`w-full bg-surface shadow-2xl flex flex-col overflow-hidden ${surfaceGeometryClass}`}
          >
            {/* Pinned Overlay Header + Mobile Swipe Handle */}
            <div
              onPointerDown={isMobile ? (e) => dragControls.start(e) : undefined}
              className="touch-none select-none shrink-0 border-b border-hairline"
            >
              <div
                className="md:hidden pt-2.5 pb-1 flex justify-center cursor-grab active:cursor-grabbing"
                aria-hidden="true"
              >
                <div className="w-10 h-1.5 rounded-full bg-ink-muted/30" />
              </div>

              {headerContent ? (
                <div className="px-[var(--ds-overlay-px)] py-[var(--ds-overlay-header-py)] md:py-3.5">
                  {headerContent}
                </div>
              ) : (
                <div className="px-[var(--ds-overlay-px)] pt-1.5 pb-[var(--ds-overlay-header-py)] md:py-3.5 flex items-center justify-between gap-[var(--ds-space-3)]">
                  <div className="min-w-0">
                    <h2 className="type-heading font-semibold text-ink truncate">{title}</h2>
                    {subtitle && (
                      <p className="mt-0.5 text-xs text-ink-muted truncate">{subtitle}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={onClose}
                    aria-label={`Close ${title}`}
                    className="min-w-[44px] min-h-[44px] -mr-1.5 flex items-center justify-center rounded-[var(--ds-radius-control)] text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0 active:scale-[0.96]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>

            {/* Scrollable Overlay Body with Edge-Fade Mask */}
            <ScrollArea
              ref={bodyRef}
              className={`flex-1 min-h-0 px-[var(--ds-overlay-px)] py-[var(--ds-overlay-py)] ${
                resolvedFooter ? '' : 'pb-safe'
              } ${bodyClassName}`}
              fadeSize={18}
            >
              {children}
            </ScrollArea>

            {/* Pinned Overlay Footer */}
            {resolvedFooter && (
              <div className="px-[var(--ds-overlay-px)] pt-[var(--ds-overlay-footer-py)] pb-[max(var(--ds-overlay-footer-py),env(safe-area-inset-bottom,0px))] border-t border-hairline bg-canvas/95 dark:bg-surface/95 shrink-0">
                {resolvedFooter}
              </div>
            )}
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
};
