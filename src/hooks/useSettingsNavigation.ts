import { useCallback, useEffect, useState } from 'react';
import {
  GearSix,
  PaintBrush,
  UserCircle,
} from '@phosphor-icons/react';
import type { SegmentedOption } from '../components/ui';

export type SettingsTab = 'profile' | 'appearance' | 'account';

export interface SettingsTabItem {
  id: SettingsTab;
  label: string;
  shortLabel: string;
  description: string;
  icon: typeof UserCircle;
}

export const SETTINGS_TABS: ReadonlyArray<SettingsTabItem> = [
  {
    id: 'profile',
    label: 'Profile & Worship',
    shortLabel: 'Profile',
    description: 'Personal info, wake-sleep rhythm, prayer calculation, and reading goals',
    icon: UserCircle,
  },
  {
    id: 'appearance',
    label: 'Appearance & Comfort',
    shortLabel: 'Appearance',
    description: 'Atmosphere themes, Auto-Night at Maghrib, and Elder readability',
    icon: PaintBrush,
  },
  {
    id: 'account',
    label: 'Account & System',
    shortLabel: 'Account',
    description: 'Cloud sync, membership, devices, alerts, and diagnostics',
    icon: GearSix,
  },
];

/**
 * Adapter Pattern: maps URL section query parameters or legacy deep-link hashes
 * into a valid, strongly-typed SettingsTab.
 */
export function resolveSettingsSection(rawSection?: string | null): SettingsTab {
  if (!rawSection) return 'profile';
  const normalized = rawSection.trim().toLowerCase();

  switch (normalized) {
    case 'profile':
    case 'personalization':
    case 'worship':
    case 'routine':
    case 'goals':
    case 'rhythm':
    case 'location':
    case 'fiqh':
      return 'profile';

    case 'appearance':
    case 'theme':
    case 'themes':
    case 'comfort':
    case 'display':
    case 'atmosphere':
    case 'night':
      return 'appearance';

    case 'account':
    case 'membership':
    case 'reminders':
    case 'alerts':
    case 'devices':
    case 'linked-devices':
    case 'system':
    case 'privacy':
    case 'security':
    case 'diagnostics':
    case 'admin':
      return 'account';

    default:
      return 'profile';
  }
}

/**
 * Custom hook providing responsive settings section routing, browser history
 * synchronization, and seamless switching across desktop, tablet, and mobile.
 */
export function useSettingsNavigation(defaultTab?: SettingsTab) {
  const [activeTab, setActiveTabState] = useState<SettingsTab>(() => {
    if (typeof window === 'undefined') return defaultTab ?? 'profile';
    try {
      const params = new URLSearchParams(window.location.search);
      const section = params.get('section');
      return resolveSettingsSection(section ?? defaultTab);
    } catch {
      return defaultTab ?? 'profile';
    }
  });

  // Listen to browser forward/back popstate
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const section = params.get('section');
        setActiveTabState(resolveSettingsSection(section));
      } catch {
        // Fallback gracefully on parsing errors
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const setTab = useCallback((nextTab: SettingsTab) => {
    setActiveTabState(nextTab);
    if (typeof window === 'undefined' || !window.history?.replaceState) return;

    try {
      const url = new URL(window.location.href);
      if (nextTab === 'profile') {
        url.searchParams.delete('section');
      } else {
        url.searchParams.set('section', nextTab);
      }
      window.history.replaceState(
        { ...window.history.state, section: nextTab },
        document.title,
        url.toString(),
      );
    } catch {
      // In constrained iframe environments, URL mutation might fail silently
    }
  }, []);

  const segmentedOptions: ReadonlyArray<SegmentedOption<SettingsTab>> = SETTINGS_TABS.map((tab) => ({
    id: tab.id,
    label: tab.shortLabel,
    icon: tab.icon,
  }));

  return {
    activeTab,
    setTab,
    tabs: SETTINGS_TABS,
    segmentedOptions,
  };
}
