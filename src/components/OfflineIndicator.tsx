import React from 'react';
import { WifiSlash } from '@phosphor-icons/react';
import { useChrome } from '../context/ChromeContext';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { chromeHidden, sidebarCollapsed } = useChrome();

  if (isOnline) return null;

  const sidebarOffsetClass = sidebarCollapsed
    ? 'md:left-[calc(var(--ds-sidebar-collapsed-w)+var(--ds-gutter-x))]'
    : 'md:left-[calc(var(--ds-sidebar-collapsed-w)+var(--ds-gutter-x))] lg:left-[calc(var(--ds-sidebar-w)+var(--ds-gutter-x))]';

  return (
    <div
      role="status"
      className={`fixed left-[var(--ds-gutter-x)] ${sidebarOffsetClass} z-[var(--ds-z-overlay)] flex items-center gap-2 rounded-[var(--ds-radius-control)] bg-ink text-canvas px-3.5 py-2 text-xs font-medium shadow-lg transition-all duration-200 ${
        chromeHidden
          ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] md:bottom-5'
          : 'bottom-[calc(var(--mobile-nav-h)+env(safe-area-inset-bottom,0px)+12px)] md:bottom-5'
      }`}
    >
      <WifiSlash className="w-4 h-4 shrink-0" weight="duotone" />
      <span>Offline Mode · Saved Quran, Hadith &amp; local prayer times</span>
    </div>
  );
};
