import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocalStorageState } from '../hooks/useReusableLogic';
import { useNavigation } from './AppContext';

interface ChromeContextValue {
  /** True when mobile top bar & bottom nav are hidden (scroll-down in reader or Focus Mode) */
  chromeHidden: boolean;
  /** Explicit distraction-free reading toggle (hides chrome & desktop index rail) */
  focusMode: boolean;
  /** Desktop sidebar collapsed state (256px expanded <-> 78px compact icon rail), persisted locally */
  sidebarCollapsed: boolean;
  /** True when a bottom floating reader toolbar (e.g., Mushaf navigation pills) is mounted */
  hasFloatingReaderBar: boolean;
  /** True when a fixed bottom audio/narration dock is mounted */
  hasBottomDock: boolean;
  setChromeHidden: (hidden: boolean) => void;
  setFocusMode: (enabled: boolean) => void;
  toggleFocusMode: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;
  setHasFloatingReaderBar: (visible: boolean) => void;
  setHasBottomDock: (visible: boolean) => void;
}

const ChromeContext = createContext<ChromeContextValue | null>(null);

export const ChromeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { activeTab } = useNavigation();
  const [chromeHidden, setChromeHidden] = useState(false);
  const [focusMode, setFocusModeState] = useState(false);
  const [hasFloatingReaderBar, setHasFloatingReaderBar] = useState(false);
  const [hasBottomDock, setHasBottomDock] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useLocalStorageState<boolean>(
    'noor_sidebar_collapsed',
    false,
  );

  // Restore chrome cleanly on every section change
  useEffect(() => {
    setChromeHidden(false);
    setHasFloatingReaderBar(false);
    setHasBottomDock(false);
    if (activeTab !== 'quran') {
      setFocusModeState(false);
    }
  }, [activeTab]);

  const setFocusMode = useCallback((enabled: boolean) => {
    setFocusModeState(enabled);
    setChromeHidden(enabled);
  }, []);

  const toggleFocusMode = useCallback(() => {
    setFocusModeState((prev) => {
      const next = !prev;
      setChromeHidden(next);
      return next;
    });
  }, []);

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, [setSidebarCollapsed]);

  const value = useMemo<ChromeContextValue>(
    () => ({
      chromeHidden,
      focusMode,
      sidebarCollapsed,
      hasFloatingReaderBar,
      hasBottomDock,
      setChromeHidden,
      setFocusMode,
      toggleFocusMode,
      setSidebarCollapsed,
      toggleSidebarCollapsed,
      setHasFloatingReaderBar,
      setHasBottomDock,
    }),
    [
      chromeHidden,
      focusMode,
      sidebarCollapsed,
      hasFloatingReaderBar,
      hasBottomDock,
      setFocusMode,
      toggleFocusMode,
      setSidebarCollapsed,
      toggleSidebarCollapsed,
    ],
  );

  return <ChromeContext.Provider value={value}>{children}</ChromeContext.Provider>;
};

export function useChrome(): ChromeContextValue {
  const ctx = useContext(ChromeContext);
  if (!ctx) {
    throw new Error('useChrome must be used inside ChromeProvider');
  }
  return ctx;
}

const noop = () => {};

const DEFAULT_CHROME_STATE: Pick<
  ChromeContextValue,
  | 'chromeHidden'
  | 'focusMode'
  | 'sidebarCollapsed'
  | 'hasFloatingReaderBar'
  | 'hasBottomDock'
  | 'setHasFloatingReaderBar'
  | 'setHasBottomDock'
> = {
  chromeHidden: false,
  focusMode: false,
  sidebarCollapsed: false,
  hasFloatingReaderBar: false,
  hasBottomDock: false,
  setHasFloatingReaderBar: noop,
  setHasBottomDock: noop,
};

export function useOptionalChrome() {
  return useContext(ChromeContext) ?? DEFAULT_CHROME_STATE;
}
