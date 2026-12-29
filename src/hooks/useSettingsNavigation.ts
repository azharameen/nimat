import { useCallback, useEffect, useState } from 'react';
import { Bell, Heartbeat, PaintBrush, UserCircle } from '@phosphor-icons/react';

export type SettingsSection = 'overview' | 'profile' | 'appearance' | 'reminders' | 'health';

export interface SettingsNavItem {
  id: Exclude<SettingsSection, 'overview'>;
  title: string;
  description: string;
  icon: typeof UserCircle;
}

export const SETTINGS_NAV_ITEMS: ReadonlyArray<SettingsNavItem> = [
  {
    id: 'profile',
    title: 'Profile & Worship',
    description: 'Name, wake-sleep rhythm, location, Fiqh school, and goals',
    icon: UserCircle,
  },
  {
    id: 'appearance',
    title: 'Appearance & Comfort',
    description: 'Reading themes, Auto-Night at Maghrib, and Elder readability',
    icon: PaintBrush,
  },
  {
    id: 'reminders',
    title: 'Reminders & Alerts',
    description: 'Prayer audio, Masjid quiet, Hifz, fasting & event alerts',
    icon: Bell,
  },
  {
    id: 'health',
    title: 'Health & Wellness',
    description: 'Steps, hydration, sleep, sitting timer & Sunnah Duas',
    icon: Heartbeat,
  },
];

/**
 * Adapter Pattern: maps URL section query parameters or legacy deep-link aliases
 * into a valid, strongly-typed SettingsSection. Defaults cleanly to 'overview'.
 */
export function resolveSettingsSection(rawSection?: string | null): SettingsSection {
  if (!rawSection) return 'overview';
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

    case 'reminders':
    case 'alerts':
    case 'notification':
    case 'notifications':
    case 'adhan':
      return 'reminders';

    case 'health':
    case 'wellness':
    case 'hydration':
    case 'steps':
    case 'sleep':
      return 'health';

    case 'overview':
    case 'account':
    case 'membership':
    case 'devices':
    case 'linked-devices':
    case 'system':
    case 'privacy':
    case 'security':
    case 'diagnostics':
    case 'admin':
    default:
      return 'overview';
  }
}

/**
 * Manages Account & Settings overview and drill-down sub-page navigation
 * synchronized with browser URL query state (?tab=settings&section=...).
 */
export function useSettingsNavigation(initialSection?: SettingsSection) {
  const [activeSection, setActiveSectionState] = useState<SettingsSection>(() => {
    if (typeof window === 'undefined') return initialSection ?? 'overview';
    try {
      const params = new URLSearchParams(window.location.search);
      const section = params.get('section');
      return resolveSettingsSection(section ?? initialSection);
    } catch {
      return initialSection ?? 'overview';
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const section = params.get('section');
        setActiveSectionState(resolveSettingsSection(section));
      } catch {
        // Ignore malformed URLs in constrained environments
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const setSection = useCallback((nextSection: SettingsSection) => {
    setActiveSectionState((prev) => {
      if (prev !== nextSection && typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      return nextSection;
    });

    if (typeof window === 'undefined') return;

    try {
      const url = new URL(window.location.href);
      if (nextSection === 'overview') {
        url.searchParams.delete('section');
      } else {
        url.searchParams.set('section', nextSection);
      }

      const nextHref = url.toString();
      if (nextHref !== window.location.href) {
        const historyMethod =
          nextSection === 'overview' ? window.history?.replaceState : window.history?.pushState;
        historyMethod?.call(
          window.history,
          { ...window.history.state, tab: 'settings', section: nextSection },
          document.title,
          nextHref,
        );
      }
    } catch {
      // In constrained iframe environments, URL mutation might fail silently
    }
  }, []);

  return {
    activeSection,
    setSection,
    navItems: SETTINGS_NAV_ITEMS,
  };
}
