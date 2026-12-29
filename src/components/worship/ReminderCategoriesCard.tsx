import React from 'react';
import { Bell } from '@phosphor-icons/react';
import { useAppActions, useAppPreferences } from '../../context/AppContext';
import type { ReminderCategoryPrefs } from '../../types/app';
import { saveReminderCategoryPrefs } from '../../utils/islamicContentHelpers';
import { sanitizeReminderCategories } from '../../utils/syncStateSanitizers';
import { SurfaceCard } from '../ui';

const REMINDER_ITEMS: ReadonlyArray<{
  key: keyof ReminderCategoryPrefs;
  title: string;
  description: string;
}> = [
  {
    key: 'sunnahFasts',
    title: 'Sunnah Fasts',
    description: 'White Days (13–15), Ashura, Arafah, Shawwal window & Mon/Thu reminders.',
  },
  {
    key: 'suhoorIftarVoluntary',
    title: 'Voluntary Suhoor & Iftar',
    description: '40m pre-Fajr Suhoor and Maghrib Iftar nudges on fast days.',
  },
  {
    key: 'jumuah',
    title: "Jumu'ah & Surah Al-Kahf",
    description: 'Friday morning reminder to recite Surah Al-Kahf and send abundant Salawat.',
  },
  {
    key: 'jumuahKahfAndHour',
    title: "Jumu'ah Hour of Acceptance",
    description: 'Final 45 minutes before Friday Maghrib for sincere personal Dua.',
  },
  {
    key: 'dailyAdhkar',
    title: 'Morning & Evening Adhkar',
    description: 'Gentle post-Fajr and post-Asr nudges for daily protection and remembrance.',
  },
  {
    key: 'tahajjud',
    title: 'Tahajjud (Last Third of Night)',
    description: 'Opt-in quiet alert when the blessed final third of the night begins.',
  },
  {
    key: 'bedtimeWindDown',
    title: 'Bedtime Wind-Down & Night Sunnah',
    description: '35m before your routine sleep time: dim screens, water seated, 3 Quls & Tasbeeh Fatimah.',
  },
  {
    key: 'quranDailyGoal',
    title: 'Daily Quran Goal Protection',
    description: 'Evening check-in to keep your daily Quran reading target steady.',
  },
  {
    key: 'allCalendarEvents',
    title: 'All Islamic & Custom Calendar Dates',
    description: 'Notify on every canonical and custom Hijri event you keep enabled.',
  },
  {
    key: 'historicalMilestones',
    title: 'Historical, Sahaba & Shuhada Dates',
    description: 'Off by default. Enable to receive reminders on verified historical dates.',
  },
];

export const ReminderCategoriesCard: React.FC = () => {
  const { preferences } = useAppPreferences();
  const { showToast, updatePreferences } = useAppActions();

  const prefs = sanitizeReminderCategories(preferences.reminderCategories);

  const handleToggle = (key: keyof ReminderCategoryPrefs) => {
    const next: ReminderCategoryPrefs = { ...prefs, [key]: !prefs[key] };
    saveReminderCategoryPrefs(next);
    updatePreferences({ reminderCategories: next });
    showToast(
      preferences.notificationsEnabled
        ? 'Updated reminder category preference'
        : 'Saved — enable Notifications above to receive alerts',
    );
  };

  return (
    <SurfaceCard padding="md" className="space-y-3 min-w-0">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink flex items-center gap-1.5">
            <Bell className="w-4 h-4 text-accent" weight="duotone" />
            <span>Optional Sunnah &amp; Calendar Categories</span>
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Synced across devices. Choose which recommended worship and Islamic calendar alerts trigger.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {REMINDER_ITEMS.map((item) => {
          const enabled = prefs[item.key];
          return (
            <button
              key={item.key}
              type="button"
              role="switch"
              aria-checked={enabled}
              onClick={() => handleToggle(item.key)}
              className={`min-h-[54px] text-left rounded-[var(--ds-radius-inset)] border px-3 py-2.5 flex items-start justify-between gap-3 transition-colors min-w-0 ${
                enabled
                  ? 'bg-accent/8 border-accent/35'
                  : 'bg-canvas border-hairline hover:border-hairline-strong'
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink">{item.title}</p>
                <p className="type-micro leading-snug mt-0.5">{item.description}</p>
              </div>
              <span
                className={`mt-0.5 type-micro text-inherit font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                  enabled ? 'bg-accent text-accent-ink' : 'bg-subtle text-ink-muted'
                }`}
              >
                {enabled ? 'On' : 'Off'}
              </span>
            </button>
          );
        })}
      </div>
    </SurfaceCard>
  );
};
