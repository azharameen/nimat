import React from 'react';
import { Check } from '@phosphor-icons/react';
import { RECITERS, TRANSLATION_EDITIONS } from '../../data/surahs';
import { QURAN_LAYOUT_OPTIONS } from '../../services/readingHelpers';
import type {
  ReadingScript,
  ReciterId,
  ThemeMode,
  UserPreferences,
} from '../../types/app';
import {
  AtmosphereThemePicker,
  BottomSheet,
  Button,
  SegmentedTabs,
  SettingToggleRow,
} from '../ui';

const SCRIPT_OPTIONS: ReadonlyArray<{ id: ReadingScript; label: string }> = [
  { id: 'uthmani', label: 'Uthmani' },
  { id: 'tajweed', label: 'Tajweed' },
  { id: 'indopak', label: 'IndoPak' },
];

export const DisplaySettingsDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  preferences: UserPreferences;
  wordAudioFeatureEnabled?: boolean;
  wordByWordEnabled?: boolean;
  autoNightStatusNote?: string | null;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onSetTheme: (theme: ThemeMode) => void;
}> = ({
  open,
  onClose,
  preferences,
  wordAudioFeatureEnabled = true,
  wordByWordEnabled = true,
  autoNightStatusNote = null,
  onUpdatePreferences,
  onSetTheme,
}) => {
  const arabicFontClass = preferences.script === 'indopak' ? 'font-indopak' : 'font-uthmani';
  const selectedIds = preferences.translationIds?.length ? preferences.translationIds : [20];
  const layoutOptions = wordByWordEnabled
    ? QURAN_LAYOUT_OPTIONS
    : QURAN_LAYOUT_OPTIONS.filter((opt) => opt.id !== 'wordByWord');
  const effectiveLayout =
    !wordByWordEnabled && preferences.layout === 'wordByWord'
      ? 'verseByVerse'
      : preferences.layout;

  const handleToggleTranslation = (id: number) => {
    if (selectedIds.includes(id)) {
      if (selectedIds.length === 1) return; // Always keep at least one active translation
      onUpdatePreferences({ translationIds: selectedIds.filter((x) => x !== id) });
    } else {
      if (selectedIds.length >= 3) {
        onUpdatePreferences({ translationIds: [...selectedIds.slice(1), id] });
      } else {
        onUpdatePreferences({ translationIds: [...selectedIds, id] });
      }
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      desktopVariant="drawer"
      maxWidthClass="md:max-w-md"
      title="Display & Audio"
      subtitle="Script, translations, typography, and recitation"
      footer={
        <Button variant="primary" fullWidth onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="space-y-4">
        {/* Reading Theme */}
        <div>
          <p className="text-xs font-medium text-ink-muted mb-2">Reading Theme</p>
          <AtmosphereThemePicker
            value={preferences.theme}
            onChange={onSetTheme}
            compact
            statusNote={autoNightStatusNote}
          />
        </div>



        {/* Reading Layout Selector (Filtered by Admin Word-by-Word Flag) */}
        <div>
          <p className="text-xs font-medium text-ink-muted mb-2">Reading Layout</p>
          <SegmentedTabs
            ariaLabel="Quran reading layout"
            options={layoutOptions}
            value={effectiveLayout}
            onChange={(layout) => onUpdatePreferences({ layout })}
            fullWidth
          />
        </div>

        {/* Script Selector (Uthmani / Tajweed / IndoPak) */}
        <div>
          <p className="text-xs font-medium text-ink-muted mb-2">Quranic Script</p>
          <SegmentedTabs
            ariaLabel="Quranic script"
            options={SCRIPT_OPTIONS}
            value={preferences.script}
            onChange={(script) => onUpdatePreferences({ script })}
            fullWidth
          />
        </div>

        {/* Independent Arabic & Translation Font Sliders */}
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="sheet-arabic-size" className="font-medium text-ink-muted">
                Arabic Script Size{' '}
                <span className="text-[10px] text-accent">
                  {preferences.elderComfort ? '(Elder Comfort min 34px)' : '(Default: 30px)'}
                </span>
              </label>
              <div className="flex items-center gap-2">
                {preferences.arabicFontSize !== 30 && (
                  <button
                    type="button"
                    onClick={() => onUpdatePreferences({ arabicFontSize: 30 })}
                    className="text-[11px] font-semibold text-accent hover:underline"
                  >
                    Reset to 30px
                  </button>
                )}
                <span className="font-semibold tabular-nums text-ink">
                  {preferences.elderComfort
                    ? Math.max(preferences.arabicFontSize, 34)
                    : preferences.arabicFontSize}
                  px
                </span>
              </div>
            </div>
            <input
              id="sheet-arabic-size"
              type="range"
              min={24}
              max={46}
              step={2}
              value={preferences.arabicFontSize}
              onChange={(e) => onUpdatePreferences({ arabicFontSize: Number(e.target.value) })}
              className="w-full h-2 accent-accent"
            />
            <p
              dir="rtl"
              className={`mt-2.5 p-3 rounded-[var(--ds-radius-control)] bg-subtle text-right ${arabicFontClass} text-ink`}
              style={{
                fontSize: `${preferences.elderComfort ? Math.max(preferences.arabicFontSize, 34) : preferences.arabicFontSize}px`,
              }}
            >
              بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="sheet-trans-size" className="font-medium text-ink-muted">
                Translation Size
                {preferences.elderComfort && (
                  <span className="text-[10px] text-accent"> (Elder min 17px)</span>
                )}
              </label>
              <span className="font-semibold tabular-nums text-ink">
                {preferences.elderComfort
                  ? Math.max(preferences.translationFontSize, 17)
                  : preferences.translationFontSize}
                px
              </span>
            </div>
            <input
              id="sheet-trans-size"
              type="range"
              min={14}
              max={22}
              step={1}
              value={preferences.translationFontSize}
              onChange={(e) =>
                onUpdatePreferences({ translationFontSize: Number(e.target.value) })
              }
              className="w-full h-2 accent-accent"
            />
          </div>
        </div>

        {/* Curated Multi-Translation Picker (up to 3 simultaneous) */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-medium text-ink-muted">Translations (Compare up to 3)</p>
            <span className="text-[11px] font-semibold text-accent tabular-nums">
              {selectedIds.length} / 3 active
            </span>
          </div>
          <div className="space-y-1.5">
            {TRANSLATION_EDITIONS.map((ed) => {
              const active = selectedIds.includes(ed.id);
              return (
                <button
                  key={ed.id}
                  type="button"
                  onClick={() => handleToggleTranslation(ed.id)}
                  className={`w-full min-h-[46px] px-3.5 py-2 rounded-[var(--ds-radius-control)] border text-left flex items-center justify-between gap-3 transition-colors ${
                    active
                      ? 'bg-accent/10 border-accent/40 text-ink'
                      : 'bg-surface border-hairline hover:border-hairline-strong text-ink-muted hover:text-ink'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink truncate">{ed.name}</p>
                    <p className="text-[11px] text-ink-muted truncate">
                      {ed.language} · {ed.author}
                    </p>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-[var(--ds-radius-inset)] border flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-accent border-transparent text-accent-ink'
                        : 'border-hairline-strong'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" weight="bold" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Reading & Audio Toggles — Divided Flat Rows */}
        <div className="pt-2 border-t border-hairline">
          <p className="text-xs font-medium text-ink-muted mb-1">Reading &amp; Audio Features</p>
          <div className="divide-y divide-hairline">
            <SettingToggleRow
              label="Word Pronunciation on Tap"
              description={
                wordAudioFeatureEnabled
                  ? 'Play individual Arabic word audio when tapping any word'
                  : 'Temporarily paused by the site administrator'
              }
              checked={wordAudioFeatureEnabled && preferences.wordAudioOnTap}
              disabled={!wordAudioFeatureEnabled}
              onToggle={() => onUpdatePreferences({ wordAudioOnTap: !preferences.wordAudioOnTap })}
            />
            <SettingToggleRow
              label="Show Translation"
              description="Display English translation beneath Arabic verses"
              checked={preferences.showTranslation}
              onToggle={() =>
                onUpdatePreferences({ showTranslation: !preferences.showTranslation })
              }
            />
            <SettingToggleRow
              label="Show Transliteration"
              description="Display phonetic pronunciation guide above translation"
              checked={preferences.showTransliteration}
              onToggle={() =>
                onUpdatePreferences({ showTransliteration: !preferences.showTransliteration })
              }
            />
            <SettingToggleRow
              label="Auto-Night at Maghrib"
              description="Shift light themes to Night Sanctuary between Maghrib and Fajr"
              checked={Boolean(preferences.autoNightMode)}
              onToggle={() => onUpdatePreferences({ autoNightMode: !preferences.autoNightMode })}
            />
            <SettingToggleRow
              label="Elder Readability Comfort"
              description="Raise minimum script & translation size, spacing, and contrast"
              checked={Boolean(preferences.elderComfort)}
              onToggle={() => onUpdatePreferences({ elderComfort: !preferences.elderComfort })}
            />
            <SettingToggleRow
              label="Auto-Scroll While Reciting"
              description="Keep the currently playing Ayah centered in view"
              checked={preferences.autoScrollAudio}
              onToggle={() => onUpdatePreferences({ autoScrollAudio: !preferences.autoScrollAudio })}
            />
            {preferences.layout === 'mushaf' && (
              <SettingToggleRow
                label="Translation Below Mushaf"
                description="Show verse-by-verse translation beneath each Mushaf page"
                checked={preferences.showTranslationInMushaf}
                onToggle={() =>
                  onUpdatePreferences({
                    showTranslationInMushaf: !preferences.showTranslationInMushaf,
                  })
                }
              />
            )}
          </div>
        </div>

        {/* Reciter Picker */}
        <div>
          <label htmlFor="sheet-reciter" className="block text-xs font-medium text-ink-muted mb-2">
            Audio Reciter
          </label>
          <select
            id="sheet-reciter"
            value={preferences.reciter}
            onChange={(e) => onUpdatePreferences({ reciter: e.target.value as ReciterId })}
            className="w-full min-h-[44px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-3.5 py-2.5 text-sm text-ink"
          >
            {RECITERS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} — {r.style}
              </option>
            ))}
          </select>
        </div>
      </div>
    </BottomSheet>
  );
};
