import React from 'react';
import { Bell, SpeakerHigh } from '@phosphor-icons/react';
import {
  disableNotificationsAndPush,
  enableNotificationsAndPush,
  getPushSupportState,
} from '../../services/messagingService';
import type { PushRegistrationState, UserPreferences } from '../../types/app';
import type { ShowToastOptions } from '../../context/ToastContext';
import { ReminderCategoriesCard } from '../worship/ReminderCategoriesCard';
import { FilterChip, SettingToggleRow, SurfaceCard, Switch } from '../ui';

export interface HubRemindersSectionProps {
  userUid: string | null;
  preferences: UserPreferences;
  pushState: PushRegistrationState | null;
  reminderBusy: boolean;
  onSetReminderBusy: (busy: boolean) => void;
  onSetPushState: (next: PushRegistrationState) => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onShowToast: (toast: string | ShowToastOptions) => void;
}

export const HubRemindersSection: React.FC<HubRemindersSectionProps> = ({
  userUid,
  preferences,
  pushState,
  reminderBusy,
  onSetReminderBusy,
  onSetPushState,
  onUpdatePreferences,
  onShowToast,
}) => (
  <div className="space-y-4">
    <SurfaceCard padding="md" className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-ink">Master Alert Controls</h2>
        <p className="text-xs text-ink-muted mt-0.5">
          Single source of truth for Prayer alerts, Hifz review reminders, chimes, and optional Islamic categories.
        </p>
      </div>

      <SettingToggleRow
        leading={<Bell className="w-4 h-4 text-accent" weight="duotone" />}
        label="Prayer & Hifz Notifications"
        description={
          pushState?.permission === 'denied'
            ? 'Browser notifications are blocked in your device or site settings.'
            : pushState?.vapidConfigured
              ? 'Push & local reminders before prayer and daily Hifz review.'
              : 'Local reminders before prayer and daily Hifz review.'
        }
        checked={preferences.notificationsEnabled}
        disabled={reminderBusy || pushState?.supported === false}
        onToggle={async () => {
          onSetReminderBusy(true);
          try {
            if (!preferences.notificationsEnabled) {
              const res = await enableNotificationsAndPush(
                userUid,
                preferences,
                (title, body) =>
                  onShowToast({ title, description: body, variant: 'info', durationMs: 6000 }),
              );
              if (!res.granted) {
                onUpdatePreferences({ notificationsEnabled: false });
                onShowToast({
                  title: 'Notifications not enabled',
                  description: res.reason ?? 'Allow notifications in your browser site settings.',
                  variant: 'warning',
                });
              } else {
                onUpdatePreferences({ notificationsEnabled: true });
                onShowToast({
                  title: res.fcmRegistered
                    ? 'Push & local reminders enabled'
                    : 'Local prayer & Hifz reminders enabled',
                  variant: 'success',
                });
              }
            } else {
              await disableNotificationsAndPush(userUid);
              onUpdatePreferences({ notificationsEnabled: false });
              onShowToast('Reminders paused');
            }
            const refreshed = await getPushSupportState();
            onSetPushState(refreshed);
          } finally {
            onSetReminderBusy(false);
          }
        }}
      />

      <div className="pt-2 border-t border-hairline flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-ink-muted">Prayer reminder lead time</span>
        <div className="flex items-center gap-1.5">
          {([0, 10, 15] as const).map((mins) => (
            <FilterChip
              key={mins}
              size="sm"
              active={preferences.prayerReminderMinutes === mins}
              onClick={() => onUpdatePreferences({ prayerReminderMinutes: mins })}
              className="tabular-nums"
            >
              {mins === 0 ? 'At time' : `${mins}m early`}
            </FilterChip>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-hairline flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-ink">Daily Hifz review reminder</p>
          <p className="type-micro">
            Gentle nudge after 9:00 AM when Quran or Hadith cards are due.
          </p>
        </div>
        <Switch
          checked={preferences.hifzReminderEnabled}
          ariaLabel="Toggle daily Hifz review reminder"
          onChange={() =>
            onUpdatePreferences({
              hifzReminderEnabled: !preferences.hifzReminderEnabled,
            })
          }
        />
      </div>

      <div className="pt-2 border-t border-hairline flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <SpeakerHigh className="w-4 h-4 text-accent shrink-0" weight="duotone" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-ink">Gentle prayer entry chime</p>
            <p className="type-micro">
              Plays a soft two-tone chime while the app is open at prayer time.
            </p>
          </div>
        </div>
        <Switch
          checked={Boolean(preferences.prayerChimeEnabled)}
          ariaLabel="Toggle gentle prayer entry chime"
          onChange={() =>
            onUpdatePreferences({
              prayerChimeEnabled: !preferences.prayerChimeEnabled,
            })
          }
        />
      </div>
    </SurfaceCard>

    <ReminderCategoriesCard />
  </div>
);
