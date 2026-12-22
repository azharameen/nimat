import React, { useState } from 'react';
import {
  Bell,
  CaretRight,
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
import { setPendingHubTab } from '../../utils/navigationRoutes';
import { APP_VERSION, isDevVersion } from '../../utils/appVersion';
import { PlatformsDownloadSheet } from '../platforms/PlatformsDownloadSheet';
import { PWAInstallButton } from '../PWAInstallButton';
import { SignInBenefitsCard } from '../recitation/SignInBenefitsCard';
import {
  AtmosphereThemePicker,
  BottomSheet,
  Button,
  SettingToggleRow,
  SplitStatStrip,
} from '../ui';

export interface AccountSettingsSheetProps {
  open: boolean;
  syncLabel: string;
  onClose: () => void;
}

export const AccountSettingsSheet: React.FC<AccountSettingsSheetProps> = ({
  open,
  syncLabel,
  onClose,
}) => {
  const {
    state,
    user,
    isSuperAdmin,
    signIn,
    signOut,
    updatePreferences,
    setTheme,
    isAutoNightActive,
    autoNightUntilLabel,
    showToast,
    setActiveTab,
    openMembershipModal,
  } = useApp();
  const { catalog, membership, activeAddonIds } = useEntitlements();
  const [copiedUid, setCopiedUid] = useState(false);
  const [showPlatformsSheet, setShowPlatformsSheet] = useState(false);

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
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      showToast('Unable to copy Account ID');
    }
  };

  const currentTheme = state.preferences.theme;
  const versionLabel = `v${APP_VERSION}${isDevVersion(APP_VERSION) ? ' · Dev' : ''}`;

  return (
    <>
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Account & Settings"
      subtitle={`${syncLabel} · ${versionLabel}`}
      footer={
        <div className="flex items-center justify-between gap-2.5 w-full">
          <PWAInstallButton
            showFallbackGuide
            compact
            fullWidth={false}
            className="flex-1 min-w-0 sm:flex-initial"
          />
          <Button
            variant="primary"
            size="md"
            onClick={onClose}
            className="shrink-0 min-w-[96px] sm:min-w-[120px] font-semibold ml-auto"
          >
            Done
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="p-[var(--ds-card-pad-sm)] rounded-[var(--ds-radius-card)] bg-subtle/45 border border-hairline space-y-3">
          {user ? (
            <div className="flex items-center gap-3">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User'}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-accent/15 flex items-center justify-center text-accent font-semibold shrink-0">
                  {(user.displayName || 'U').slice(0, 1)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink truncate">
                  {user.displayName || 'Synced Account'}
                </p>
                <p className="text-xs text-ink-muted truncate">{user.email}</p>
                <p className="mt-0.5 text-[11px] text-accent font-medium">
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
                <p className="text-sm font-semibold text-ink">Guest Mode (Saved on Device)</p>
                <p className="mt-1 text-xs text-ink-muted leading-relaxed">
                  Your bookmarks, reading streaks, Hifz cards, and reflection notes are safely saved
                  on this device.
                </p>
              </div>
              <SignInBenefitsCard
                catalog={catalog}
                isSignedIn={false}
                variant="compact"
                showDescriptions
                className="pt-2.5 border-t border-hairline"
              />
            </div>
          )}

          {user ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[var(--ds-radius-inset)] bg-surface border border-hairline text-[11px]">
                <span className="text-ink-muted truncate">
                  ID: <span className="font-mono text-ink">{user.uid}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyUid()}
                  className="shrink-0 inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                >
                  {copiedUid ? <Check className="w-3 h-3" weight="bold" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedUid ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <Button variant="secondary" size="sm" fullWidth onClick={() => void signOut()}>
                <SignOut className="w-4 h-4" />
                <span>Sign Out (Keep Device Data)</span>
              </Button>
            </div>
          ) : (
            <Button
              variant="primary"
              size="sm"
              fullWidth
              onClick={() => {
                void signIn();
                onClose();
              }}
            >
              <SignIn className="w-4 h-4" />
              <span>Sign In with Google to Sync</span>
            </Button>
          )}
        </div>

        <SplitStatStrip
          items={[
            { label: 'Bookmarks', value: state.bookmarks.length },
            { label: 'Hifz Cards', value: state.hifzCards.length },
            { label: 'Streak', value: `${state.progress.currentStreak}d`, accent: true },
          ]}
        />

        <div>
          <p className="text-xs font-semibold text-ink mb-2">Reading Theme</p>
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

        <div className="pt-3 border-t border-hairline space-y-1">
          <p className="text-xs font-semibold text-ink mb-1">Eye-Comfort Helpers</p>
          <SettingToggleRow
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
            leading={<TextAa className="w-4 h-4 text-accent" weight="duotone" />}
            label="Elder Readability Comfort"
            description="Raise minimum script & body size, widen diacritic spacing, and sharpen borders."
            checked={Boolean(state.preferences.elderComfort)}
            onToggle={() => {
              const next = !state.preferences.elderComfort;
              updatePreferences({ elderComfort: next });
              showToast(next ? 'Elder Readability Comfort enabled' : 'Standard readability restored');
            }}
          />
        </div>

        <div className="pt-3 border-t border-hairline space-y-2">
          <button
            type="button"
            onClick={() => {
              setPendingHubTab('reminders');
              setActiveTab('hub');
              onClose();
            }}
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-[var(--ds-radius-control)] bg-subtle/60 hover:bg-subtle border border-hairline text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Bell className="w-4 h-4 text-accent shrink-0" weight="duotone" />
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-ink">
                  Reminders &amp; Alerts
                </span>
                <span className="block text-[11px] text-ink-muted truncate">
                  {state.preferences.notificationsEnabled
                    ? 'Active · Manage prayer, Hifz, fasting & event alerts in Hub → Alerts'
                    : 'Paused · Configure prayer, Hifz, fasting & event alerts in Hub → Alerts'}
                </span>
              </span>
            </span>
            <CaretRight className="w-4 h-4 text-ink-muted shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              setPendingHubTab('devices');
              setActiveTab('hub');
              onClose();
            }}
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-[var(--ds-radius-control)] bg-subtle/60 hover:bg-subtle border border-hairline text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <LinkSimple className="w-4 h-4 text-accent shrink-0" weight="duotone" />
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-ink">
                  Linked Devices &amp; Sync
                </span>
                <span className="block text-[11px] text-ink-muted truncate">
                  Manage cloud devices, Watch bridge &amp; TV pairing
                </span>
              </span>
            </span>
            <CaretRight className="w-4 h-4 text-ink-muted shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setShowPlatformsSheet(true)}
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-[var(--ds-radius-control)] bg-subtle/60 hover:bg-subtle border border-hairline text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <DeviceMobile className="w-4 h-4 text-accent shrink-0" weight="duotone" />
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-ink">
                  Get Nimat on All Devices
                </span>
                <span className="block text-[11px] text-ink-muted truncate">
                  Android, iOS, Desktop, Watch &amp; TV
                </span>
              </span>
            </span>
            <CaretRight className="w-4 h-4 text-ink-muted shrink-0" />
          </button>

          <div className="pt-2 border-t border-hairline">
            <SettingToggleRow
              leading={<ShieldCheck className="w-4 h-4 text-accent" weight="duotone" />}
              label="App Diagnostics"
              description="Privacy-first crash & reliability diagnostics. Notes, emails, and AI questions are never collected."
              checked={!state.preferences.telemetryOptOut}
              onToggle={() => {
                const nextOptOut = !state.preferences.telemetryOptOut;
                updatePreferences({ telemetryOptOut: nextOptOut });
                showToast(
                  nextOptOut ? 'Diagnostics turned off' : 'Diagnostics enabled',
                );
              }}
            />
          </div>

          {catalog.premiumMembershipEnabled && (
            <div className="pt-2 border-t border-hairline">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openMembershipModal();
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[var(--ds-radius-control)] bg-subtle hover:bg-subtle/80 border border-hairline-strong text-xs font-semibold text-ink inline-flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkle className="w-4 h-4 text-accent" weight="fill" />
                  <span>{catalog.freePlanTitle} &amp; {catalog.plusPlanTitle}</span>
                </span>
                <span className="text-[11px] font-semibold text-accent tabular-nums">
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
              </button>
            </div>
          )}

          {isSuperAdmin && (
            <div className="pt-2 border-t border-hairline">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setActiveTab('admin');
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[var(--ds-radius-control)] bg-accent/10 hover:bg-accent/15 border border-accent/30 text-xs font-semibold text-accent inline-flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" weight="fill" />
                  <span>Super Admin Control Console</span>
                </span>
                <span className="text-[11px] font-semibold text-accent">
                  Admin
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
    <PlatformsDownloadSheet
      open={showPlatformsSheet}
      onClose={() => setShowPlatformsSheet(false)}
    />
    </>
   );
};
