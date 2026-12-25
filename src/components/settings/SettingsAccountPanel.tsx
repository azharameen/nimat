import React from 'react';
import {
  Bell,
  DeviceMobile,
  LinkSimple,
  ShieldCheck,
  SignIn,
  SignOut,
  Sparkle,
} from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import { useEntitlements } from '../../hooks/useEntitlements';
import { SignInBenefitsCard } from '../recitation/SignInBenefitsCard';
import {
  Avatar,
  Button,
  CopyButton,
  InteractiveRow,
  RowList,
  SectionHeading,
  SettingToggleRow,
  SurfaceCard,
} from '../ui';

export interface SettingsAccountPanelProps {
  onOpenPlatforms: () => void;
}

export const SettingsAccountPanel: React.FC<SettingsAccountPanelProps> = ({
  onOpenPlatforms,
}) => {
  const {
    state,
    user,
    syncStatus,
    isSuperAdmin,
    signIn,
    signOut,
    updatePreferences,
    showToast,
    setActiveTab,
    openHubSection,
    openMembershipModal,
  } = useApp();
  const { catalog, membership, activeAddonIds } = useEntitlements();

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
    <div className="space-y-6">
      {/* 1. Account Identity & Cloud Sync */}
      <div className="space-y-2.5">
        <SectionHeading
          title="Account &amp; Cloud Sync"
          subtitle={
            user
              ? 'Your sacred records, streaks, and bookmarks stay private and encrypted.'
              : 'Sign in to automatically sync your bookmarks, streaks, and Hifz across devices.'
          }
        />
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
            <div className="space-y-2.5 pt-1">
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
              <Button variant="secondary" size="md" fullWidth onClick={() => void signOut()}>
                <SignOut className="w-4 h-4" />
                <span>Sign Out (Keep Device Data)</span>
              </Button>
            </div>
          ) : (
            <Button variant="primary" size="md" fullWidth onClick={() => void signIn()}>
              <SignIn className="w-4 h-4" />
              <span>Sign In with Google to Sync</span>
            </Button>
          )}
        </SurfaceCard>
      </div>

      {/* 2. Membership & Administration */}
      {(catalog.premiumMembershipEnabled || isSuperAdmin) && (
        <div className="space-y-2.5">
          <SectionHeading title="Membership &amp; System" />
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
          </RowList>
        </div>
      )}

      {/* 3. Alerts & Connected Devices */}
      <div className="space-y-2.5">
        <SectionHeading title="Alerts &amp; Connected Devices" />
        <RowList framed>
          <InteractiveRow
            variant="flush"
            leading={<Bell className="w-4 h-4 text-accent" weight="duotone" />}
            title="Reminders &amp; Alerts"
            subtitle={
              state.preferences.notificationsEnabled
                ? 'Active · Manage prayer, Hifz, fasting & event alerts'
                : 'Paused · Configure prayer, Hifz, fasting & event alerts'
            }
            showChevron
            onClick={() => {
              openHubSection('reminders');
            }}
          />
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
        <p className="px-1 type-micro text-ink-muted leading-relaxed">
          Optional reminder categories include White Days (13–15), Friday Surah Al-Kahf, Daily Adhkar, Bedtime Wind-Down, and historical Islamic milestones.
        </p>
      </div>

      {/* 4. Privacy & Diagnostics */}
      <div className="space-y-2.5">
        <SectionHeading title="Privacy &amp; Diagnostics" />
        <RowList framed>
          <SettingToggleRow
            variant="flush"
            leading={<ShieldCheck className="w-4 h-4 text-accent" weight="duotone" />}
            label="App Diagnostics"
            description="Privacy-first crash & reliability diagnostics. Notes, emails, and AI questions are never collected."
            checked={!state.preferences.telemetryOptOut}
            onToggle={() => {
              const nextOptOut = !state.preferences.telemetryOptOut;
              updatePreferences({ telemetryOptOut: nextOptOut });
              showToast(nextOptOut ? 'Diagnostics turned off' : 'Diagnostics enabled');
            }}
          />
        </RowList>
      </div>
    </div>
  );
};
