import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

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

export interface WindowScrollState {
  scrollY: number;
  isScrolled: boolean;
  progress: number;
  showBackToTop: boolean;
}

/**
 * Tracks window scroll depth, sticky condensation state, reading progress (0..1),
 * and back-to-top visibility via a single rAF-throttled passive listener.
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

export function useScrollState(options?: {
  scrolledThreshold?: number;
  backToTopThreshold?: number;
}): WindowScrollState {
  const scrolledThreshold = options?.scrolledThreshold ?? 28;
  const backToTopThreshold = options?.backToTopThreshold ?? 520;

  const [state, setState] = useState<WindowScrollState>({
    scrollY: 0,
    isScrolled: false,
    progress: 0,
    showBackToTop: false,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let frameId: number | null = null;

    const measure = () => {
      frameId = null;
      const y = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const progress = docHeight > 24 ? Math.max(0, Math.min(1, y / docHeight)) : 0;

      setState((prev) => {
        const isScrolled = y > scrolledThreshold;
        const showBackToTop = y > backToTopThreshold;
        if (
          prev.isScrolled === isScrolled &&
          prev.showBackToTop === showBackToTop &&
          Math.abs(prev.progress - progress) < 0.005 &&
          Math.abs(prev.scrollY - y) < 8
        ) {
          return prev;
        }
        return { scrollY: y, isScrolled, progress, showBackToTop };
      });
    };

    const schedule = () => {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(measure);
      }
    };

    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [scrolledThreshold, backToTopThreshold]);

  return state;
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
  matcherRef.current = matcher;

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
  bindingsRef.current = bindings;

  const onKeyDown = useCallback((event: KeyboardEvent) => {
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
