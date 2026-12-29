import React, { useEffect, useState } from 'react';
import { ArrowUp, X } from '@phosphor-icons/react';
import { isValidHttpsUrl } from '../services/subscriptionCatalogService';
import {
  APP_VERSION,
  evaluateUpdateStatus,
  type PlatformVersionPolicy,
} from '../utils/appVersion';
import { BottomSheet, IconButton, LinkButton } from './ui';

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
                <p className="type-micro line-clamp-2 sm:truncate">
                  {policy.releaseNotes}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {updateUrlValid && (
              <LinkButton
                href={policy.updateUrl}
                variant="primary"
                size="sm"
                showExternalIcon
              >
                Update
              </LinkButton>
            )}
            <IconButton
              aria-label="Dismiss update banner"
              onClick={() => setDismissedVersion(policy.latestVersion)}
              className="text-ink-muted hover:text-ink hover:bg-subtle"
            >
              <X className="w-4 h-4" />
            </IconButton>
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
          <LinkButton
            href={policy.updateUrl}
            variant="primary"
            size="md"
            fullWidth
            showExternalIcon
          >
            Update to v{policy.latestVersion}
          </LinkButton>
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
