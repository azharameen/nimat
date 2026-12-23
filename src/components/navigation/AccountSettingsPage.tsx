import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  DeviceMobile,
  LinkSimple,
  MoonStars,
  ShieldCheck,
  SignIn,
  SignOut,
  Sparkle,
  TextAa,
} from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import { useEntitlements } from '../../hooks/useEntitlements';
import { APP_VERSION, isDevVersion } from '../../utils/appVersion';
import { PlatformsDownloadSheet } from '../platforms/PlatformsDownloadSheet';
import { PWAInstallButton } from '../PWAInstallButton';
import { SignInBenefitsCard } from '../recitation/SignInBenefitsCard';
import {
  AtmosphereThemePicker,
  Avatar,
  Button,
  InteractiveRow,
  RowList,
  SectionHeading,
  SettingToggleRow,
  SplitStatStrip,
  Stack,
  SurfaceCard,
} from '../ui';

export interface AccountSettingsPageProps {
  backLabel?: string;
  onBack?: () => void;
}

export const AccountSettingsPage: React.FC<AccountSettingsPageProps> = ({
  backLabel = 'Home',
  onBack,
}) => {
  const {
    state,
    user,
    syncStatus,
    isSuperAdmin,
    signIn,
    signOut,
    updatePreferences,
    setTheme,
    isAutoNightActive,
    autoNightUntilLabel,
    showToast,
    setActiveTab,
    openHubSection,
    openMembershipModal,
    commandPaletteOpen,
    shortcutsModalOpen,
  } = useApp();
  const { catalog, membership, activeAddonIds } = useEntitlements();
  const [copiedUid, setCopiedUid] = useState(false);
  const [showPlatformsSheet, setShowPlatformsSheet] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Allow Esc to return cleanly when no overlay/dialog or input is focused
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (commandPaletteOpen || shortcutsModalOpen || showPlatformsSheet) return;
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT')) {
        active.blur();
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;
      onBack?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandPaletteOpen, shortcutsModalOpen, showPlatformsSheet, onBack]);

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

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      showToast('Account ID copied to clipboard');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      showToast('Unable to copy Account ID');
    }
  };

  const currentTheme = state.preferences.theme;
  const versionLabel = `v${APP_VERSION}${isDevVersion(APP_VERSION) ? ' · Dev' : ''}`;

  return (
    <div className="space-y-5">
      {/* Page Header with Live Sync Metadata */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-hairline">
        <div className="min-w-0">
          <h1 className="font-display type-title font-semibold text-ink truncate text-balance">
            Account &amp; Settings
          </h1>
          <p className="type-meta tabular-nums truncate">
            {syncLabel} · {versionLabel}
          </p>
        </div>

        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <PWAInstallButton showFallbackGuide compact fullWidth={false} />
        </div>
      </div>

      {/* Responsive Two-Column Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Account Profile, Sync Status, Progress Strip & App Install */}
        <div className="lg:col-span-5 space-y-4">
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
                  <button
                    type="button"
                    onClick={() => void handleCopyUid()}
                    className="shrink-0 min-h-[32px] px-1.5 inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                  >
                    {copiedUid ? (
                      <Check className="w-3.5 h-3.5" weight="bold" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedUid ? 'Copied' : 'Copy'}</span>
                  </button>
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

          <SplitStatStrip
            items={[
              { label: 'Bookmarks', value: state.bookmarks.length },
              { label: 'Hifz Cards', value: state.hifzCards.length },
              { label: 'Streak', value: `${state.progress.currentStreak}d`, accent: true },
            ]}
          />

          <div className="sm:hidden">
            <PWAInstallButton showFallbackGuide fullWidth />
          </div>
        </div>

        {/* Right Column: Themes, Eye-Comfort, Alerts & Devices, Privacy, Membership & Admin */}
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-2">
            <SectionHeading title="Reading Theme" />
            <div className="rounded-[var(--ds-radius-control)] border border-hairline bg-surface p-3.5 sm:p-4">
              <AtmosphereThemePicker
                value={currentTheme}
                onChange={setTheme}
                statusNote={
                  isAutoNightActive && autoNightUntilLabel
                    ? `Auto-Night active until Fajr (${autoNightUntilLabel})`
                    : state.preferences.autoNightMode && autoNightUntilLabel
                      ? `Daylight theme active until Maghrib (${autoNightUntilLabel})`
                      : null
                }
              />
            </div>
          </div>

          <div className="space-y-2">
            <SectionHeading title="Eye-Comfort Helpers" />
            <RowList framed>
              <SettingToggleRow
                variant="flush"
                leading={<MoonStars className="w-4 h-4 text-accent" weight="duotone" />}
                label="Auto-Night at Maghrib"
                description="Automatically shift light themes to Night Sanctuary between Maghrib and Fajr."
                checked={Boolean(state.preferences.autoNightMode)}
                onToggle={() => {
                  const next = !state.preferences.autoNightMode;
                  updatePreferences({ autoNightMode: next });
                  showToast(next ? 'Auto-Night at Maghrib enabled' : 'Auto-Night paused');
                }}
              />
              <SettingToggleRow
                variant="flush"
                leading={<TextAa className="w-4 h-4 text-accent" weight="duotone" />}
                label="Elder Readability Comfort"
                description="Raise minimum script & body size, widen diacritic spacing, and sharpen borders."
                checked={Boolean(state.preferences.elderComfort)}
                onToggle={() => {
                  const next = !state.preferences.elderComfort;
                  updatePreferences({ elderComfort: next });
                  showToast(
                    next ? 'Elder Readability Comfort enabled' : 'Standard readability restored',
                  );
                }}
              />
            </RowList>
          </div>

          <div className="space-y-2">
            <SectionHeading title="Alerts & Devices" />
            <RowList framed>
              <InteractiveRow
                variant="flush"
                leading={<Bell className="w-4 h-4 text-accent" weight="duotone" />}
                title="Reminders & Alerts"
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
                title="Linked Devices & Sync"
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
                onClick={() => setShowPlatformsSheet(true)}
              />
            </RowList>
            <p className="px-1 type-micro text-ink-muted leading-relaxed">
              Optional reminder categories include White Days (13–15), Friday Surah Al-Kahf, Daily Adhkar, and historical Islamic milestones.
            </p>
          </div>

          <div className="space-y-2">
            <SectionHeading title="Privacy & Diagnostics" />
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

          {(catalog.premiumMembershipEnabled || isSuperAdmin) && (
            <div className="space-y-2">
              <SectionHeading title="Membership & System" />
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
        </div>
      </div>

      <PlatformsDownloadSheet
        open={showPlatformsSheet}
        onClose={() => setShowPlatformsSheet(false)}
      />
    </div>
  );
};
