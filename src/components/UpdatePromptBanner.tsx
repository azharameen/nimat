import React, { useEffect, useState } from 'react';
import { ArrowSquareOut, ArrowUp, X } from '@phosphor-icons/react';
import { isValidHttpsUrl } from '../services/subscriptionCatalogService';
import {
  APP_VERSION,
  evaluateUpdateStatus,
  type PlatformVersionPolicy,
} from '../utils/appVersion';
import { BottomSheet } from './ui';

export interface UpdatePromptBannerProps {
  policy: PlatformVersionPolicy | null | undefined;
}

export const UpdatePromptBanner: React.FC<UpdatePromptBannerProps> = ({
  policy,
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const status = evaluateUpdateStatus(APP_VERSION, policy, isOnline);

  if (status === 'none' || !policy) {
    return null;
  }

  const updateUrlValid = isValidHttpsUrl(policy.updateUrl);

  if (status === 'soft') {
    if (dismissedVersion === policy.latestVersion) {
      return null;
    }

    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full border-b border-accent/25 bg-accent/10 text-ink"
      >
        <div className="max-w-5xl mx-auto px-3 sm:px-4 py-2 flex items-center justify-between gap-2.5 min-w-0">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
            <ArrowUp
              className="w-4 h-4 text-accent shrink-0 mt-0.5 sm:mt-0"
              weight="bold"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-ink truncate">
                Update available · v{policy.latestVersion}
              </p>
              {policy.releaseNotes && (
                <p className="text-[11px] text-ink-muted line-clamp-2 sm:truncate">
                  {policy.releaseNotes}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {updateUrlValid && (
              <a
                href={policy.updateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3 rounded-[var(--ds-radius-control)] bg-accent text-white text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <span>Update</span>
                <ArrowSquareOut className="w-3.5 h-3.5 shrink-0" />
              </a>
            )}
            <button
              type="button"
              onClick={() => setDismissedVersion(policy.latestVersion)}
              aria-label="Dismiss update banner"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-[var(--ds-radius-control)] text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // status === 'force' (only reachable while isOnline is true per evaluateUpdateStatus)
  return (
    <BottomSheet
      open={true}
      onClose={() => {
        // Non-dismissible while online; disappears automatically when offline.
      }}
      title="Update Required"
      headerContent={
        <div className="min-w-0">
          <h2 className="type-heading font-semibold text-ink">Update Required</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Version {policy.minRequiredVersion} or newer is required to continue online.
          </p>
        </div>
      }
      footer={
        updateUrlValid ? (
          <a
            href={policy.updateUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-[var(--ds-radius-control)] bg-accent text-white text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            <span>Update to v{policy.latestVersion}</span>
            <ArrowSquareOut className="w-4 h-4 shrink-0" />
          </a>
        ) : (
          <p className="text-xs text-center text-ink-muted">
            Please refresh or update Nimat from your device store.
          </p>
        )
      }
    >
      <div className="space-y-3 min-w-0">
        <p className="text-sm text-ink leading-relaxed">
          You are currently running <span className="font-mono font-semibold">v{APP_VERSION}</span>.
          A newer version (<span className="font-mono font-semibold">v{policy.latestVersion}</span>)
          is ready with important improvements.
        </p>

        {policy.releaseNotes && (
          <div className="p-3 rounded-[var(--ds-radius-control)] bg-subtle/60 border border-hairline">
            <p className="text-xs font-semibold text-ink mb-1">What&apos;s new</p>
            <p className="text-xs text-ink-muted leading-relaxed whitespace-pre-line">
              {policy.releaseNotes}
            </p>
          </div>
        )}

        <p className="text-xs text-ink-muted leading-relaxed">
          If you are offline or traveling without a connection, your offline Quran, Hadith, and
          prayer tools remain safely accessible whenever disconnected.
        </p>
      </div>
    </BottomSheet>
  );
};
