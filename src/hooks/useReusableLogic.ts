import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { canDeviceSupportKeyboardShortcuts } from '../utils/keyboardShortcuts';

/**
 * Type-safe persisted state backed by localStorage.
 * Safely degrades to in-memory state when storage is unavailable.
 */
export function useLocalStorageState<T>(
  key: string,
  initialValue: T,
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return initialValue;
      return JSON.parse(raw) as T;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota / private browsing errors
    }
  }, [key, value]);

  return [value, setValue];
}

/**
 * Reactive media-query subscription hook.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia(query).matches : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia(query);
    const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);
    setMatches(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}

/**
 * Tracks window scroll depth crossing a threshold via a single rAF-throttled passive listener.
 */
export function useScrollThreshold(threshold = 12): boolean {
  const [crossed, setCrossed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.scrollY > threshold : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let frameId: number | null = null;

    const check = () => {
      frameId = null;
      const next = window.scrollY > threshold;
      setCrossed((prev) => (prev === next ? prev : next));
    };

    const schedule = () => {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(check);
      }
    };

    check();
    window.addEventListener('scroll', schedule, { passive: true });
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', schedule);
    };
  }, [threshold]);

  return crossed;
}

/**
 * Reusable memoized client-side list filter hook.
 */
export function useFilteredList<T>(
  items: ReadonlyArray<T>,
  query: string,
  matcher: (item: T, normalizedQuery: string, rawQuery: string) => boolean,
): {
  filtered: T[];
  count: number;
  total: number;
  hasQuery: boolean;
} {
  const matcherRef = useRef(matcher);
  useEffect(() => {
    matcherRef.current = matcher;
  }, [matcher]);

  const trimmed = query.trim();
  const normalized = trimmed.toLowerCase();

  const filtered = useMemo(() => {
    if (!normalized) return [...items];
    return items.filter((item) => matcherRef.current(item, normalized, trimmed));
  }, [items, normalized, trimmed]);

  return {
    filtered,
    count: filtered.length,
    total: items.length,
    hasQuery: normalized.length > 0,
  };
}

export interface HotkeyBinding {
  /** Key value (e.g., 'k', '/', '?', '[', '1', 'f', 't') */
  key: string;
  /** Require Cmd (macOS) or Ctrl (Windows/Linux) */
  metaOrCtrl?: boolean;
  /** Allow firing while an input/textarea/select is focused */
  allowInInput?: boolean;
  /** Handler invoked when shortcut matches */
  handler: (event: KeyboardEvent) => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

/**
 * Declarative, input-safe global keyboard shortcut hook.
 */
export function useHotkeys(
  bindings: ReadonlyArray<HotkeyBinding>,
  enabled = true,
): void {
  const bindingsRef = useRef(bindings);
  useEffect(() => {
    bindingsRef.current = bindings;
  }, [bindings]);

  const onKeyDown = useCallback((event: KeyboardEvent) => {
    if (!canDeviceSupportKeyboardShortcuts()) return;
    const editable = isEditableElement(event.target);

    for (const binding of bindingsRef.current) {
      if (binding.metaOrCtrl) {
        if (!(event.metaKey || event.ctrlKey)) continue;
      } else {
        if (event.metaKey || event.ctrlKey || event.altKey) continue;
      }

      if (editable && !binding.allowInInput) continue;

      const pressed = event.key.toLowerCase();
      const targetKey = binding.key.toLowerCase();
      if (pressed === targetKey) {
        event.preventDefault();
        binding.handler(event);
        return;
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, onKeyDown]);
}

/* ============================================================================
   useClipboard — Unmount-Safe Clipboard Copy Hook with Timed State & Errors
   ============================================================================ */
export interface UseClipboardOptions {
  resetMs?: number;
  onCopied?: (text: string) => void;
  onError?: () => void;
}

export function useClipboard(options?: UseClipboardOptions): {
  copied: boolean;
  error: boolean;
  copy: (text: string) => Promise<boolean>;
  reset: () => void;
} {
  const resetMs = options?.resetMs ?? 1800;
  const callbacksRef = useRef({
    onCopied: options?.onCopied,
    onError: options?.onError,
  });
  useEffect(() => {
    callbacksRef.current = {
      onCopied: options?.onCopied,
      onError: options?.onError,
    };
  }, [options?.onCopied, options?.onError]);

  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const reset = useCallback(() => {
    clearTimer();
    setCopied(false);
    setError(false);
  }, [clearTimer]);

  const copy = useCallback(
    async (text: string): Promise<boolean> => {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        setCopied(false);
        setError(true);
        callbacksRef.current.onError?.();
        clearTimer();
        timerRef.current = window.setTimeout(() => setError(false), resetMs);
        return false;
      }

      try {
        await navigator.clipboard.writeText(text);
        setError(false);
        setCopied(true);
        callbacksRef.current.onCopied?.(text);
        clearTimer();
        timerRef.current = window.setTimeout(() => setCopied(false), resetMs);
        return true;
      } catch {
        setCopied(false);
        setError(true);
        callbacksRef.current.onError?.();
        clearTimer();
        timerRef.current = window.setTimeout(() => setError(false), resetMs);
        return false;
      }
    },
    [clearTimer, resetMs],
  );

  return { copied, error, copy, reset };
}

/* ============================================================================
   useOnClickOutside — Dismiss popovers/menus on outside pointer interactions
   ============================================================================ */
export function useOnClickOutside(
  refs: ReadonlyArray<React.RefObject<HTMLElement | null>>,
  handler: () => void,
  active = true,
): void {
  const handlerRef = useRef(handler);
  const refsRef = useRef(refs);
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);
  useEffect(() => {
    refsRef.current = refs;
  }, [refs]);

  useEffect(() => {
    if (!active || typeof document === 'undefined') return;
    const listener = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      for (const ref of refsRef.current) {
        if (ref.current?.contains(target)) return;
      }
      handlerRef.current();
    };
    document.addEventListener('mousedown', listener);
    document.addEventListener('touchstart', listener);
    return () => {
      document.removeEventListener('mousedown', listener);
      document.removeEventListener('touchstart', listener);
    };
  }, [active]);
}

/* ============================================================================
   useDebouncedValue — Delays value propagation cleanly
   ============================================================================ */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

/* ============================================================================
   useControllableState — Unified controlled / uncontrolled state helper
   ============================================================================ */
export function useControllableState<T>({
  value,
  defaultValue,
  onChange,
}: {
  value?: T;
  defaultValue: T;
  onChange?: (next: T) => void;
}): [T, (next: T) => void] {
  const [internal, setInternal] = useState<T>(defaultValue);
  const isControlled = value !== undefined;
  const current = isControlled ? value : internal;

  const setValue = useCallback(
    (next: T) => {
      if (!isControlled) {
        setInternal(next);
      }
      onChange?.(next);
    },
    [isControlled, onChange],
  );

  return [current, setValue];
}

/* ============================================================================
   useTimeout & useInterval — Unmount-safe timer helpers
   ============================================================================ */
export function useTimeout(): {
  schedule: (fn: () => void, delayMs: number) => void;
  clear: () => void;
} {
  const timerRef = useRef<number | null>(null);

  const clear = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const schedule = useCallback(
    (fn: () => void, delayMs: number) => {
      clear();
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        fn();
      }, delayMs);
    },
    [clear],
  );

  useEffect(() => clear, [clear]);

  return { schedule, clear };
}

export function useInterval(callback: () => void, delayMs: number | null): void {
  const callbackRef = useRef(callback);
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (delayMs === null || typeof window === 'undefined') return;
    const id = window.setInterval(() => callbackRef.current(), delayMs);
    return () => window.clearInterval(id);
  }, [delayMs]);
}

/* ============================================================================
   useScrollDirection — Mobile auto-hiding chrome scroll-direction helper
   ============================================================================ */
export function useScrollDirection(options: {
  enabled: boolean;
  onChangeHidden: (hidden: boolean) => void;
  mobileMaxWidth?: number;
  topRevealOffset?: number;
  hideDelta?: number;
  hideMinScrollY?: number;
  revealDelta?: number;
}): void {
  const {
    enabled,
    onChangeHidden,
    mobileMaxWidth = 768,
    topRevealOffset = 72,
    hideDelta = 16,
    hideMinScrollY = 110,
    revealDelta = 14,
  } = options;
  const lastYRef = useRef(0);
  const onChangeRef = useRef(onChangeHidden);
  useEffect(() => {
    onChangeRef.current = onChangeHidden;
  }, [onChangeHidden]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    lastYRef.current = window.scrollY;

    const handleScroll = () => {
      if (window.innerWidth >= mobileMaxWidth) {
        onChangeRef.current(false);
        return;
      }
      const currentY = window.scrollY;
      const delta = currentY - lastYRef.current;
      if (currentY < topRevealOffset) {
        onChangeRef.current(false);
      } else if (delta > hideDelta && currentY > hideMinScrollY) {
        onChangeRef.current(true);
      } else if (delta < -revealDelta) {
        onChangeRef.current(false);
      }
      lastYRef.current = currentY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [enabled, mobileMaxWidth, topRevealOffset, hideDelta, hideMinScrollY, revealDelta]);
}

