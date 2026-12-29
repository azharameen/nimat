import React, { useEffect, useState } from 'react';
import {
  CheckCircle,
  Clock,
  Crosshair,
  MapPin,
  Minus,
  Plus,
  UserCircle,
} from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import { clampHijriOffset } from '../../services/hijriCalendar';
import { PRAYER_METHODS } from '../../services/prayerService';
import {
  DAILY_GOAL_UNIT_OPTIONS,
  getDailyGoalPresets,
  getDefaultDailyGoalTarget,
} from '../../services/readingHelpers';
import type { AsrMadhab, PrayerMethodKey } from '../../types/app';
import {
  DEFAULT_PERSONAL_PROFILE,
  PERSONAL_PROFILE_NAME_MAX_LEN,
  sanitizePersonalProfile,
  sanitizePreferredName,
} from '../../utils/syncStateSanitizers';
import {
  Button,
  Cluster,
  FilterChip,
  FormField,
  FormGrid,
  Input,
  SectionHeading,
  SegmentedTabs,
  Select,
  SurfaceCard,
  TimePicker,
} from '../ui';

export interface PersonalizationProfileSectionProps {
  sectionId?: string;
}

export const PersonalizationProfileSection: React.FC<PersonalizationProfileSectionProps> = ({
  sectionId = 'personalization-profile',
}) => {
  const {
    state,
    user,
    locationLocating,
    detectGpsLocation,
    openLocationPicker,
    updatePreferences,
    showToast,
  } = useApp();

  const prefs = state.preferences;
  const profile = sanitizePersonalProfile(prefs.personalProfile);
  const [nameDraft, setNameDraft] = useState(profile.preferredName);

  useEffect(() => {
    setNameDraft(profile.preferredName);
  }, [profile.preferredName]);

  const patchProfile = (
    patch: Partial<typeof DEFAULT_PERSONAL_PROFILE>,
    toastMessage?: string,
  ) => {
    const nextProfile = sanitizePersonalProfile({
      ...profile,
      ...patch,
      updatedAt: Date.now(),
    });
    updatePreferences({ personalProfile: nextProfile });
    if (toastMessage) showToast(toastMessage);
  };

  const commitNameDraft = (showConfirmation = false) => {
    const cleaned = sanitizePreferredName(nameDraft);
    setNameDraft(cleaned);
    if (cleaned === profile.preferredName) return;
    patchProfile(
      { preferredName: cleaned },
      showConfirmation ? (cleaned ? `Greeting updated to ${cleaned}` : 'Greeting reset to default') : undefined,
    );
  };

  const handleFinishSetup = () => {
    const cleaned = sanitizePreferredName(nameDraft);
    setNameDraft(cleaned);
    patchProfile(
      {
        preferredName: cleaned,
        setupCompletedAt: Date.now(),
      },
      'Your personal profile is saved and active across Nimat',
    );
  };

  const hijriOffset = clampHijriOffset(prefs.hijriOffsetDays);
  const isSetupDone = profile.setupCompletedAt > 0;

  const readyCount =
    (profile.preferredName ? 1 : 0) +
    (profile.wakeTime && profile.sleepTime ? 1 : 0) +
    (prefs.locationConfirmed ? 1 : 0) +
    (prefs.dailyGoalTarget > 0 ? 1 : 0);

  const accountFirstName = user?.displayName ? user.displayName.split(' ')[0] : '';

  return (
    <section id={sectionId} className="space-y-2 scroll-mt-20">
      <SectionHeading
        title="Personalization & Profile"
        subtitle={
          isSetupDone
            ? `Active across Home, Worship, and Hub · ${readyCount} of 4 personalized`
            : `Set once to tailor your live companion everywhere · ${readyCount} of 4 set`
        }
      />

      <SurfaceCard padding="md" className="space-y-5">
        {/* 1. About You */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-ink">
            <UserCircle className="w-4 h-4 text-accent shrink-0" weight="duotone" />
            <h3 className="text-sm font-semibold">About You</h3>
          </div>
          <FormField
            label="Preferred Greeting Name"
            htmlFor="nimat-profile-preferred-name"
            hint={
              accountFirstName
                ? `Leave blank to use "${accountFirstName}" from your signed-in account.`
                : 'Optional · Used in your calm greeting on Home.'
            }
          >
            <Input
              id="nimat-profile-preferred-name"
              surface="canvas"
              type="text"
              maxLength={PERSONAL_PROFILE_NAME_MAX_LEN}
              value={nameDraft}
              placeholder={accountFirstName || 'e.g. Amina, Tariq, Brother Yusuf'}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={() => commitNameDraft(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
            />
          </FormField>
        </div>

        {/* 2. Daily Wake & Sleep Routine */}
        <div className="pt-4 border-t border-hairline space-y-3">
          <div className="flex items-center gap-2 text-ink">
            <Clock className="w-4 h-4 text-accent shrink-0" weight="duotone" />
            <h3 className="text-sm font-semibold">Daily Rhythm</h3>
          </div>
          <FormGrid columns={2}>
            <FormField label="Typical Wake Time" htmlFor="nimat-profile-wake-time">
              <TimePicker
                id="nimat-profile-wake-time"
                surface="canvas"
                value={profile.wakeTime}
                sheetTitle="Typical Wake Time"
                onChange={(wakeTime) => patchProfile({ wakeTime }, `Wake time set to ${wakeTime}`)}
              />
            </FormField>
            <FormField label="Typical Sleep Time" htmlFor="nimat-profile-sleep-time">
              <TimePicker
                id="nimat-profile-sleep-time"
                surface="canvas"
                value={profile.sleepTime}
                sheetTitle="Typical Sleep Time"
                onChange={(sleepTime) =>
                  patchProfile({ sleepTime }, `Sleep time set to ${sleepTime}`)
                }
              />
            </FormField>
          </FormGrid>
          <p className="type-micro text-ink-muted leading-relaxed">
            Guides your morning Adhkar, hydration nudges, midday rest, evening wind-down, and
            late-night rollover to tomorrow&apos;s Fajr in the Live Companion.
          </p>
        </div>

        {/* 3. Location, Prayer Calculation & Fiqh School */}
        <div className="pt-4 border-t border-hairline space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-ink">
                <MapPin className="w-4 h-4 text-accent shrink-0" weight="duotone" />
                <h3 className="text-sm font-semibold">Location &amp; Fiqh Preferences</h3>
              </div>
              <p className="mt-0.5 type-micro text-ink-muted truncate">
                {prefs.location.name}, {prefs.location.country}
                {prefs.locationConfirmed ? ' · Confirmed' : ' · Default city'}
              </p>
            </div>
            <Cluster gap="xs" className="shrink-0">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void detectGpsLocation()}
                disabled={locationLocating}
              >
                <Crosshair className="w-4 h-4" />
                <span>{locationLocating ? 'Locating…' : 'Use GPS'}</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  openLocationPicker('Choose your city for local prayer times, Qibla, and Hijri dates.')
                }
              >
                <MapPin className="w-4 h-4" />
                <span>Choose City</span>
              </Button>
            </Cluster>
          </div>

          <FormGrid columns={2}>
            <FormField label="Prayer Calculation Method" htmlFor="nimat-profile-prayer-method">
              <Select
                id="nimat-profile-prayer-method"
                surface="canvas"
                value={prefs.prayerMethod}
                onChange={(e) => {
                  const prayerMethod = e.target.value as PrayerMethodKey;
                  updatePreferences({ prayerMethod });
                  showToast('Prayer calculation method updated');
                }}
              >
                {PRAYER_METHODS.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label} ({m.region})
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="School / Asr Method">
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'shafi', label: 'Majority' },
                    { id: 'hanafi', label: 'Hanafi' },
                  ] as Array<{ id: AsrMadhab; label: string }>
                ).map((m) => (
                  <FilterChip
                    key={m.id}
                    active={prefs.asrMadhab === m.id}
                    onClick={() => {
                      updatePreferences({ asrMadhab: m.id });
                      showToast(
                        m.id === 'hanafi'
                          ? 'Switched to Hanafi guidance & Asr timing'
                          : 'Switched to Majority guidance & Asr timing',
                      );
                    }}
                  >
                    {m.label}
                  </FilterChip>
                ))}
              </div>
            </FormField>
          </FormGrid>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink">Hijri Moon-Sighting Adjustment</p>
              <p className="type-micro text-ink-muted">
                Match your local masjid announcement (−2 to +2 days).
              </p>
            </div>
            <div className="flex items-center gap-1 border border-hairline rounded-[var(--ds-radius-control)] bg-canvas px-1.5 py-0.5 shrink-0">
              <button
                type="button"
                aria-label="Decrease Hijri offset"
                disabled={hijriOffset <= -2}
                onClick={() => {
                  const next = clampHijriOffset(hijriOffset - 1);
                  updatePreferences({ hijriOffsetDays: next });
                  showToast(`Hijri adjustment set to ${next >= 0 ? `+${next}` : next} day(s)`);
                }}
                className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center text-ink disabled:opacity-35"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-semibold tabular-nums min-w-[36px] text-center text-ink">
                {hijriOffset >= 0 ? `+${hijriOffset}` : hijriOffset}d
              </span>
              <button
                type="button"
                aria-label="Increase Hijri offset"
                disabled={hijriOffset >= 2}
                onClick={() => {
                  const next = clampHijriOffset(hijriOffset + 1);
                  updatePreferences({ hijriOffsetDays: next });
                  showToast(`Hijri adjustment set to ${next >= 0 ? `+${next}` : next} day(s)`);
                }}
                className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center text-ink disabled:opacity-35"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* 4. Worship Goals */}
        <div className="pt-4 border-t border-hairline space-y-3.5">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-ink">Worship &amp; Reading Goals</h3>
            <p className="mt-0.5 type-micro text-ink-muted">
              Sets your daily Quran target and Khatam pace across Home and Hub.
            </p>
          </div>

          <SegmentedTabs
            ariaLabel="Daily reading goal unit"
            options={DAILY_GOAL_UNIT_OPTIONS}
            value={prefs.dailyGoalUnit}
            onChange={(unit) => {
              updatePreferences({
                dailyGoalUnit: unit,
                dailyGoalTarget: getDefaultDailyGoalTarget(unit),
              });
              showToast(`Daily reading unit set to ${unit}`);
            }}
          />

          <div className="space-y-2">
            <p className="type-micro text-ink-muted">Daily Target</p>
            <div className="flex items-center flex-wrap gap-1.5">
              {getDailyGoalPresets(prefs.dailyGoalUnit).map((val) => (
                <FilterChip
                  key={val}
                  size="sm"
                  active={prefs.dailyGoalTarget === val}
                  onClick={() => {
                    updatePreferences({ dailyGoalTarget: val });
                    showToast(`Daily goal set to ${val} ${prefs.dailyGoalUnit}`);
                  }}
                  className="tabular-nums"
                >
                  {val} {prefs.dailyGoalUnit}
                </FilterChip>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="type-micro text-ink-muted">Khatam Completion Cycle (30 Juz · 604 Pages)</p>
            <div className="flex items-center flex-wrap gap-1.5">
              {[30, 60, 90, 180].map((days) => (
                <FilterChip
                  key={days}
                  size="sm"
                  active={prefs.khatamTargetDays === days}
                  onClick={() => {
                    updatePreferences({ khatamTargetDays: days });
                    showToast(`Khatam cycle set to ${days} days`);
                  }}
                  className="tabular-nums"
                >
                  {days} days
                </FilterChip>
              ))}
            </div>
          </div>
        </div>

        {/* Save & Complete Bar */}
        <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="type-micro text-ink-muted">
            {isSetupDone
              ? 'Changes save automatically and sync across your signed-in devices.'
              : 'All fields save automatically as you edit them.'}
          </p>
          <Button
            variant={isSetupDone ? 'secondary' : 'primary'}
            size="md"
            onClick={handleFinishSetup}
          >
            <CheckCircle className="w-4 h-4" weight={isSetupDone ? 'fill' : 'duotone'} />
            <span>{isSetupDone ? 'Profile Saved' : 'Complete Setup'}</span>
          </Button>
        </div>
      </SurfaceCard>
    </section>
  );
};
