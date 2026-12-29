import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowsClockwise,
  Desktop,
  DeviceMobile,
  Globe,
  LinkSimple,
  PencilSimple,
  QrCode,
  ShieldCheck,
  Television,
  Trash,
  Watch,
} from '@phosphor-icons/react';
import { getApiUrl } from '../../utils/apiUrl';
import { useApp } from '../../context/AppContext';
import { useClipboard } from '../../hooks/useReusableLogic';
import { isFirestoreDegraded } from '../../services/firebase';
import { isNativeCapacitor } from '../../services/nativePlatform';
import {
  buildLocalCurrentDeviceRecord,
  deleteLinkedDeviceCloud,
  listLinkedDevicesCloud,
  setStoredCurrentDeviceName,
  upsertLinkedDeviceCloud,
} from '../../services/syncRepository';
import type {
  DeviceCapability,
  LinkedDeviceRecord,
  PlatformTier,
  SyncCategoryKey,
  SyncConnectionState,
} from '../../types/app';
import { consumePendingTvPairTarget } from '../../utils/navigationRoutes';
import {
  AlertBanner,
  Badge,
  BottomSheet,
  Button,
  Cluster,
  FormField,
  Input,
  PageHeader,
  RowList,
  SettingToggleRow,
  Spinner,
  Stack,
  StatusDot,
  SurfaceCard,
  type BadgeTone,
} from '../ui';
import { PlatformsDownloadSheet } from './PlatformsDownloadSheet';

const STATUS_BADGE_META: Readonly<
  Record<SyncConnectionState, { label: string; tone: BadgeTone; pulse?: boolean }>
> = {
  connected_live: {
    label: 'Live',
    tone: 'accent',
  },
  synced_cached: {
    label: 'Synced · Cached',
    tone: 'accent',
  },
  syncing: {
    label: 'Syncing…',
    tone: 'accent',
    pulse: true,
  },
  standalone_offline: {
    label: 'Standalone Offline',
    tone: 'neutral',
  },
  pairing_pending: {
    label: 'Pairing Pending',
    tone: 'gold',
  },
  stale_offline: {
    label: 'Offline > 24h',
    tone: 'warning',
  },
  degraded_firestore: {
    label: 'Cloud Sync Paused',
    tone: 'warning',
  },
  auth_required: {
    label: 'Re-Auth Needed',
    tone: 'danger',
  },
  revoked: {
    label: 'Revoked',
    tone: 'danger',
  },
};

const CAPABILITY_LABELS: Readonly<Record<DeviceCapability, string>> = {
  prayer_times: 'Prayer Times',
  qibla_compass: 'Qibla',
  tasbeeh_haptics: 'Tasbeeh Haptics',
  quran_reader: 'Quran Reader',
  hifz_deck: 'Hifz Deck',
  ai_scholar: 'AI Scholar',
  ai_recitation: 'Recitation Tutor',
  push_alerts: 'Alerts',
  tray_hotkey: 'Tray & Hotkey',
  ten_foot_display: '10-ft Display',
  offline_cache: 'Offline Cache',
};

const SYNC_CATEGORY_META: ReadonlyArray<{
  key: SyncCategoryKey;
  title: string;
  description: string;
}> = [
  {
    key: 'prayerSchedule',
    title: 'Prayer Schedule & Qibla',
    description: 'Location, calculation method, Asr madhhab & Hijri offset',
  },
  {
    key: 'tasbeehAndAdhkar',
    title: 'Tasbeeh & Daily Adhkar',
    description: 'Counter totals & daily Adhkar progress across devices',
  },
  {
    key: 'salahAndFastingLogs',
    title: 'Salah & Fasting Logs',
    description: 'Obligatory prayer check-ins, fasting & Qada counts',
  },
  {
    key: 'quranPosition',
    title: 'Quran Reading Position',
    description: 'Last Surah, Ayah & daily reading goal progress',
  },
  {
    key: 'hifzAndBookmarks',
    title: 'Hifz Deck, Bookmarks & Notes',
    description: 'SM-2 spaced-repetition cards, folders & reflections',
  },
  {
    key: 'preferencesAndTheme',
    title: 'Atmosphere & Accessibility',
    description: '8-theme selection, Auto-Night & Elder Comfort mode',
  },
];

function getPlatformIcon(tier: PlatformTier) {
  switch (tier) {
    case 'android':
    case 'ios':
      return DeviceMobile;
    case 'desktop_win':
    case 'desktop_mac':
    case 'desktop_linux':
      return Desktop;
    case 'wear_os':
    case 'apple_watch':
      return Watch;
    case 'android_tv':
    case 'apple_tv':
      return Television;
    case 'web_pwa':
    default:
      return Globe;
  }
}

function getTransportLabel(transport: LinkedDeviceRecord['syncTransport']): string {
  switch (transport) {
    case 'wear_data_layer':
      return 'Wear Data Layer';
    case 'watch_connectivity':
      return 'WatchConnectivity';
    case 'tv_paired_channel':
      return 'Paired TV Channel';
    case 'cloud_firestore':
    default:
      return 'Cloud Sync';
  }
}

function formatRelativeTime(epochMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - epochMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export const LinkedDevicesPanel: React.FC = () => {
  const { user, state, showToast } = useApp();
  const { copy: copyOfflineJson } = useClipboard({
    onCopied: () => showToast('Copied offline schedule JSON (no personal logs included).'),
    onError: () => showToast('Could not access clipboard on this browser.'),
  });
  const [devices, setDevices] = useState<LinkedDeviceRecord[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [showAllPlatforms, setShowAllPlatforms] = useState(false);
  const [editingDevice, setEditingDevice] = useState<LinkedDeviceRecord | null>(null);
  const [aliasDraft, setAliasDraft] = useState('');
  const [configuringDevice, setConfiguringDevice] = useState<LinkedDeviceRecord | null>(null);
  const [unlinkingDevice, setUnlinkingDevice] = useState<LinkedDeviceRecord | null>(null);
  const [showTvWizard, setShowTvWizard] = useState(false);
  const [tvPairCode, setTvPairCode] = useState('');
  const [tvPairSessionId, setTvPairSessionId] = useState<string | undefined>(undefined);
  const [tvPairEnv, setTvPairEnv] = useState<string | undefined>(undefined);
  const [tvDisplayMode, setTvDisplayMode] = useState<'household' | 'masjid'>('household');
  const [tvDisplayTitle, setTvDisplayTitle] = useState('Home Sanctuary');
  const [tvMasjidNotice, setTvMasjidNotice] = useState('');
  const [tvBusy, setTvBusy] = useState(false);

  const localDevice = useMemo(
    () => buildLocalCurrentDeviceRecord(user?.uid ?? null),
    [user?.uid],
  );

  const refreshDevices = useCallback(async () => {
    if (!user?.uid) {
      setDevices([localDevice]);
      return;
    }
    setSyncing(true);
    try {
      await upsertLinkedDeviceCloud(user.uid, localDevice);
      const cloudList = await listLinkedDevicesCloud(user.uid);
      if (cloudList.length > 0) {
        setDevices(cloudList);
      } else {
        setDevices([localDevice]);
      }
    } catch {
      setDevices([localDevice]);
    } finally {
      setSyncing(false);
    }
  }, [localDevice, user?.uid]);

  useEffect(() => {
    void refreshDevices();
  }, [refreshDevices]);

  useEffect(() => {
    const pendingTv = consumePendingTvPairTarget();
    if (pendingTv?.code) {
      setTvPairCode(pendingTv.code);
      setTvPairSessionId(pendingTv.sessionId);
      setTvPairEnv(pendingTv.env);
      setShowTvWizard(true);
    }
  }, []);

  const handleSaveAlias = async () => {
    if (!editingDevice) return;
    const clean = aliasDraft.trim().slice(0, 60);
    if (!clean) return;
    if (editingDevice.id === localDevice.id) {
      setStoredCurrentDeviceName(clean);
    }
    const updated: LinkedDeviceRecord = {
      ...editingDevice,
      deviceName: clean,
      updatedAt: Date.now(),
    };
    setDevices((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    if (user?.uid) {
      await upsertLinkedDeviceCloud(user.uid, updated);
    }
    setEditingDevice(null);
    showToast(`Renamed device to "${clean}"`);
  };

  const handleToggleCategory = async (device: LinkedDeviceRecord, key: SyncCategoryKey) => {
    const isTv = device.platformTier === 'android_tv' || device.platformTier === 'apple_tv';
    if (
      isTv &&
      (key === 'tasbeehAndAdhkar' ||
        key === 'salahAndFastingLogs' ||
        key === 'quranPosition' ||
        key === 'hifzAndBookmarks')
    ) {
      return;
    }
    const updated: LinkedDeviceRecord = {
      ...device,
      syncCategories: {
        ...device.syncCategories,
        [key]: !device.syncCategories[key],
      },
      updatedAt: Date.now(),
    };
    setConfiguringDevice(updated);
    setDevices((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    if (user?.uid) {
      await upsertLinkedDeviceCloud(user.uid, updated);
    }
  };

  const handleConfirmUnlink = async () => {
    if (!unlinkingDevice) return;
    if (user?.uid) {
      if (unlinkingDevice.channelId) {
        try {
          const idToken = await user.getIdToken();
          await fetch(getApiUrl('/api/tv/channel/revoke'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              channelId: unlinkingDevice.channelId,
              tvDeviceId: unlinkingDevice.id,
            }),
          });
        } catch {
          // Fall back to direct device doc deletion below
        }
      }
      await deleteLinkedDeviceCloud(user.uid, unlinkingDevice.id);
    }
    setDevices((prev) => prev.filter((d) => d.id !== unlinkingDevice.id));
    showToast(`Unlinked ${unlinkingDevice.deviceName} (offline data preserved on device)`);
    setUnlinkingDevice(null);
  };

  const handleClaimTvPair = async () => {
    if (!user) {
      showToast('Please sign in with a verified account to pair a TV display.');
      return;
    }
    const cleanCode = tvPairCode.trim().toUpperCase();
    if (cleanCode.length < 6) return;
    setTvBusy(true);
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch(getApiUrl('/api/tv/pair/claim'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          code: cleanCode,
          ...(tvPairSessionId ? { sessionId: tvPairSessionId } : {}),
          ...(tvPairEnv ? { env: tvPairEnv } : {}),
          displayMode: tvDisplayMode,
          displayTitle:
            tvDisplayTitle.trim() ||
            (tvDisplayMode === 'masjid' ? 'Masjid Display' : 'Home Sanctuary'),
          scheduleConfig: {
            location: state.preferences.location,
            prayerMethod: state.preferences.prayerMethod,
            asrMadhab: state.preferences.asrMadhab,
            prayerOffsets: state.preferences.prayerOffsets,
            hijriOffsetDays: state.preferences.hijriOffsetDays,
            autoNightMode: state.preferences.autoNightMode,
            elderComfort: state.preferences.elderComfort,
            themeMode: state.preferences.elderComfort ? 'elder' : 'dark',
            ...(tvDisplayMode === 'masjid' && tvMasjidNotice.trim()
              ? { masjidNotice: tvMasjidNotice.trim().slice(0, 240) }
              : {}),
          },
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        error?: string;
        displayTitle?: string;
      };
      if (!resp.ok) {
        showToast(json.error || 'Could not pair TV. Check the 6-character code and try again.');
        return;
      }
      showToast(`Paired "${json.displayTitle || 'TV Display'}" successfully.`);
      setShowTvWizard(false);
      setTvPairCode('');
      setTvPairSessionId(undefined);
      setTvPairEnv(undefined);
      void refreshDevices();
    } catch {
      showToast('Network error while pairing TV. Your TV continues working offline.');
    } finally {
      setTvBusy(false);
    }
  };

  const cloudDegraded = isFirestoreDegraded();

  return (
    <Stack gap="lg">
      <PageHeader
        title="Linked Devices & Sync"
        subtitle="Manage your Primary Sanctuaries, Watch companions & TV Masjid displays"
        actions={
          <Cluster gap="sm">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refreshDevices()}
              disabled={syncing}
            >
              {syncing ? (
                <Spinner size="xs" label="Syncing linked devices" />
              ) : (
                <ArrowsClockwise className="w-4 h-4" />
              )}
              <span>{syncing ? 'Syncing…' : 'Sync Now'}</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowTvWizard(true)}
            >
              <QrCode className="w-4 h-4" />
              <span>Pair TV Display</span>
            </Button>
          </Cluster>
        }
      />

      {cloudDegraded && (
        <AlertBanner tone="warning">
          Cloud sync paused — your Quran, Hadith, and worship logs remain saved safely on this
          device.
        </AlertBanner>
      )}

      {/* Primary & Cloud-Linked Devices */}
      <Stack gap="md">
        {devices.map((device) => {
          const Icon = getPlatformIcon(device.platformTier);
          const isCurrent = device.id === localDevice.id;
          const statusMeta = STATUS_BADGE_META[device.connectionState];
          return (
            <SurfaceCard key={device.id} padding="sm" className="space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-[var(--ds-radius-control)] bg-accent/12 text-accent flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" weight="duotone" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Cluster gap="xs">
                      <p className="type-title truncate">{device.deviceName}</p>
                      {isCurrent && <Badge tone="accent">This Device</Badge>}
                      <Badge tone={statusMeta.tone} className="inline-flex items-center gap-1.5">
                        {statusMeta.pulse && <StatusDot tone="accent" size="xs" live />}
                        {statusMeta.label}
                      </Badge>
                    </Cluster>
                    <p className="mt-0.5 type-meta tabular-nums">
                      v{device.appVersion} · {getTransportLabel(device.syncTransport)} ·{' '}
                      {formatRelativeTime(device.lastSyncedAt)}
                    </p>
                  </div>
                </div>

                <Cluster gap="xs">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setEditingDevice(device);
                      setAliasDraft(device.deviceName);
                    }}
                  >
                    <PencilSimple className="w-3.5 h-3.5" />
                    <span>Rename</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfiguringDevice(device)}
                  >
                    <LinkSimple className="w-3.5 h-3.5" />
                    <span>Sync Scope</span>
                  </Button>
                  {!isCurrent && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setUnlinkingDevice(device)}
                      className="text-danger hover:bg-danger/10"
                    >
                      <Trash className="w-3.5 h-3.5" />
                      <span>Unlink</span>
                    </Button>
                  )}
                </Cluster>
              </div>

              <Cluster gap="xs">
                {device.capabilities.map((cap) => (
                  <span
                    key={cap}
                    className="px-2 py-0.5 rounded-[var(--ds-radius-inset)] bg-subtle border border-hairline type-micro"
                  >
                    {CAPABILITY_LABELS[cap]}
                  </span>
                ))}
              </Cluster>
            </SurfaceCard>
          );
        })}
      </Stack>

      {/* Companion Bridge Cards (Wear OS / Apple Watch & Standalone TVs) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <SurfaceCard padding="sm" className="space-y-2.5 min-w-0">
          <div className="flex items-center gap-2.5">
            <Watch className="w-5 h-5 text-accent shrink-0" weight="duotone" />
            <div className="min-w-0">
              <p className="type-title">Watch Companion Bridge</p>
              <p className="type-meta">
                {isNativeCapacitor()
                  ? 'Wear Data Layer / WatchConnectivity ready for Tasbeeh & Prayer sync'
                  : 'Install Android or iOS app to bridge Prayer & Tasbeeh with your Watch'}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="type-micro">
              City: <strong className="text-ink">{state.preferences.location.name}</strong>
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowAllPlatforms(true)}
            >
              Get Watch Apps
            </Button>
          </div>
        </SurfaceCard>

        <SurfaceCard padding="sm" className="space-y-2.5 min-w-0">
          <div className="flex items-center gap-2.5">
            <Television className="w-5 h-5 text-accent shrink-0" weight="duotone" />
            <div className="min-w-0">
              <p className="type-title">TV & Masjid Display</p>
              <p className="type-meta">
                TVs run 100% standalone offline with astronomical Salah times; optional QR pairing
                shares Household or Masjid Iqamah boards.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
            <span className="type-micro flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-accent" weight="duotone" />
              Personal logs never sent to TVs
            </span>
            <Cluster gap="sm">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const payload = {
                    displayMode: 'household',
                    displayTitle: `${state.preferences.location.name} Sanctuary`,
                    location: state.preferences.location,
                    prayerMethod: state.preferences.prayerMethod,
                    asrMadhab: state.preferences.asrMadhab,
                    prayerOffsets: state.preferences.prayerOffsets,
                    hijriOffsetDays: state.preferences.hijriOffsetDays,
                    autoNightMode: state.preferences.autoNightMode,
                    elderComfort: state.preferences.elderComfort,
                  };
                  void copyOfflineJson(JSON.stringify(payload, null, 2));
                }}
              >
                Copy Offline JSON
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowAllPlatforms(true)}
              >
                Get TV Apps
              </Button>
            </Cluster>
          </div>
        </SurfaceCard>
      </div>

      {/* Rename Device BottomSheet */}
      <BottomSheet
        open={Boolean(editingDevice)}
        onClose={() => setEditingDevice(null)}
        title="Rename Device"
        subtitle="Use a clear label like Personal Phone or Masjid Al-Noor TV"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="secondary" onClick={() => setEditingDevice(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void handleSaveAlias()}>
              Save Name
            </Button>
          </div>
        }
      >
        <FormField label="Device Name" htmlFor="device-alias-input" charCount={aliasDraft.length} maxLength={60}>
          <Input
            id="device-alias-input"
            value={aliasDraft}
            maxLength={60}
            onChange={(e) => setAliasDraft(e.target.value)}
            placeholder="e.g., Pixel 9 Pro"
          />
        </FormField>
      </BottomSheet>

      {/* Per-Category Sync Controls BottomSheet */}
      <BottomSheet
        open={Boolean(configuringDevice)}
        onClose={() => setConfiguringDevice(null)}
        title={configuringDevice ? `Sync Scope · ${configuringDevice.deviceName}` : 'Sync Scope'}
        subtitle="Choose which worship & reading data categories sync on this device"
        footer={
          <Button
            variant="primary"
            fullWidth
            onClick={() => setConfiguringDevice(null)}
          >
            Done
          </Button>
        }
      >
        {configuringDevice && (
          <RowList framed>
            {SYNC_CATEGORY_META.map((cat) => {
              const isTv =
                configuringDevice.platformTier === 'android_tv' ||
                configuringDevice.platformTier === 'apple_tv';
              const lockedOff =
                isTv &&
                (cat.key === 'tasbeehAndAdhkar' ||
                  cat.key === 'salahAndFastingLogs' ||
                  cat.key === 'quranPosition' ||
                  cat.key === 'hifzAndBookmarks');
              return (
                <SettingToggleRow
                  key={cat.key}
                  label={cat.title}
                  description={
                    lockedOff
                      ? 'Locked off for shared TV privacy'
                      : cat.description
                  }
                  checked={lockedOff ? false : configuringDevice.syncCategories[cat.key]}
                  disabled={lockedOff}
                  onToggle={() => void handleToggleCategory(configuringDevice, cat.key)}
                />
              );
            })}
          </RowList>
        )}
      </BottomSheet>

      {/* Unlink Confirmation BottomSheet */}
      <BottomSheet
        open={Boolean(unlinkingDevice)}
        onClose={() => setUnlinkingDevice(null)}
        title="Unlink Device?"
        subtitle={unlinkingDevice?.deviceName}
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="secondary" onClick={() => setUnlinkingDevice(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleConfirmUnlink()}
            >
              Unlink Device
            </Button>
          </div>
        }
      >
        <p className="text-sm text-ink-muted leading-relaxed">
          Cloud sync will stop for this device. Your offline Quran, bookmarks, and worship logs
          remain safely stored on the device itself.
        </p>
      </BottomSheet>

      {/* TV / Masjid Pairing BottomSheet */}
      <BottomSheet
        open={showTvWizard}
        onClose={() => {
          if (!tvBusy) setShowTvWizard(false);
        }}
        title="Pair a TV or Masjid Display"
        subtitle="TVs always run standalone offline; pairing optionally shares your City & Masjid Iqamah board"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="secondary"
              onClick={() => setShowTvWizard(false)}
              disabled={tvBusy}
            >
              Close
            </Button>
            <Button
              variant="primary"
              disabled={tvBusy || tvPairCode.trim().length < 6 || !user}
              onClick={() => void handleClaimTvPair()}
            >
              {tvBusy ? 'Pairing…' : 'Pair Display'}
            </Button>
          </div>
        }
      >
        <Stack gap="md">
          <div className="p-3 rounded-[var(--ds-radius-inset)] bg-subtle border border-hairline type-meta">
            Personal Salah logs, Hifz cards, reflection notes, and Zakat entries are{' '}
            <strong className="text-ink">never</strong> sent to shared TVs.
          </div>
          {!user && (
            <AlertBanner tone="warning">
              Sign in with your verified account to pair a TV display. Standalone TV mode needs no
              sign-in.
            </AlertBanner>
          )}
          <FormField label="6-Character TV Pairing Code" htmlFor="tv-pair-code-input">
            <Input
              id="tv-pair-code-input"
              value={tvPairCode}
              maxLength={8}
              onChange={(e) => setTvPairCode(e.target.value.toUpperCase())}
              placeholder="e.g., 4K9M2P"
              className="font-mono uppercase tracking-widest tabular-nums"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={tvDisplayMode === 'household' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setTvDisplayMode('household');
                if (tvDisplayTitle === 'Masjid Display') setTvDisplayTitle('Home Sanctuary');
              }}
            >
              Household Mode
            </Button>
            <Button
              variant={tvDisplayMode === 'masjid' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setTvDisplayMode('masjid');
                if (tvDisplayTitle === 'Home Sanctuary') setTvDisplayTitle('Masjid Display');
              }}
            >
              Masjid Board
            </Button>
          </div>
          <FormField label="Display Name" htmlFor="tv-display-title-input">
            <Input
              id="tv-display-title-input"
              value={tvDisplayTitle}
              maxLength={80}
              onChange={(e) => setTvDisplayTitle(e.target.value)}
              placeholder={tvDisplayMode === 'masjid' ? 'Masjid Al-Noor' : 'Living Room TV'}
            />
          </FormField>
          {tvDisplayMode === 'masjid' && (
            <FormField
              label="Masjid Notice"
              htmlFor="tv-masjid-notice-input"
              optional
              charCount={tvMasjidNotice.length}
              maxLength={240}
            >
              <Input
                id="tv-masjid-notice-input"
                value={tvMasjidNotice}
                maxLength={240}
                onChange={(e) => setTvMasjidNotice(e.target.value)}
                placeholder="Jumu'ah Khutbah at 1:15 PM · Please silence phones"
              />
            </FormField>
          )}
        </Stack>
      </BottomSheet>

      <PlatformsDownloadSheet open={showAllPlatforms} onClose={() => setShowAllPlatforms(false)} />
    </Stack>
  );
};
