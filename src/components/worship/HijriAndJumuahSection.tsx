import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Check,
  Minus,
  Plus,
  Sparkle,
} from '@phosphor-icons/react';
import { JUMUAH_CHECKLIST_ITEMS } from '../../data/islamicKnowledge';
import { CANONICAL_ISLAMIC_EVENTS, type IslamicEventItem } from '../../data/islamicEvents';
import { useApp } from '../../context/AppContext';
import {
  clampHijriOffset,
  getHijriDate,
  getHijriMonthCalendar,
  getIslamicWeekKey,
  type HijriDateInfo,
} from '../../services/hijriCalendar';
import { resolveLocationTimeZone } from '../../services/prayerService';
import { Button, ProgressTrack, SurfaceCard } from '../ui';

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const HijriAndJumuahSection: React.FC<{
  now: Date;
  onLogFastDate?: (dateKey: string) => void;
  mode?: 'both' | 'calendar' | 'jumuah';
  headerExtra?: React.ReactNode;
}> = ({ now, onLogFastDate, mode = 'both', headerExtra }) => {
  const {
    state,
    updatePreferences,
    toggleJumuahItem,
    openSurahAtAyah,
    openWorshipSection,
  } = useApp();

  const activeTimeZone = resolveLocationTimeZone(state.preferences.location);
  const hijriOffset = clampHijriOffset(state.preferences.hijriOffsetDays);
  const todayHijri = useMemo(
    () => getHijriDate(now, activeTimeZone, hijriOffset),
    [activeTimeZone, hijriOffset, now],
  );

  const [viewYear, setViewYear] = useState<number>(todayHijri.year);
  const [viewMonth, setViewMonth] = useState<number>(todayHijri.month);
  const [selectedDay, setSelectedDay] = useState<HijriDateInfo | null>(null);
  const [jumuahExpanded, setJumuahExpanded] = useState<boolean>(todayHijri.isFriday);

  useEffect(() => {
    setViewYear(todayHijri.year);
    setViewMonth(todayHijri.month);
  }, [todayHijri.month, todayHijri.year]);

  const monthGrid = useMemo(
    () => getHijriMonthCalendar(viewYear, viewMonth, hijriOffset),
    [hijriOffset, viewMonth, viewYear],
  );

  const weekKey = useMemo(
    () => getIslamicWeekKey(now, activeTimeZone),
    [activeTimeZone, now],
  );

  const completedJumuahIds = useMemo(() => {
    const rec = state.progress.jumuahCheck;
    if (!rec || rec.weekKey !== weekKey) return new Set<string>();
    return new Set(rec.completedIds);
  }, [state.progress.jumuahCheck, weekKey]);

  const jumuahDoneCount = completedJumuahIds.size;
  const activeDay = selectedDay ?? todayHijri;

  const customEvents = useMemo(
    () => state.preferences.customIslamicEvents ?? [],
    [state.preferences.customIslamicEvents],
  );

  const eventsByMonthDay = useMemo(() => {
    const map = new Map<string, IslamicEventItem[]>();
    for (const ev of [...CANONICAL_ISLAMIC_EVENTS, ...customEvents]) {
      const key = `${ev.hijriMonth}:${ev.hijriDay}`;
      const existing = map.get(key);
      if (existing) {
        existing.push(ev);
      } else {
        map.set(key, [ev]);
      }
    }
    return map;
  }, [customEvents]);

  const activeDayCustomAndCanonical = useMemo(
    () => eventsByMonthDay.get(`${activeDay.month}:${activeDay.day}`) ?? [],
    [eventsByMonthDay, activeDay.month, activeDay.day],
  );

  const shiftMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setViewYear(y);
    setViewMonth(m);
    setSelectedDay(null);
  };

  const resetToToday = () => {
    setViewYear(todayHijri.year);
    setViewMonth(todayHijri.month);
    setSelectedDay(todayHijri);
  };

  const calendarCard = (
    <SurfaceCard
      padding="md"
      className={`${mode === 'both' ? 'lg:col-span-7' : ''} space-y-3.5`}
    >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-ink-muted">
              <CalendarBlank className="w-3.5 h-3.5 text-accent" />
              <span>Hijri Calendar · {todayHijri.formatted}</span>
            </div>
            <h3 className="mt-0.5 type-heading font-semibold text-ink flex items-baseline gap-2">
              <span className="tabular-nums">
                {monthGrid.monthMeta.name} {monthGrid.year} AH
              </span>
              <span dir="rtl" className="font-uthmani text-lg text-accent">
                {monthGrid.monthMeta.arabic}
              </span>
            </h3>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous Hijri month"
              className="min-w-[40px] min-h-[40px] rounded-[var(--ds-radius-control)] border border-hairline bg-canvas hover:border-accent/45 inline-flex items-center justify-center text-ink"
            >
              <CaretLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={resetToToday}
              className="min-h-[40px] px-3 rounded-[var(--ds-radius-control)] border border-hairline bg-canvas hover:border-accent/45 text-xs font-medium text-ink"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next Hijri month"
              className="min-w-[40px] min-h-[40px] rounded-[var(--ds-radius-control)] border border-hairline bg-canvas hover:border-accent/45 inline-flex items-center justify-center text-ink"
            >
              <CaretRight className="w-4 h-4" />
            </button>
            {headerExtra}
          </div>
        </div>

        {/* 7-column Hijri Month Grid */}
        <div>
          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAY_HEADERS.map((w) => (
              <div
                key={w}
                className={`text-center text-[10px] font-semibold py-1 ${
                  w === 'Fri' ? 'text-accent' : 'text-ink-muted'
                }`}
              >
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: monthGrid.leadingBlanks }).map((_, i) => (
              <div key={`blank-${i}`} className="min-h-[48px]" aria-hidden="true" />
            ))}
            {monthGrid.days.map((dayInfo) => {
              const isToday = dayInfo.dateKey === todayHijri.dateKey;
              const isSelected = activeDay.dateKey === dayInfo.dateKey;
              const hasFasted = Boolean(state.progress.fastingLog?.[dayInfo.dateKey]);
              const cellEvents = eventsByMonthDay.get(`${dayInfo.month}:${dayInfo.day}`) ?? [];
              const hasEvents = cellEvents.length > 0;
              const isImportant =
                Boolean(dayInfo.eidName) ||
                dayInfo.isAshura ||
                dayInfo.isArafah ||
                dayInfo.isWhiteDay ||
                hasEvents;

              return (
                <button
                  key={dayInfo.dateKey}
                  type="button"
                  onClick={() => setSelectedDay(dayInfo)}
                  className={`min-h-[48px] p-1 rounded-[var(--ds-radius-inset)] border text-center flex flex-col items-center justify-between transition-colors ${
                    isSelected
                      ? 'bg-accent text-accent-ink border-transparent'
                      : isToday
                        ? 'bg-accent/10 border-accent text-ink'
                        : 'bg-canvas border-hairline hover:border-accent/40 text-ink'
                  }`}
                >
                  <span className="text-xs font-semibold tabular-nums leading-tight">
                    {dayInfo.day}
                  </span>
                  <span
                    className={`text-[9px] tabular-nums leading-none ${
                      isSelected ? 'text-accent-ink/80' : 'text-ink-muted'
                    }`}
                  >
                    {dayInfo.gregorianDay}/{dayInfo.gregorianMonth}
                  </span>
                  <span className="h-1.5 flex items-center gap-0.5">
                    {isImportant && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-accent-ink' : hasEvents ? 'bg-accent' : 'bg-gold'
                        }`}
                      />
                    )}
                    {hasFasted && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-accent-ink' : 'bg-accent'
                        }`}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Details & Moon-Sighting Offset */}
        <div className="pt-3 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-semibold text-ink tabular-nums">
              {activeDay.weekdayShort}, {activeDay.formatted} · {activeDay.dateKey}
            </p>
            <p className="text-[11px] text-ink-muted">
              {(() => {
                const combined = [
                  ...activeDay.specialEvents,
                  ...activeDayCustomAndCanonical.map((e) => `${e.title} (${e.category})`),
                ];
                return combined.length > 0 ? combined.join(' · ') : 'Ordinary Hijri day · Sunnah Dhikr & Salah';
              })()}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {onLogFastDate && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onLogFastDate(activeDay.dateKey)}
              >
                {state.progress.fastingLog?.[activeDay.dateKey] ? 'Fasted ✓' : 'Log Fast'}
              </Button>
            )}
            <div className="flex items-center gap-1 border border-hairline rounded-[var(--ds-radius-control)] bg-canvas px-1.5 py-0.5">
              <span className="text-[10px] text-ink-muted px-1">Sighting:</span>
              <button
                type="button"
                aria-label="Decrease Hijri offset"
                disabled={hijriOffset <= -2}
                onClick={() =>
                  updatePreferences({ hijriOffsetDays: clampHijriOffset(hijriOffset - 1) })
                }
                className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] inline-flex items-center justify-center text-ink disabled:opacity-35"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="text-[11px] font-semibold tabular-nums min-w-[24px] text-center text-ink">
                {hijriOffset >= 0 ? `+${hijriOffset}` : hijriOffset}d
              </span>
              <button
                type="button"
                aria-label="Increase Hijri offset"
                disabled={hijriOffset >= 2}
                onClick={() =>
                  updatePreferences({ hijriOffsetDays: clampHijriOffset(hijriOffset + 1) })
                }
                className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] inline-flex items-center justify-center text-ink disabled:opacity-35"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
    </SurfaceCard>
  );

  const jumuahCard = (
    <SurfaceCard
      padding="md"
      className={`${mode === 'both' ? 'lg:col-span-5' : ''} space-y-3`}
    >
        <div className="flex items-start justify-between gap-2.5">
          <div>
            <p className="text-xs text-accent font-medium flex items-center gap-1.5">
              <Sparkle className="w-3.5 h-3.5" weight="duotone" />
              <span>{todayHijri.isFriday ? 'Jumu’ah Mubarak Today' : 'Weekly Jumu’ah Companion'}</span>
            </p>
            <h3 className="mt-0.5 type-heading font-semibold text-ink">
              Friday Sunnah Checklist
            </h3>
            <p className="text-[11px] text-ink-muted tabular-nums">
              {jumuahDoneCount} of {JUMUAH_CHECKLIST_ITEMS.length} completed · Week of {weekKey}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setJumuahExpanded((v) => !v)}
            className="min-h-[44px] sm:min-h-[36px] px-2.5 rounded-[var(--ds-radius-control)] border border-hairline bg-canvas text-xs font-medium text-ink hover:border-accent/45 shrink-0"
          >
            {jumuahExpanded ? 'Collapse' : 'Open List'}
          </button>
        </div>

        <ProgressTrack
          value={Math.round((jumuahDoneCount / JUMUAH_CHECKLIST_ITEMS.length) * 100)}
          className="h-1.5"
        />

        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="sm" onClick={() => openSurahAtAyah(18, 1)}>
            <BookOpen className="w-4 h-4" />
            <span>Read Surah Al-Kahf</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => openWorshipSection('tasbeeh')}>
            <span>Send Salawat</span>
          </Button>
        </div>

        {jumuahExpanded && (
          <div className="pt-2 border-t border-hairline divide-y divide-hairline">
            {JUMUAH_CHECKLIST_ITEMS.map((item) => {
              const checked = completedJumuahIds.has(item.id);
              return (
                <div key={item.id} className="py-2.5 flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-semibold ${
                        checked ? 'text-accent line-through' : 'text-ink'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-muted leading-snug">
                      {item.subtitle} · {item.source}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleJumuahItem(item.id, weekKey)}
                    aria-pressed={checked}
                    aria-label={`Toggle ${item.title}`}
                    className={`min-w-[40px] min-h-[40px] rounded-[var(--ds-radius-control)] border flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? 'bg-accent text-accent-ink border-transparent'
                        : 'bg-canvas border-hairline-strong text-transparent hover:border-accent/45'
                    }`}
                  >
                    <Check className="w-4 h-4" weight="bold" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
    </SurfaceCard>
  );

  if (mode === 'calendar') return calendarCard;
  if (mode === 'jumuah') return jumuahCard;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {calendarCard}
      {jumuahCard}
    </div>
  );
};
