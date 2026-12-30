import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  DeviceMobile,
  FileText,
  Heartbeat,
  LinkSimple,
  PaintBrush,
  ShieldCheck,
  SignIn,
  Sparkle,
  Trash,
  UserCircle,
} from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import { getThemeDefinition } from '../../data/themes';
import { useEntitlements } from '../../hooks/useEntitlements';
import {
  loadLocalHealthVault,
  subscribeLocalHealthVault,
} from '../../services/localHealthVault';
import { consumePendingDeleteAccountIntent } from '../../utils/accountDeletionHelpers';
import { sanitizePersonalProfile } from '../../utils/syncStateSanitizers';
import { SignInBenefitsCard } from '../recitation/SignInBenefitsCard';
import {
  AlertBanner,
  Avatar,
  BottomSheet,
  Button,
  Checkbox,
  CopyButton,
  InteractiveRow,
  LinkButton,
  RowList,
  SectionHeading,
  SettingToggleRow,
  SurfaceCard,
} from '../ui';

export interface SettingsAccountPanelProps {
  onOpenProfile: () => void;
  onOpenAppearance: () => void;
  onOpenReminders: () => void;
  onOpenHealth: () => void;
  onOpenPlatforms: () => void;
}

export const SettingsAccountPanel: React.FC<SettingsAccountPanelProps> = ({
  onOpenProfile,
  onOpenAppearance,
  onOpenReminders,
  onOpenHealth,
  onOpenPlatforms,
}) => {
  const {
    state,
    user,
    authReady,
    syncStatus,
    isSuperAdmin,
    signIn,
    deleteAccount,
    updatePreferences,
    showToast,
    setActiveTab,
    openHubSection,
    openMembershipModal,
  } = useApp();
  const { catalog, membership, activeAddonIds } = useEntitlements();

  const prefs = state.preferences;
  const profile = sanitizePersonalProfile(prefs.personalProfile);
  const readyCount =
    (profile.preferredName ? 1 : 0) +
    (profile.wakeTime && profile.sleepTime ? 1 : 0) +
    (prefs.locationConfirmed ? 1 : 0) +
    (prefs.dailyGoalTarget > 0 ? 1 : 0);

  const madhhabLabel = prefs.asrMadhab === 'hanafi' ? 'Hanafi' : 'Majority';
  const profileSubtitle = `${readyCount} of 4 personalized · ${prefs.location.name} · ${madhhabLabel}`;

  const themeDef = getThemeDefinition(prefs.theme);
  const appearanceExtras = [
    prefs.autoNightMode ? 'Auto-Night on' : null,
    prefs.elderComfort ? 'Elder comfort' : null,
  ].filter(Boolean);
  const appearanceSubtitle = [themeDef.label, ...appearanceExtras].join(' · ');

  const [healthProvider, setHealthProvider] = useState(
    () => loadLocalHealthVault().connectedProvider,
  );
  const [deleteSheetOpen, setDeleteSheetOpen] = useState(false);
  const [guestDeleteSheetOpen, setGuestDeleteSheetOpen] = useState(false);
  const [clearLocalData, setClearLocalData] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [requiresReauthRetry, setRequiresReauthRetry] = useState(false);
  const pendingIntentAfterSignInRef = useRef(false);

  useEffect(() => {
    return subscribeLocalHealthVault(() => {
      setHealthProvider(loadLocalHealthVault().connectedProvider);
    });
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (consumePendingDeleteAccountIntent()) {
      if (user) {
        setDeleteError(null);
        setRequiresReauthRetry(false);
        setDeleteSheetOpen(true);
      } else {
        pendingIntentAfterSignInRef.current = true;
        setGuestDeleteSheetOpen(true);
      }
      return;
    }

    if (user && pendingIntentAfterSignInRef.current) {
      pendingIntentAfterSignInRef.current = false;
      setGuestDeleteSheetOpen(false);
      setDeleteError(null);
      setRequiresReauthRetry(false);
      setDeleteSheetOpen(true);
    }
  }, [authReady, user]);

  const closeDeleteSheet = () => {
    if (isDeletingAccount) return;
    setDeleteSheetOpen(false);
    setDeleteError(null);
    setRequiresReauthRetry(false);
    setClearLocalData(false);
  };

  const closeGuestDeleteSheet = () => {
    pendingIntentAfterSignInRef.current = false;
    setGuestDeleteSheetOpen(false);
  };

  const handleConfirmDeleteAccount = async () => {
    setIsDeletingAccount(true);
    setDeleteError(null);
    const result = await deleteAccount({
      clearLocalData,
      forceReauth: requiresReauthRetry,
    });
    setIsDeletingAccount(false);

    if (result.ok) {
      const clearedLocal = clearLocalData;
      setDeleteSheetOpen(false);
      setClearLocalData(false);
      setRequiresReauthRetry(false);
      showToast({
        title: 'Account permanently deleted',
        description: clearedLocal
          ? 'Your Firebase account, cloud sync, and local device data have been permanently deleted.'
          : 'Your Firebase account and synced cloud data have been deleted. Your local offline library remains on this device.',
        variant: 'success',
        durationMs: 6000,
      });
    } else {
      setRequiresReauthRetry(Boolean(result.requiresRecentLogin));
      setDeleteError(
        result.errorMessage || 'Could not delete your account right now. Please try again.',
      );
    }
  };
  const healthProviderLabel =
    healthProvider === 'health_connect'
      ? 'Health Connect'
      : healthProvider === 'healthkit'
        ? 'Apple Health'
        : 'Local only';
  const healthSubtitle = `${healthProviderLabel} · Steps, water, sleep, sitting & Duas`;

  const syncLabel = !user
    ? 'Saved on Device'
    : syncStatus === 'syncing'
      ? 'Syncing across devices'
      : syncStatus === 'error'
        ? 'Sync paused · Saved on device'
        : 'Cloud Synced';

  const addonLabelMap: Record<string, string> = {
    voice_coach: 'Voice Coach',
    deep_scholar: 'Deep Scholar',
    extra_quota: 'Extra Quota',
  };
  const activeAddonText =
    activeAddonIds.length > 0
      ? ` + ${activeAddonIds.map((id) => addonLabelMap[id] ?? id).join(', ')}`
      : '';

  return (
    <div className="space-y-5">
      {/* 1. Account Profile, Sync Status & Sign In */}
      <SurfaceCard tone="custom" padding="md" className="bg-surface border border-hairline space-y-4">
        {user ? (
          <div className="flex items-center gap-3.5">
            <Avatar
              src={user.photoURL}
              name={user.displayName || 'User'}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-ink truncate">
                {user.displayName || 'Synced Account'}
              </p>
              <p className="text-xs text-ink-muted truncate">{user.email}</p>
              <p className="mt-1 type-micro text-accent font-medium">
                {membership.isAdminPreviewingFree
                  ? `Testing Free Tier · ${syncLabel}`
                  : membership.effectiveTier === 'premium'
                    ? `${catalog.plusPlanTitle}${membership.isTrialActive ? ` (${membership.trialDaysRemaining}d trial)` : ''}${activeAddonText} · ${syncLabel}`
                    : `${catalog.freePlanTitle}${activeAddonText} · ${syncLabel}`}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <p className="text-base font-semibold text-ink">Guest Mode (Saved on Device)</p>
              <p className="mt-1 text-xs text-ink-muted leading-relaxed">
                Your bookmarks, reading streaks, Hifz cards, and reflection notes are safely
                saved on this device.
              </p>
            </div>
            <SignInBenefitsCard
              catalog={catalog}
              isSignedIn={false}
              variant="compact"
              showDescriptions
              className="pt-3 border-t border-hairline"
            />
          </div>
        )}

        {user ? (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[var(--ds-radius-inset)] bg-subtle/50 border border-hairline type-micro">
            <span className="truncate">
              ID: <span className="font-mono text-ink">{user.uid}</span>
            </span>
            <CopyButton
              value={user.uid}
              label="Copy"
              copiedLabel="Copied"
              size="xs"
              onCopied={() => showToast('Account ID copied to clipboard')}
              onCopyError={() => showToast('Unable to copy Account ID')}
            />
          </div>
        ) : (
          <Button variant="primary" size="md" fullWidth onClick={() => void signIn()}>
            <SignIn className="w-4 h-4" />
            <span>Sign In with Google to Sync</span>
          </Button>
        )}
      </SurfaceCard>

      {/* 2. Personalization, Appearance & Alerts Navigation Items */}
      <div className="space-y-2">
        <SectionHeading title="Personalization &amp; Appearance" />
        <RowList framed>
          <InteractiveRow
            variant="flush"
            leading={<UserCircle className="w-4 h-4 text-accent" weight="duotone" />}
            title="Profile &amp; Worship"
            subtitle={profileSubtitle}
            showChevron
            onClick={onOpenProfile}
          />
          <InteractiveRow
            variant="flush"
            leading={<PaintBrush className="w-4 h-4 text-accent" weight="duotone" />}
            title="Appearance &amp; Comfort"
            subtitle={appearanceSubtitle}
            showChevron
            onClick={onOpenAppearance}
          />
          <InteractiveRow
            variant="flush"
            leading={<Bell className="w-4 h-4 text-accent" weight="duotone" />}
            title="Reminders &amp; Alerts"
            subtitle={
              prefs.notificationsEnabled
                ? 'Active · Manage prayer, Hifz, fasting & event alerts'
                : 'Paused · Configure prayer, Hifz, fasting & event alerts'
            }
            showChevron
            onClick={onOpenReminders}
          />
          <InteractiveRow
            variant="flush"
            leading={<Heartbeat className="w-4 h-4 text-accent" weight="duotone" />}
            title="Health &amp; Wellness"
            subtitle={healthSubtitle}
            showChevron
            onClick={onOpenHealth}
          />
        </RowList>
        <p className="px-1 type-micro text-ink-muted leading-relaxed">
          Optional reminder categories include White Days (13–15), Friday Surah Al-Kahf, Daily Adhkar, Bedtime Wind-Down, and historical Islamic milestones.
        </p>
      </div>

      {/* 3. Connected Devices */}
      <div className="space-y-2">
        <SectionHeading title="Connected Devices" />
        <RowList framed>
          <InteractiveRow
            variant="flush"
            leading={<LinkSimple className="w-4 h-4 text-accent" weight="duotone" />}
            title="Linked Devices &amp; Sync"
            subtitle="Manage cloud devices, Watch bridge & TV pairing"
            showChevron
            onClick={() => {
              openHubSection('devices');
            }}
          />
          <InteractiveRow
            variant="flush"
            leading={<DeviceMobile className="w-4 h-4 text-accent" weight="duotone" />}
            title="Get Nimat on All Devices"
            subtitle="Android, iOS, Desktop, Watch & TV"
            showChevron
            onClick={onOpenPlatforms}
          />
        </RowList>
      </div>

      {/* 4. Membership, System & Privacy (Combined Single Group) */}
      <div className="space-y-2">
        <SectionHeading title="Membership, System &amp; Privacy" />
        <RowList framed>
          {catalog.premiumMembershipEnabled && (
            <InteractiveRow
              variant="flush"
              leading={<Sparkle className="w-4 h-4 text-accent" weight="fill" />}
              title={`${catalog.freePlanTitle} & ${catalog.plusPlanTitle}`}
              trailing={
                <span className="type-micro font-semibold text-accent">
                  {membership.isAdminPreviewingFree
                    ? 'Testing Free'
                    : membership.effectiveTier === 'premium'
                      ? membership.isAuthoritativeGrant
                        ? 'Plus Active'
                        : membership.isTrialActive
                          ? `Trial · ${membership.trialDaysRemaining}d left`
                          : membership.isPreviewActive
                            ? 'Preview Active'
                            : 'Plus Active'
                      : 'Compare Plans'}
                </span>
              }
              showChevron
              onClick={() => openMembershipModal()}
            />
          )}
          {isSuperAdmin && (
            <InteractiveRow
              variant="flush"
              leading={<ShieldCheck className="w-4 h-4 text-accent" weight="fill" />}
              title="Super Admin Control Console"
              trailing={<span className="type-micro font-semibold text-accent">Admin</span>}
              showChevron
              className="bg-accent/8"
              onClick={() => setActiveTab('admin')}
            />
          )}
          <SettingToggleRow
            variant="flush"
            leading={<ShieldCheck className="w-4 h-4 text-accent" weight="duotone" />}
            label="App Diagnostics"
            description="Privacy-first crash & reliability diagnostics. Notes, emails, and AI questions are never collected."
            checked={!prefs.telemetryOptOut}
            onToggle={() => {
              const nextOptOut = !prefs.telemetryOptOut;
              updatePreferences({ telemetryOptOut: nextOptOut });
              showToast(nextOptOut ? 'Diagnostics turned off' : 'Diagnostics enabled');
            }}
          />
          <InteractiveRow
            href="/privacy.html"
            external
            variant="flush"
            leading={<FileText className="w-4 h-4 text-accent" weight="duotone" />}
            title="Privacy Policy"
            trailing={<span className="type-micro text-ink-muted">View</span>}
            showChevron
          />
          <InteractiveRow
            href="/terms.html"
            external
            variant="flush"
            leading={<FileText className="w-4 h-4 text-accent" weight="duotone" />}
            title="Terms of Service"
            trailing={<span className="type-micro text-ink-muted">View</span>}
            showChevron
          />
          <InteractiveRow
            href="/delete-account.html"
            external
            variant="flush"
            leading={<Trash className="w-4 h-4 text-accent" weight="duotone" />}
            title="Account Deletion Policy & Guide"
            trailing={<span className="type-micro text-ink-muted">View</span>}
            showChevron
          />
          {user && (
            <InteractiveRow
              variant="flush"
              leading={<Trash className="w-4 h-4 text-danger" weight="duotone" />}
              title="Delete Account &amp; Cloud Data"
              subtitle="Permanently delete your synced account from Firebase"
              showChevron
              onClick={() => {
                setDeleteError(null);
                setRequiresReauthRetry(false);
                setClearLocalData(false);
                setDeleteSheetOpen(true);
              }}
            />
          )}
        </RowList>
      </div>

      <BottomSheet
        open={deleteSheetOpen}
        onClose={closeDeleteSheet}
        title="Delete Account?"
        footer={
          <div className="flex flex-col-reverse sm:flex-row gap-2 justify-end w-full">
            <Button
              variant="secondary"
              size="md"
              disabled={isDeletingAccount}
              onClick={closeDeleteSheet}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="md"
              disabled={isDeletingAccount}
              onClick={() => void handleConfirmDeleteAccount()}
            >
              {isDeletingAccount
                ? 'Deleting…'
                : requiresReauthRetry
                  ? 'Verify Google Account & Delete'
                  : 'Permanently Delete'}
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          {deleteError && (
            <AlertBanner tone="danger" role="alert">
              {deleteError}
            </AlertBanner>
          )}
          <p className="text-sm text-ink-muted leading-relaxed">
            This permanently deletes your Firebase Authentication account
            {user?.email ? ` (${user.email})` : ''} and synced cloud data (profile, bookmarks, Hifz
            cards, notes, Dhikr logs, push tokens, linked devices, and owned TV schedules). For
            account security, Google may ask you to re-verify your sign-in before deletion starts.
          </p>
          <p className="type-micro text-ink-muted leading-relaxed">
            Daily non-identifying AI quota counters (<code>aiUsage</code>) are retained for up to
            30 days for abuse prevention and billing/quota integrity.
          </p>
          <Checkbox
            variant="card"
            checked={clearLocalData}
            disabled={isDeletingAccount}
            onChange={setClearLocalData}
            label="Also erase local bookmarks, Hifz cards, notes &amp; health records on this device"
            description="Leave unchecked to keep using Nimat offline in Guest Mode after deleting your cloud account."
          />
        </div>
      </BottomSheet>

      <BottomSheet
        open={guestDeleteSheetOpen}
        onClose={closeGuestDeleteSheet}
        title="Sign In to Delete Your Account"
        footer={
          <div className="flex flex-col-reverse sm:flex-row gap-2 justify-end w-full">
            <Button variant="secondary" size="md" onClick={closeGuestDeleteSheet}>
              Cancel
            </Button>
            <Button variant="primary" size="md" onClick={() => void signIn()}>
              <SignIn className="w-4 h-4" />
              <span>Sign In with Google</span>
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-ink-muted leading-relaxed">
            You are currently in Guest Mode, so no Firebase account is signed in on this browser.
            If you previously synced an account and want to permanently delete it, sign in with that
            Google account to verify ownership and delete your cloud data immediately.
          </p>
          <LinkButton href="/delete-account.html" variant="inline" external showExternalIcon>
            Read Account Deletion Policy &amp; Email Option
          </LinkButton>
        </div>
      </BottomSheet>
    </div>
  );
};
