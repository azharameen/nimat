import React, { useState } from 'react';
import { Desktop, DownloadSimple, Export } from '@phosphor-icons/react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { BottomSheet } from './ui/BottomSheet';
import { Button } from './ui/Primitives';

export interface PWAInstallButtonProps {
  compact?: boolean;
  showFallbackGuide?: boolean;
  fullWidth?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  showFallbackGuide = false,
  fullWidth,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const resolvedFullWidth = fullWidth !== undefined ? fullWidth : !compact;

  if (isInstallable) {
    return (
      <Button
        variant="accent-subtle"
        size={compact ? 'sm' : 'md'}
        fullWidth={resolvedFullWidth}
        className={className}
        onClick={() => void install()}
      >
        <DownloadSimple className="w-4 h-4 shrink-0" />
        <span className="truncate">Install App</span>
      </Button>
    );
  }

  if (isIOS || showFallbackGuide) {
    return (
      <>
        <Button
          variant="secondary"
          size={compact ? 'sm' : 'md'}
          fullWidth={resolvedFullWidth}
          className={className}
          onClick={() => setShowGuide(true)}
        >
          {isIOS ? (
            <Export className="w-4 h-4 shrink-0" />
          ) : (
            <Desktop className="w-4 h-4 shrink-0" />
          )}
          <span className="truncate">{isIOS ? 'Install on iOS' : 'Install App Guide'}</span>
        </Button>

        <BottomSheet
          open={showGuide}
          onClose={() => setShowGuide(false)}
          title="Install Nimat - Live with Islam"
          subtitle="Learn · Worship · Inspire — offline Quran, Hadith & prayer times"
          footer={
            <Button variant="primary" fullWidth onClick={() => setShowGuide(false)}>
              Done
            </Button>
          }
        >
          {isIOS ? (
            <ol className="space-y-3 text-sm text-ink-muted leading-relaxed list-decimal list-inside">
              <li>
                Tap the <strong className="text-ink">Share</strong> button in your Safari toolbar.
              </li>
              <li>
                Scroll down and choose <strong className="text-ink">Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong className="text-ink">Add</strong> to launch Nimat like a native
                app.
              </li>
            </ol>
          ) : (
            <div className="space-y-3 text-sm text-ink-muted leading-relaxed">
              <p>
                Nimat - Live with Islam works offline as an installable Progressive Web App:
              </p>
              <ul className="space-y-2 list-disc list-inside">
                <li>
                  <strong className="text-ink">Chrome / Edge:</strong> Open your browser&apos;s
                  address-bar install icon or menu (<strong className="text-ink">⋮ → Cast, save,
                  and share → Install page as app</strong>).
                </li>
                <li>
                  <strong className="text-ink">Safari (Mac):</strong> Choose{' '}
                  <strong className="text-ink">File → Add to Dock…</strong> in the menu bar.
                </li>
                <li>
                  <strong className="text-ink">Android:</strong> Open browser menu (<strong className="text-ink">⋮</strong>)
                  and tap <strong className="text-ink">Add to Home screen</strong> or{' '}
                  <strong className="text-ink">Install app</strong>.
                </li>
              </ul>
            </div>
          )}
        </BottomSheet>
      </>
    );
  }

  return null;
};
