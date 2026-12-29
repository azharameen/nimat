import React from 'react';
import { BellSlash } from '@phosphor-icons/react';
import { useAppActions, useToasts } from '../../context/AppContext';
import { setManualMasjidQuietTimer } from '../../services/masjidQuietService';
import { restoreDeviceSoundAfterMasjid } from '../../services/nativePlatform';
import { Button } from '../ui';

export interface MasjidQuietQuickButtonProps {
  isManualTimerActive: boolean;
  remainingMinutes?: number;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
}

/**
 * Single shared 45-minute Masjid Quiet quick toggle reused across Home, Worship, and Reminders.
 * Updates the shared vault pub/sub so every mounted surface stays synchronized instantly.
 */
export const MasjidQuietQuickButton: React.FC<MasjidQuietQuickButtonProps> = ({
  isManualTimerActive,
  remainingMinutes = 0,
  size = 'sm',
  fullWidth = false,
  className = '',
}) => {
  const { updatePreferences } = useAppActions();
  const { showToast } = useToasts();

  const handleToggle = () => {
    const nextVault = setManualMasjidQuietTimer(isManualTimerActive ? null : 45);
    if (nextVault.manualQuietUntilMs > Date.now()) {
      updatePreferences({ masjidQuietEnabled: true });
      showToast('Masjid Quiet active for 45 minutes');
    } else {
      void restoreDeviceSoundAfterMasjid();
      showToast('Masjid Quiet cleared');
    }
  };

  return (
    <Button
      variant={isManualTimerActive ? 'primary' : 'secondary'}
      size={size}
      fullWidth={fullWidth}
      aria-pressed={isManualTimerActive}
      onClick={handleToggle}
      className={className}
    >
      <BellSlash className="w-3.5 h-3.5 shrink-0" />
      <span>
        {isManualTimerActive
          ? remainingMinutes > 0
            ? `Quiet On (${remainingMinutes}m)`
            : 'Quiet On'
          : '45m Quiet'}
      </span>
    </Button>
  );
};
