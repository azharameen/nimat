import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown } from '@phosphor-icons/react';
import { AnimatePresence, m } from 'motion/react';
import { GENTLE_EASE } from '../motionTokens';
import { Tooltip } from '../Tooltip';

/* ============================================================================
   ChatContainer — Smart Sticky-Bottom Conversation Scroll Viewport
   Tracks scroll proximity to bottom, pauses auto-scroll when user reads up,
   and exposes a floating Scroll-to-Bottom anchor above the composer.
   ============================================================================ */
export interface ChatContainerProps {
  /** Change trigger (e.g. messages length + last content length) for sticky auto-scroll */
  autoScrollKey?: string | number;
  /** Force smooth scroll to bottom (e.g. immediately after user sends a message) */
  forceScrollKey?: string | number;
  ariaLabel?: string;
  showScrollButton?: boolean;
  scrollThresholdPx?: number;
  className?: string;
  innerClassName?: string;
  children: React.ReactNode;
}

export const ChatContainer: React.FC<ChatContainerProps> = ({
  autoScrollKey,
  forceScrollKey,
  ariaLabel = 'Conversation',
  showScrollButton = true,
  scrollThresholdPx = 120,
  className = '',
  innerClassName = 'max-w-3xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6',
  children,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pinnedRef = useRef(true);
  const [awayFromBottom, setAwayFromBottom] = useState(false);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNearBottom = distance <= scrollThresholdPx;
    pinnedRef.current = isNearBottom;
    setAwayFromBottom(!isNearBottom);
  }, [scrollThresholdPx]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollRef.current;
    if (!el) return;
    pinnedRef.current = true;
    setAwayFromBottom(false);
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  useEffect(() => {
    if (forceScrollKey === undefined) return;
    const raf = window.requestAnimationFrame(() => scrollToBottom('smooth'));
    return () => window.cancelAnimationFrame(raf);
  }, [forceScrollKey, scrollToBottom]);

  useEffect(() => {
    if (autoScrollKey === undefined || !pinnedRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [autoScrollKey]);

  return (
    <div className={`relative flex-1 min-h-0 min-w-0 ${className}`}>
      <div
        ref={scrollRef}
        role="log"
        aria-live="polite"
        aria-label={ariaLabel}
        onScroll={handleScroll}
        className="h-full overflow-y-auto overscroll-contain ds-scrollbar"
      >
        <div className={innerClassName}>{children}</div>
      </div>

      {showScrollButton && (
        <ChatScrollToBottom visible={awayFromBottom} onClick={() => scrollToBottom('smooth')} />
      )}
    </div>
  );
};

/* ============================================================================
   ChatScrollToBottom — Floating Return-to-Latest Button
   ============================================================================ */
export interface ChatScrollToBottomProps {
  visible: boolean;
  onClick: () => void;
  label?: string;
  className?: string;
}

export const ChatScrollToBottom: React.FC<ChatScrollToBottomProps> = ({
  visible,
  onClick,
  label = 'Scroll to latest message',
  className = '',
}) => (
  <AnimatePresence>
    {visible && (
      <m.div
        initial={{ opacity: 0, y: 10, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.92 }}
        transition={{ duration: 0.16, ease: GENTLE_EASE }}
        className={`pointer-events-none absolute inset-x-0 bottom-3 flex justify-center z-[var(--ds-z-bar)] ${className}`}
      >
        <Tooltip content={label} side="top">
          <button
            type="button"
            onClick={onClick}
            aria-label={label}
            className="pointer-events-auto min-w-[var(--ds-control-h)] min-h-[var(--ds-control-h)] sm:min-w-9 sm:min-h-9 rounded-full bg-surface/95 backdrop-blur-md border border-hairline-strong shadow-md text-ink hover:text-accent hover:border-accent/40 flex items-center justify-center transition-colors active:scale-[0.94]"
          >
            <ArrowDown className="w-4 h-4" weight="bold" aria-hidden="true" />
          </button>
        </Tooltip>
      </m.div>
    )}
  </AnimatePresence>
);
