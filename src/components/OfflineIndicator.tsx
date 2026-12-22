import React from 'react';
import { WifiSlash } from '@phosphor-icons/react';
import { useChrome } from '../context/ChromeContext';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { chromeHidden } = useChrome();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className={`fixed left-4 md:left-[94px] lg:left-[272px] z-[var(--ds-z-overlay)] flex items-center gap-2 rounded-[var(--ds-radius-control)] bg-ink text-canvas px-3.5 py-2 text-xs font-medium shadow-lg transition-all duration-200 ${
        chromeHidden ? 'bottom-5 md:bottom-5' : 'bottom-20 md:bottom-5'
      }`}
    >
      <WifiSlash className="w-4 h-4 shrink-0" weight="duotone" />
      <span>Offline Mode · Saved Quran, Hadith &amp; local prayer times</span>
    </div>
  );
};
