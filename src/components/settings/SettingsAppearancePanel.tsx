import React from 'react';
import { MoonStars, TextAa } from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import {
  AtmosphereThemePicker,
  RowList,
  SectionHeading,
  SettingToggleRow,
  SurfaceCard,
} from '../ui';

export const SettingsAppearancePanel: React.FC = () => {
  const {
    state,
    setTheme,
    updatePreferences,
    isAutoNightActive,
    autoNightUntilLabel,
    showToast,
  } = useApp();

  const currentTheme = state.preferences.theme;

  const autoNightStatusNote =
    isAutoNightActive && autoNightUntilLabel
      ? `Auto-Night active until Fajr (${autoNightUntilLabel})`
      : state.preferences.autoNightMode && autoNightUntilLabel
        ? `Daylight theme active until Maghrib (${autoNightUntilLabel})`
        : null;

  return (
    <div className="space-y-6">
      {/* 1. Reading Atmosphere Theme */}
      <div className="space-y-2.5">
        <SectionHeading
          title="Reading Atmosphere"
          subtitle="Choose a calm sacred palette crafted for Quranic text, worship, and study."
        />
        <SurfaceCard padding="md" className="space-y-3">
          <AtmosphereThemePicker
            value={currentTheme}
            onChange={setTheme}
            statusNote={autoNightStatusNote}
          />
        </SurfaceCard>
      </div>

      {/* 2. Eye-Comfort & Accessibility Helpers */}
      <div className="space-y-2.5">
        <SectionHeading
          title="Eye-Comfort &amp; Accessibility"
          subtitle="Automatic circadian switching and enhanced readability for all ages."
        />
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
    </div>
  );
};
