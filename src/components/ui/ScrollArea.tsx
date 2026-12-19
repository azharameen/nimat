import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface ScrollAreaProps extends React.HTMLAttributes<HTMLDivElement> {
  orientation?: 'vertical' | 'horizontal';
  /** Hide scrollbar chrome (useful for horizontal touch strips) */
  hideScrollbar?: boolean;
  /** Size of the edge-fade mask in pixels */
  fadeSize?: number;
  children: React.ReactNode;
}

/**
 * Reusable scroll container with theme-agnostic CSS alpha edge-fade masks.
 * Dynamically reveals subtle fade cues only on edges with active hidden overflow,
 * harmonizing cleanly across Warm Parchment, Sepia, Night Sanctuary, and OLED.
 */
export const ScrollArea = React.forwardRef<HTMLDivElement, ScrollAreaProps>(
  (
    {
      orientation = 'vertical',
      hideScrollbar = false,
      fadeSize = 24,
      className = '',
      style,
      children,
      ...rest
    },
    forwardedRef,
  ) => {
    const innerRef = useRef<HTMLDivElement | null>(null);
    const [fadeStart, setFadeStart] = useState(false);
    const [fadeEnd, setFadeEnd] = useState(false);

    const setCombinedRef = useCallback(
      (node: HTMLDivElement | null) => {
        innerRef.current = node;
        if (typeof forwardedRef === 'function') {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef],
    );

    const updateFades = useCallback(() => {
      const el = innerRef.current;
      if (!el) return;

      if (orientation === 'vertical') {
        const start = el.scrollTop > 4;
        const end = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
        setFadeStart(start);
        setFadeEnd(end);
      } else {
        const start = el.scrollLeft > 4;
        const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
        setFadeStart(start);
        setFadeEnd(end);
      }
    }, [orientation]);

    useEffect(() => {
      const el = innerRef.current;
      if (!el) return;

      updateFades();
      el.addEventListener('scroll', updateFades, { passive: true });

      let resizeObserver: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(updateFades);
        resizeObserver.observe(el);
      }

      let mutationObserver: MutationObserver | null = null;
      if (typeof MutationObserver !== 'undefined') {
        mutationObserver = new MutationObserver(updateFades);
        mutationObserver.observe(el, { childList: true, subtree: true });
      }

      return () => {
        el.removeEventListener('scroll', updateFades);
        resizeObserver?.disconnect();
        mutationObserver?.disconnect();
      };
    }, [updateFades]);

    const maskGradient = (() => {
      if (!fadeStart && !fadeEnd) return undefined;
      const axis = orientation === 'vertical' ? 'to bottom' : 'to right';
      const startStop = fadeStart ? `transparent 0px, black ${fadeSize}px` : 'black 0px';
      const endStop = fadeEnd
        ? `black calc(100% - ${fadeSize}px), transparent 100%`
        : 'black 100%';
      return `linear-gradient(${axis}, ${startStop}, ${endStop})`;
    })();

    const scrollClasses =
      orientation === 'vertical'
        ? 'overflow-y-auto overscroll-contain'
        : 'overflow-x-auto overscroll-x-contain';

    return (
      <div
        ref={setCombinedRef}
        className={`${scrollClasses} ${hideScrollbar ? 'no-scrollbar' : 'ds-scrollbar'} ${className}`}
        style={{
          ...style,
          maskImage: maskGradient,
          WebkitMaskImage: maskGradient,
        }}
        {...rest}
      >
        {children}
      </div>
    );
  },
);

ScrollArea.displayName = 'ScrollArea';
