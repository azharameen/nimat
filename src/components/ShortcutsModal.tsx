import React from 'react';
import { Keyboard } from '@phosphor-icons/react';
import { useApp } from '../context/AppContext';
import { BottomSheet, Button } from './ui';

export interface ShortcutEntry {
  keys: string[];
  label: string;
  note?: string;
}

export interface ShortcutGroup {
  title: string;
  items: ShortcutEntry[];
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Navigation (5 Pillars)',
    items: [
      { keys: ['1'], label: 'Home', note: 'Daily Sanctuary, prayer countdown & sparks' },
      { keys: ['2'], label: 'Quran', note: 'Standalone Mushaf & Verse-by-Verse Reader' },
      { keys: ['3'], label: 'Hadith', note: 'Standalone Authentic Hadith Library' },
      { keys: ['4'], label: 'Worship', note: 'Prayer/Qibla, Duas/Dhikr/99 Names, Fasting/Zakat & Calendar' },
      { keys: ['5'], label: 'Hub', note: 'Overview grid: Study, Practice, Library & Alerts' },
      { keys: ['6'], label: 'Practice Guides (Fiqh)', note: 'Hub → Study (9 Multi-Madhhab guides)' },
      { keys: ['7'], label: 'AI Scholar (Islamic Q&A)', note: 'Standalone full-screen chat · Back or Esc returns' },
      { keys: ['8'], label: 'Recitation Tutor (Tajweed)', note: 'Hub → Practice' },
      { keys: ['9'], label: 'Memorization Studio (Hifz)', note: 'Hub → Practice (Quran & Hadith)' },
    ],
  },
  {
    title: 'Quick Actions & Layout',
    items: [
      { keys: ['⌘', 'K'], label: 'Quick Jump Search', note: 'Ctrl + K on Windows' },
      { keys: ['/'], label: 'Focus active search bar' },
      { keys: ['['], label: 'Collapse or expand desktop sidebar' },
      { keys: ['t'], label: 'Cycle reading theme', note: 'Mushaf · Parchment · Sepia · Sage · Elder · Kids · Night · OLED' },
      { keys: ['?'], label: 'Open or close keyboard shortcuts' },
    ],
  },
  {
    title: 'Quran Reader',
    items: [
      { keys: ['f'], label: 'Toggle Focus Reading Mode' },
      { keys: ['Space'], label: 'Play or pause recitation' },
      { keys: ['j', 'k'], label: 'Jump to next or previous Ayah' },
      { keys: ['p'], label: 'Open Pinned Verses compare tray' },
    ],
  },
  {
    title: 'Hifz Studio',
    items: [
      { keys: ['Space'], label: 'Play or pause audio loop' },
      { keys: ['m'], label: 'Cycle recall mode', note: 'Full · 1st Word · Blanks · Hidden' },
      { keys: ['a', 'h', 'g', 'e'], label: 'Rate recall', note: 'Again · Hard · Good · Easy' },
    ],
  },
  {
    title: 'Dialogs & Controls',
    items: [
      { keys: ['←', '→'], label: 'Move between segmented tabs' },
      { keys: ['Esc'], label: 'Close open sheet, modal, or clear search' },
    ],
  },
];

export const ShortcutsModal: React.FC = () => {
  const { shortcutsModalOpen, setShortcutsModalOpen } = useApp();

  return (
    <BottomSheet
      open={shortcutsModalOpen}
      onClose={() => setShortcutsModalOpen(false)}
      title="Keyboard Shortcuts"
      subtitle="Single-key shortcuts pause automatically while typing in inputs"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-ink-muted min-w-0">
            <Keyboard className="w-4 h-4 text-accent shrink-0" weight="duotone" />
            <span className="truncate">Press ? anytime outside text fields to toggle.</span>
          </div>
          <Button variant="primary" size="sm" onClick={() => setShortcutsModalOpen(false)}>
            Done
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {SHORTCUT_GROUPS.map((group) => (
          <section key={group.title} aria-label={group.title}>
            <h3 className="text-xs font-semibold text-ink-muted mb-2">{group.title}</h3>
            <div className="rounded-[var(--ds-radius-card)] border border-hairline bg-surface divide-y divide-hairline overflow-hidden">
              {group.items.map((entry) => (
                <div
                  key={entry.label}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-medium text-ink">{entry.label}</p>
                    {entry.note && (
                      <p className="text-[11px] text-ink-muted mt-0.5">{entry.note}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {entry.keys.map((keycap) => (
                      <kbd
                        key={keycap}
                        className="min-w-[26px] h-[26px] px-1.5 inline-flex items-center justify-center rounded-[var(--ds-radius-inset)] border border-hairline-strong bg-canvas text-[11px] font-mono font-semibold text-ink shadow-2xs"
                      >
                        {keycap}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </BottomSheet>
  );
};
