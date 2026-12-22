import React, { useState } from 'react';
import { Bell } from '@phosphor-icons/react';
import { useAppActions, useAppPreferences } from '../../context/AppContext';
import type { ReminderCategoryPrefs } from '../../types/app';
import {
  loadReminderCategoryPrefs,
  saveReminderCategoryPrefs,
} from '../../utils/islamicContentHelpers';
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
    key: 'jumuah',
    title: "Jumu'ah & Surah Al-Kahf",
    description: 'Gentle Friday reminder to recite Surah Al-Kahf and send abundant Salawat.',
  },
  {
    key: 'dailyAdhkar',
    title: 'Morning & Evening Adhkar',
    description: 'Optional gentle nudge for daily protection and remembrance.',
  },
  {
    key: 'historicalMilestones',
    title: 'Historical, Sahaba & Shuhada Dates',
    description: 'Off by default. Enable to receive reminders on verified historical milestones.',
  },
];

export const ReminderCategoriesCard: React.FC = () => {
  const { preferences } = useAppPreferences();
  const { showToast } = useAppActions();
  const [prefs, setPrefs] = useState<ReminderCategoryPrefs>(() => loadReminderCategoryPrefs());

  const handleToggle = (key: keyof ReminderCategoryPrefs) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    saveReminderCategoryPrefs(next);
    showToast(
      preferences.notificationsEnabled
        ? 'Updated reminder category preference'
        : 'Saved locally — enable Notifications in Settings to receive alerts',
    );
  };

  return (
    <SurfaceCard padding="md" className="space-y-3 min-w-0">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink flex items-center gap-1.5">
            <Bell className="w-4 h-4 text-accent" weight="duotone" />
            <span>Reminder Categories (On This Device)</span>
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Control which optional worship and calendar alerts trigger when notifications are on.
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
