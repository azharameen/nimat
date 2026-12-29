import React, { useEffect, useState } from 'react';
import {
  Bell,
  DeviceMobile,
  Heartbeat,
  LinkSimple,
  PaintBrush,
  ShieldCheck,
  SignIn,
  Sparkle,
  UserCircle,
} from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import { getThemeDefinition } from '../../data/themes';
import { useEntitlements } from '../../hooks/useEntitlements';
import {
  loadLocalHealthVault,
  subscribeLocalHealthVault,
} from '../../services/localHealthVault';
import { sanitizePersonalProfile } from '../../utils/syncStateSanitizers';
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
    syncStatus,
    isSuperAdmin,
    signIn,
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
  useEffect(() => {
    return subscribeLocalHealthVault(() => {
      setHealthProvider(loadLocalHealthVault().connectedProvider);
    });
  }, []);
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
        </RowList>
      </div>
    </div>
  );
};
