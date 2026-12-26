import React, { useState } from 'react';
import { ArrowLeft, SignOut } from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import { useBackOnEscape } from '../../hooks/useDialogA11y';
import {
  type SettingsSection,
  useSettingsNavigation,
} from '../../hooks/useSettingsNavigation';
import { APP_VERSION, isDevVersion } from '../../utils/appVersion';
import { PlatformsDownloadSheet } from '../platforms/PlatformsDownloadSheet';
import { PWAInstallButton } from '../PWAInstallButton';
import { PersonalizationProfileSection } from '../settings/PersonalizationProfileSection';
import { SettingsAccountPanel } from '../settings/SettingsAccountPanel';
import { SettingsAppearancePanel } from '../settings/SettingsAppearancePanel';
import { SettingsHealthPanel } from '../settings/SettingsHealthPanel';
import { SettingsRemindersPanel } from '../settings/SettingsRemindersPanel';
import { BottomSheet, Button, PageHeader } from '../ui';

export interface AccountSettingsPageProps {
  backLabel?: string;
  onBack?: () => void;
  initialSection?: SettingsSection;
}

export const AccountSettingsPage: React.FC<AccountSettingsPageProps> = ({
  onBack,
  initialSection,
}) => {
  const {
    user,
    syncStatus,
    signOut,
    commandPaletteOpen,
    shortcutsModalOpen,
  } = useApp();

  const [showPlatformsSheet, setShowPlatformsSheet] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [healthOverlayOpen, setHealthOverlayOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { activeSection, setSection } = useSettingsNavigation(initialSection);

  const isSubPage = activeSection !== 'overview';

  // Esc steps back from sub-page to Account overview, or exits Account when on overview
  useBackOnEscape(
    (isSubPage || Boolean(onBack)) &&
      !commandPaletteOpen &&
      !shortcutsModalOpen &&
      !showPlatformsSheet &&
      !showSignOutConfirm &&
      !healthOverlayOpen,
    () => {
      if (isSubPage) {
        setSection('overview');
      } else {
        onBack?.();
      }
    },
  );

  const handleConfirmSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      setShowSignOutConfirm(false);
    } finally {
      setSigningOut(false);
    }
  };

  const syncLabel = !user
    ? 'Saved on Device'
    : syncStatus === 'syncing'
      ? 'Syncing across devices'
      : syncStatus === 'error'
        ? 'Sync paused · Saved on device'
        : 'Cloud Synced';

  const versionLabel = `v${APP_VERSION}${isDevVersion(APP_VERSION) ? ' · Dev' : ''}`;

  const headerMeta =
    activeSection === 'profile'
      ? {
          kicker: 'Account · Personalization',
          title: 'Profile & Worship',
          subtitle: 'Personal info, wake-sleep routine, location, Fiqh school, and goals.',
        }
      : activeSection === 'appearance'
        ? {
            kicker: 'Account · Appearance',
            title: 'Appearance & Comfort',
            subtitle: 'Reading atmosphere themes, Auto-Night at Maghrib, and Elder readability.',
          }
        : activeSection === 'reminders'
          ? {
              kicker: 'Account · Alerts',
              title: 'Reminders & Alerts',
              subtitle: 'Prayer audio, Masjid quiet, Hifz, fasting & event alerts.',
            }
          : activeSection === 'health'
            ? {
                kicker: 'Account · Private Local Health',
                title: 'Health & Wellness',
                subtitle: 'Track wellness locally, connect device health, and get Sunnah Duas.',
              }
            : {
                kicker: `${syncLabel} · ${versionLabel}`,
                title: 'Account & Settings',
                subtitle: undefined,
              };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <PageHeader
        kicker={headerMeta.kicker}
        title={headerMeta.title}
        subtitle={headerMeta.subtitle}
        actions={
          isSubPage ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSection('overview')}
              className="min-h-[44px] sm:min-h-[36px] px-3 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Account</span>
            </Button>
          ) : (
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <PWAInstallButton showFallbackGuide compact fullWidth={false} />
            </div>
          )
        }
      />

      {activeSection === 'overview' && (
        <div className="space-y-5">
          <SettingsAccountPanel
            onOpenProfile={() => setSection('profile')}
            onOpenAppearance={() => setSection('appearance')}
            onOpenReminders={() => setSection('reminders')}
            onOpenHealth={() => setSection('health')}
            onOpenPlatforms={() => setShowPlatformsSheet(true)}
          />
          <div className="sm:hidden">
            <PWAInstallButton showFallbackGuide fullWidth />
          </div>
          {user && (
            <div className="pt-2">
              <Button
                variant="secondary"
                size="md"
                fullWidth
                onClick={() => setShowSignOutConfirm(true)}
                className="min-h-[44px] text-danger hover:text-danger"
              >
                <SignOut className="w-4 h-4" />
                <span>Sign Out (Keep Device Data)</span>
              </Button>
            </div>
          )}
        </div>
      )}

      {activeSection === 'profile' && <PersonalizationProfileSection />}

      {activeSection === 'appearance' && <SettingsAppearancePanel />}

      {activeSection === 'reminders' && <SettingsRemindersPanel />}

      {activeSection === 'health' && (
        <SettingsHealthPanel onOverlayOpenChange={setHealthOverlayOpen} />
      )}

      <PlatformsDownloadSheet
        open={showPlatformsSheet}
        onClose={() => setShowPlatformsSheet(false)}
      />

      <BottomSheet
        open={showSignOutConfirm}
        onClose={() => {
          if (!signingOut) setShowSignOutConfirm(false);
        }}
        title="Sign Out?"
        subtitle="Your data stays safely saved on this device."
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="secondary"
              size="md"
              disabled={signingOut}
              onClick={() => setShowSignOutConfirm(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="md"
              disabled={signingOut}
              onClick={() => void handleConfirmSignOut()}
            >
              <SignOut className="w-4 h-4" />
              <span>{signingOut ? 'Signing Out…' : 'Sign Out'}</span>
            </Button>
          </div>
        }
      >
        <p className="text-sm text-ink-muted leading-relaxed">
          You will be switched to Guest Mode on this device. Bookmarks, streaks, Hifz cards, and
          personal settings remain stored locally and will sync again whenever you sign back in.
        </p>
      </BottomSheet>
    </div>
  );
};
