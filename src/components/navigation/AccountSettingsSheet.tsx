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
  Avatar,
  BottomSheet,
  Button,
  InteractiveRow,
  RowList,
  SectionHeading,
  SettingToggleRow,
  SplitStatStrip,
  Stack,
  SurfaceCard,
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
        <SurfaceCard tone="custom" padding="sm" className="bg-subtle/45 border border-hairline space-y-3">
          {user ? (
            <div className="flex items-center gap-3">
              <Avatar
                src={user.photoURL}
                name={user.displayName || 'User'}
                size="lg"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink truncate">
                  {user.displayName || 'Synced Account'}
                </p>
                <p className="text-xs text-ink-muted truncate">{user.email}</p>
                <p className="mt-0.5 type-micro text-accent font-medium">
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
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[var(--ds-radius-inset)] bg-surface border border-hairline type-micro">
                <span className="truncate">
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
        </SurfaceCard>

        <SplitStatStrip
          items={[
            { label: 'Bookmarks', value: state.bookmarks.length },
            { label: 'Hifz Cards', value: state.hifzCards.length },
            { label: 'Streak', value: `${state.progress.currentStreak}d`, accent: true },
          ]}
        />

        <div>
          <SectionHeading title="Reading Theme" className="mb-2" />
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
          <SectionHeading title="Eye-Comfort Helpers" className="mb-1" />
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

        <Stack gap="sm" className="pt-3 border-t border-hairline">
          <RowList framed>
            <InteractiveRow
              variant="flush"
              className="px-3"
              leading={<Bell className="w-4 h-4 text-accent" weight="duotone" />}
              title="Reminders & Alerts"
              subtitle={
                state.preferences.notificationsEnabled
                  ? 'Active · Manage prayer, Hifz, fasting & event alerts'
                  : 'Paused · Configure prayer, Hifz, fasting & event alerts'
              }
              showChevron
              onClick={() => {
                setPendingHubTab('reminders');
                setActiveTab('hub');
                onClose();
              }}
            />
            <InteractiveRow
              variant="flush"
              className="px-3"
              leading={<LinkSimple className="w-4 h-4 text-accent" weight="duotone" />}
              title="Linked Devices & Sync"
              subtitle="Manage cloud devices, Watch bridge & TV pairing"
              showChevron
              onClick={() => {
                setPendingHubTab('devices');
                setActiveTab('hub');
                onClose();
              }}
            />
            <InteractiveRow
              variant="flush"
              className="px-3"
              leading={<DeviceMobile className="w-4 h-4 text-accent" weight="duotone" />}
              title="Get Nimat on All Devices"
              subtitle="Android, iOS, Desktop, Watch & TV"
              showChevron
              onClick={() => setShowPlatformsSheet(true)}
            />
          </RowList>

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

          {catalog.premiumMembershipEnabled && (
            <InteractiveRow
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
              onClick={() => {
                onClose();
                openMembershipModal();
              }}
            />
          )}

          {isSuperAdmin && (
            <InteractiveRow
              leading={<ShieldCheck className="w-4 h-4 text-accent" weight="fill" />}
              title="Super Admin Control Console"
              trailing={<span className="type-micro font-semibold text-accent">Admin</span>}
              showChevron
              className="bg-accent/8 border-accent/25"
              onClick={() => {
                onClose();
                setActiveTab('admin');
              }}
            />
          )}
        </Stack>
      </div>
    </BottomSheet>
    <PlatformsDownloadSheet
      open={showPlatformsSheet}
      onClose={() => setShowPlatformsSheet(false)}
    />
    </>
   );
};
