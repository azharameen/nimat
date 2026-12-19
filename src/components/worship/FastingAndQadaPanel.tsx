import React, { useMemo, useState } from 'react';
import { ArrowRight, CalendarCheck, Check, Minus, Plus, Trash, WarningCircle } from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import { clampHijriOffset, getHijriDate } from '../../services/hijriCalendar';
import { getCityDateKey, resolveLocationTimeZone } from '../../services/prayerService';
import { DEFAULT_QADA_COUNTS } from '../../services/syncRepository';
import type { FastingCategory, QadaKey } from '../../types/app';
import {
  getForbiddenFastingNotice,
  setPendingGuideTarget,
} from '../../utils/islamicContentHelpers';
import { Button, Input, SurfaceCard } from '../ui';

const FASTING_CATEGORIES: ReadonlyArray<{ id: FastingCategory; label: string }> = [
  { id: 'ramadan', label: 'Ramadan' },
  { id: 'mon_thu', label: 'Mon / Thu' },
  { id: 'white_days', label: 'White Days (13–15)' },
  { id: 'qada', label: 'Qada Makeup' },
  { id: 'voluntary', label: 'Voluntary' },
];

const QADA_ITEMS: ReadonlyArray<{ key: QadaKey; label: string; arabic: string }> = [
  { key: 'fajr', label: 'Fajr', arabic: 'الفجر' },
  { key: 'dhuhr', label: 'Dhuhr', arabic: 'الظهر' },
  { key: 'asr', label: 'Asr', arabic: 'العصر' },
  { key: 'maghrib', label: 'Maghrib', arabic: 'المغرب' },
  { key: 'isha', label: 'Isha', arabic: 'العشاء' },
  { key: 'fasts', label: 'Missed Fasts', arabic: 'الصيام' },
];

export const FastingAndQadaPanel: React.FC<{ now: Date }> = ({ now }) => {
  const { state, user, toggleFastingDay, adjustQadaCount, openLearnSection, showToast } = useApp();

  const activeTimeZone = resolveLocationTimeZone(state.preferences.location);
  const hijriOffset = clampHijriOffset(state.preferences.hijriOffsetDays);
  const todayKey = getCityDateKey(now, activeTimeZone);

  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [selectedCategory, setSelectedCategory] = useState<FastingCategory>('mon_thu');
  const [fastNote, setFastNote] = useState('');

  const selectedForbiddenNotice = useMemo(() => {
    const parsed = new Date(`${selectedDate}T12:00:00Z`);
    if (Number.isNaN(parsed.getTime())) return null;
    const h = getHijriDate(parsed, activeTimeZone, hijriOffset);
    return getForbiddenFastingNotice(h.month, h.day);
  }, [selectedDate, activeTimeZone, hijriOffset]);

  const fastingEntries = useMemo(() => {
    const map = state.progress.fastingLog ?? {};
    return Object.values(map).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [state.progress.fastingLog]);

  const qadaCounts = useMemo(
    () => ({ ...DEFAULT_QADA_COUNTS, ...(state.progress.qadaCounts ?? {}) }),
    [state.progress.qadaCounts],
  );

  const totalQadaPrayers =
    qadaCounts.fajr + qadaCounts.dhuhr + qadaCounts.asr + qadaCounts.maghrib + qadaCounts.isha;

  const isSelectedLogged = Boolean(state.progress.fastingLog?.[selectedDate]);

  const handleLogFast = () => {
    toggleFastingDay(selectedDate, selectedCategory, fastNote);
    setFastNote('');
    showToast(
      isSelectedLogged
        ? `Updated fast log for ${selectedDate}`
        : `Logged fast for ${selectedDate}`,
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Fasting Logger */}
      <SurfaceCard padding="md" className="lg:col-span-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-accent font-medium flex items-center gap-1.5">
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>{user ? 'Synced across your devices' : 'Saved on this device'}</span>
            </p>
            <h2 className="mt-0.5 type-heading font-semibold text-ink">Fasting Log</h2>
            <p className="text-xs text-ink-muted tabular-nums">
              {fastingEntries.length} logged fast{fastingEntries.length === 1 ? '' : 's'} stored (latest 60)
            </p>
          </div>
          <Button
            variant={state.progress.fastingLog?.[todayKey] ? 'secondary' : 'primary'}
            size="sm"
            onClick={() => {
              toggleFastingDay(todayKey, selectedCategory);
              showToast(
                state.progress.fastingLog?.[todayKey]
                  ? 'Removed today from fasting log'
                  : 'Logged today’s fast',
              );
            }}
          >
            <Check className="w-4 h-4" />
            <span>{state.progress.fastingLog?.[todayKey] ? 'Today Logged' : 'Log Today'}</span>
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-hairline">
          <div>
            <label className="block text-[11px] font-medium text-ink-muted mb-1">Date</label>
            <Input
              type="date"
              surface="canvas"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-ink-muted mb-1">
              Optional Note
            </label>
            <Input
              type="text"
              maxLength={120}
              surface="canvas"
              value={fastNote}
              onChange={(e) => setFastNote(e.target.value)}
              placeholder="e.g., Shawwal Day 1"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-ink-muted">Fast Type</p>
          <div className="flex flex-wrap gap-1.5">
            {FASTING_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-[var(--ds-radius-control)] text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-accent text-accent-ink border-transparent'
                      : 'bg-canvas border-hairline text-ink-muted hover:text-ink'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {selectedForbiddenNotice && (
          <div className="rounded-[var(--ds-radius-inset)] border border-danger/30 bg-danger/8 px-3 py-2.5 flex items-start gap-2 text-xs text-ink-body">
            <WarningCircle className="w-4 h-4 text-danger shrink-0 mt-0.5" weight="fill" />
            <div className="space-y-0.5 min-w-0">
              <p className="font-semibold text-danger">{selectedForbiddenNotice.title}</p>
              <p className="leading-relaxed">{selectedForbiddenNotice.reason}</p>
              <p className="text-[11px] text-ink-muted">{selectedForbiddenNotice.source}</p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Button variant="primary" fullWidth onClick={handleLogFast}>
            {isSelectedLogged ? `Update ${selectedDate}` : `Save Fast for ${selectedDate}`}
          </Button>
          <button
            type="button"
            onClick={() => {
              setPendingGuideTarget('fasting');
              openLearnSection('guides');
            }}
            className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
          >
            <span>Open Fasting, Qada &amp; Fidyah Guide</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="pt-3 border-t border-hairline space-y-2">
          <p className="text-xs font-semibold text-ink">Recent Logged Fasts</p>
          {fastingEntries.length === 0 ? (
            <p className="text-xs text-ink-muted py-3">
              No fasts logged yet. Tap Log Today or pick a date above to begin tracking Ramadan, Mon/Thu, or White Days fasts.
            </p>
          ) : (
            <div className="divide-y divide-hairline max-h-[260px] overflow-y-auto">
              {fastingEntries.slice(0, 20).map((entry) => {
                const catLabel =
                  FASTING_CATEGORIES.find((c) => c.id === entry.category)?.label ?? entry.category;
                return (
                  <div
                    key={entry.dateKey}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold tabular-nums text-ink">
                        {entry.dateKey} · <span className="text-accent">{catLabel}</span>
                      </p>
                      {entry.note && (
                        <p className="text-[11px] text-ink-muted truncate">{entry.note}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFastingDay(entry.dateKey, entry.category)}
                      aria-label={`Remove fast on ${entry.dateKey}`}
                      className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-[var(--ds-radius-control)] text-ink-muted hover:text-danger inline-flex items-center justify-center"
                    >
                      <Trash className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </SurfaceCard>

      {/* Qada Makeup Ledger */}
      <SurfaceCard padding="md" className="lg:col-span-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-accent font-medium">Qada Makeup Ledger</p>
            <h2 className="mt-0.5 type-heading font-semibold text-ink">
              Remaining Missed Prayers &amp; Fasts
            </h2>
            <p className="text-xs text-ink-muted tabular-nums">
              {totalQadaPrayers} prayer{totalQadaPrayers === 1 ? '' : 's'} · {qadaCounts.fasts} fast
              {qadaCounts.fasts === 1 ? '' : 's'} remaining
            </p>
          </div>
        </div>

        <div className="divide-y divide-hairline">
          {QADA_ITEMS.map((item) => {
            const count = qadaCounts[item.key];
            return (
              <div
                key={item.key}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-baseline gap-2 min-w-[120px]">
                  <span className="text-sm font-semibold text-ink">{item.label}</span>
                  <span dir="rtl" className="font-uthmani text-base text-accent">
                    {item.arabic}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={count <= 0}
                    onClick={() => adjustQadaCount(item.key, -1)}
                    aria-label={`Mark one ${item.label} Qada made up`}
                    className="min-w-[44px] min-h-[44px] px-2.5 rounded-[var(--ds-radius-control)] border border-hairline-strong bg-canvas hover:border-accent/45 text-xs font-medium text-ink disabled:opacity-35 inline-flex items-center justify-center gap-1"
                  >
                    <Minus className="w-3.5 h-3.5" />
                    <span>Made Up</span>
                  </button>

                  <input
                    type="number"
                    min={0}
                    max={50000}
                    value={count}
                    onChange={(e) =>
                      adjustQadaCount(item.key, Math.max(0, Number(e.target.value) || 0), 'set')
                    }
                    aria-label={`${item.label} remaining count`}
                    className="w-20 min-h-[44px] text-center rounded-[var(--ds-radius-control)] border border-hairline-strong bg-canvas px-2 py-1 text-sm font-semibold tabular-nums text-ink"
                  />

                  <button
                    type="button"
                    onClick={() => adjustQadaCount(item.key, 1)}
                    aria-label={`Add one ${item.label} Qada`}
                    className="min-w-[44px] min-h-[44px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-canvas hover:border-accent/45 text-ink inline-flex items-center justify-center"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <p className="pt-2 border-t border-hairline text-[11px] text-ink-muted leading-relaxed">
          Tip: Making up one missed prayer alongside each daily obligatory prayer clears a full year of missed prayers in one year with calm consistency.
        </p>
      </SurfaceCard>
    </div>
  );
};
