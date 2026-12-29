import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle,
  Info,
  Warning,
  WarningCircle,
  X,
  type IconWeight,
} from '@phosphor-icons/react';
import { AnimatePresence, animate, m, useMotionValue } from 'motion/react';
import type { ToastItem, ToastVariant } from '../../types/app';
import { SERENE_SPRING } from './motionTokens';

const VARIANT_META: Record<
  ToastVariant,
  { icon: React.FC<{ className?: string; weight?: IconWeight }>; iconClass: string; barClass: string }
> = {
  success: {
    icon: CheckCircle,
    iconClass: 'text-accent',
    barClass: 'bg-accent',
  },
  info: {
    icon: Info,
    iconClass: 'text-accent',
    barClass: 'bg-accent',
  },
  warning: {
    icon: Warning,
    iconClass: 'text-gold',
    barClass: 'bg-gold',
  },
  error: {
    icon: WarningCircle,
    iconClass: 'text-danger',
    barClass: 'bg-danger',
  },
};

const ToastCard: React.FC<{
  item: ToastItem;
  onDismiss: (id: number) => void;
}> = ({ item, onDismiss }) => {
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(item.durationMs);
  const startedAtRef = useRef<number>(Date.now());
  const timerRef = useRef<number | null>(null);
  const progress = useMotionValue(1);

  useEffect(() => {
    if (paused) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      remainingRef.current = Math.max(400, remainingRef.current - (Date.now() - startedAtRef.current));
      progress.stop();
      return;
    }

    startedAtRef.current = Date.now();
    const controls = animate(progress, 0, {
      duration: remainingRef.current / 1000,
      ease: 'linear',
    });
    timerRef.current = window.setTimeout(() => {
      onDismiss(item.id);
    }, remainingRef.current);

    return () => {
      controls.stop();
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [item.id, onDismiss, paused, progress]);

  const meta = VARIANT_META[item.variant];
  const Icon = meta.icon;

  return (
    <m.div
      layout
      role={item.variant === 'error' ? 'alert' : 'status'}
      aria-live={item.variant === 'error' ? 'assertive' : 'polite'}
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.96 }}
      transition={SERENE_SPRING}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="pointer-events-auto relative w-full sm:w-[340px] rounded-[var(--ds-radius-card)] bg-surface border border-hairline-strong shadow-2xl overflow-hidden"
    >
      <div className="px-3.5 py-3 flex items-start gap-2.5">
        <Icon
          className={`w-[18px] h-[18px] mt-0.5 shrink-0 ${meta.iconClass}`}
          weight="duotone"
          aria-hidden="true"
        />

        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-ink leading-snug">{item.title}</p>
          {item.description && (
            <p className="mt-0.5 type-micro break-words leading-snug">{item.description}</p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {item.action && (
            <button
              type="button"
              onClick={() => {
                item.action?.onClick();
                onDismiss(item.id);
              }}
              className="min-h-[44px] sm:min-h-[34px] px-2.5 rounded-[var(--ds-radius-inset)] text-xs font-semibold text-accent hover:bg-accent/10 transition-colors active:scale-[0.96]"
            >
              {item.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => onDismiss(item.id)}
            aria-label="Dismiss notification"
            className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] rounded-[var(--ds-radius-inset)] flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Subtle compositor-only auto-dismiss hairline that truly pauses/resumes */}
      <m.div
        aria-hidden="true"
        style={{ scaleX: progress, transformOrigin: 'left center' }}
        className={`h-[2px] w-full opacity-55 ${meta.barClass}`}
      />
    </m.div>
  );
};

export const ToastViewport: React.FC<{
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
  bottomClass?: string;
}> = ({ toasts, onDismiss, bottomClass = 'bottom-20 md:bottom-6' }) => {
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      aria-live="polite"
      aria-atomic="false"
      className={`pointer-events-none fixed left-4 right-4 sm:left-auto sm:right-6 z-[var(--ds-z-toast)] flex flex-col items-end gap-2 ${bottomClass}`}
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((item) => (
          <ToastCard key={item.id} item={item} onDismiss={onDismiss} />
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  );
};
