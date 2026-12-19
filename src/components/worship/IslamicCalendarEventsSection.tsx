import React, { useMemo, useState } from 'react';
import { Bell, CalendarPlus, CaretDown, Check, Info, Trash, WarningCircle } from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import { useRemoteConfig } from '../../context/RemoteConfigContext';
import {
  CANONICAL_ISLAMIC_EVENTS,
  type IslamicEventCategory,
  type IslamicEventItem,
  type IslamicEventRulingType,
} from '../../data/islamicEvents';
import { clampHijriOffset, getHijriDate, HIJRI_MONTHS } from '../../services/hijriCalendar';
import { resolveLocationTimeZone } from '../../services/prayerService';
import { MAX_CUSTOM_ISLAMIC_EVENTS } from '../../services/syncRepository';
import {
  filterEventsByCategory,
  mergeEventOverlays,
} from '../../utils/islamicContentHelpers';
import {
  BottomSheet,
  Button,
  EmptyState,
  Input,
  ScrollArea,
  Select,
  SurfaceCard,
  Textarea,
} from '../ui';

const CATEGORY_TABS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'all', label: 'All Events' },
  { id: 'festival', label: 'Festivals & Eid' },
  { id: 'worship', label: 'Sacred & Sunnah' },
  { id: 'forbidden_fast', label: 'Forbidden Fasts' },
  { id: 'historical', label: 'Seerah & Shuhada' },
  { id: 'birthday', label: 'Mawlid / Birthdays' },
  { id: 'task', label: 'My Tasks & Custom' },
];

const RULING_LABELS: Partial<Record<IslamicEventRulingType, { label: string; className: string }>> = {
  fard: { label: 'Fard', className: 'bg-accent/15 text-accent' },
  wajib: { label: 'Wajib', className: 'bg-gold/15 text-gold' },
  sunnah_muakkadah: { label: "Sunnah Mu'akkadah", className: 'bg-subtle text-ink' },
  sunnah_nafl: { label: 'Sunnah / Nafl', className: 'bg-accent/10 text-accent' },
  forbidden_fast: { label: 'Forbidden to Fast', className: 'bg-danger/15 text-danger' },
  historical: { label: 'Historical', className: 'bg-subtle text-ink-muted' },
  mubah: { label: 'Permissible', className: 'bg-subtle/70 text-ink-muted' },
};

const CONFIDENCE_LABELS: Record<NonNullable<IslamicEventItem['dateConfidence']>, string> = {
  established: 'Established Date',
  scholarly_variance: 'Scholarly Variance',
  estimated_window: 'Window / Odd Nights',
};

const HIJRI_MONTH_BY_NUMBER = new Map(HIJRI_MONTHS.map((m) => [m.number, m.name]));

const CANONICAL_IDS = new Set(CANONICAL_ISLAMIC_EVENTS.map((e) => e.id));

export const IslamicCalendarEventsSection: React.FC<{
  addModalOpen?: boolean;
  onAddModalOpenChange?: (open: boolean) => void;
  hideAddButton?: boolean;
}> = ({
  addModalOpen: controlledOpen,
  onAddModalOpenChange,
  hideAddButton = false,
}) => {
  const { state, updatePreferences, showToast } = useApp();
  const { config: remoteConfig } = useRemoteConfig();
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);
  const [internalOpen, setInternalOpen] = useState(false);
  const addModalOpen = controlledOpen ?? internalOpen;
  const setAddModalOpen = (next: boolean) => {
    if (onAddModalOpenChange) {
      onAddModalOpenChange(next);
    } else {
      setInternalOpen(next);
    }
  };

  // Form state for custom event/task
  const [customTitle, setCustomTitle] = useState('');
  const [customArabic, setCustomArabic] = useState('');
  const [customCategory, setCustomCategory] = useState<IslamicEventCategory>('custom');
  const [customMonth, setCustomMonth] = useState<number>(9);
  const [customDayText, setCustomDayText] = useState<string>('1');
  const [customDesc, setCustomDesc] = useState('');
  const [customVirtue, setCustomVirtue] = useState('');

  const activeTimeZone = resolveLocationTimeZone(state.preferences.location);
  const hijriOffset = clampHijriOffset(state.preferences.hijriOffsetDays);
  const todayStamp = new Date().toISOString().slice(0, 10);
  const currentHijri = useMemo(
    () => getHijriDate(new Date(), activeTimeZone, hijriOffset),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTimeZone, hijriOffset, todayStamp],
  );

  const customEvents = useMemo(
    () => state.preferences.customIslamicEvents ?? [],
    [state.preferences.customIslamicEvents],
  );
  const disabledList = useMemo(
    () => state.preferences.disabledEventReminders ?? [],
    [state.preferences.disabledEventReminders],
  );
  const disabledSet = useMemo(() => new Set(disabledList), [disabledList]);

  const mergedCanonical = useMemo(
    () => mergeEventOverlays(CANONICAL_ISLAMIC_EVENTS, remoteConfig.curatedEventsOverlayJson),
    [remoteConfig.curatedEventsOverlayJson],
  );

  const allEvents = useMemo<IslamicEventItem[]>(
    () => [...mergedCanonical, ...customEvents],
    [mergedCanonical, customEvents],
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: allEvents.length,
      festival: 0,
      worship: 0,
      forbidden_fast: 0,
      birthday: 0,
      historical: 0,
      task: 0,
    };
    for (const ev of allEvents) {
      if (ev.category === 'festival') counts.festival += 1;
      else if (ev.category === 'worship') counts.worship += 1;
      else if (ev.category === 'birthday') counts.birthday += 1;
      else if (ev.category === 'historical') counts.historical += 1;
      if (ev.rulingType === 'forbidden_fast') counts.forbidden_fast += 1;
      if (ev.category === 'task' || ev.category === 'custom' || ev.isCustom) {
        counts.task += 1;
      }
    }
    return counts;
  }, [allEvents]);

  const filteredEvents = useMemo(
    () => filterEventsByCategory(allEvents, activeCategory),
    [allEvents, activeCategory],
  );

  const handleToggleReminder = (eventId: string) => {
    const isCustomItem = customEvents.some((ev) => ev.id === eventId);
    if (CANONICAL_IDS.has(eventId) || !isCustomItem) {
      const nextDisabled = disabledSet.has(eventId)
        ? disabledList.filter((id) => id !== eventId)
        : [...disabledList, eventId];
      updatePreferences({ disabledEventReminders: nextDisabled });
      showToast(
        nextDisabled.includes(eventId)
          ? 'Event reminder disabled'
          : state.preferences.notificationsEnabled
            ? 'Event reminder enabled'
            : 'Event reminder enabled — turn on notifications in Settings to receive alerts',
      );
    } else {
      const nextCustom = customEvents.map((ev) =>
        ev.id === eventId ? { ...ev, reminderEnabled: !ev.reminderEnabled } : ev,
      );
      updatePreferences({ customIslamicEvents: nextCustom });
      showToast('Updated custom event reminder');
    }
  };

  const handleToggleTaskComplete = (eventId: string) => {
    const nextCustom = customEvents.map((ev) =>
      ev.id === eventId ? { ...ev, completed: !ev.completed } : ev,
    );
    updatePreferences({ customIslamicEvents: nextCustom });
    showToast('Task completion status updated');
  };

  const handleDeleteCustomEvent = (eventId: string) => {
    const nextCustom = customEvents.filter((ev) => ev.id !== eventId);
    updatePreferences({ customIslamicEvents: nextCustom });
    showToast('Event or task removed');
  };

  const handleCreateCustomEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const title = customTitle.trim();
    if (!title) {
      showToast('Please enter an event or task title');
      return;
    }
    if (customEvents.length >= MAX_CUSTOM_ISLAMIC_EVENTS) {
      showToast(`You can save up to ${MAX_CUSTOM_ISLAMIC_EVENTS} custom events and tasks.`);
      return;
    }

    const parsedDay = Number.parseInt(customDayText, 10);
    if (!Number.isFinite(parsedDay) || parsedDay < 1 || parsedDay > 30) {
      showToast('Please enter a Hijri day between 1 and 30.');
      return;
    }

    const monthName = HIJRI_MONTH_BY_NUMBER.get(customMonth) ?? 'مناسبة';
    const newItem: IslamicEventItem = {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: title.slice(0, 120),
      arabicTitle: (customArabic.trim() || monthName).slice(0, 120),
      category: customCategory,
      hijriMonth: Math.max(1, Math.min(12, customMonth)),
      hijriDay: parsedDay,
      gregorianApprox: 'Custom Date',
      description: (
        customDesc.trim() || 'User-defined Islamic calendar reminder or task.'
      ).slice(0, 400),
      virtueOrSignificance: (customVirtue.trim() || 'Custom scheduled reminder.').slice(0, 260),
      reminderEnabled: true,
      isCustom: true,
      completed: false,
    };

    updatePreferences({ customIslamicEvents: [newItem, ...customEvents] });
    setAddModalOpen(false);
    setCustomTitle('');
    setCustomArabic('');
    setCustomDayText('1');
    setCustomDesc('');
    setCustomVirtue('');
    showToast('Added event to your Hijri calendar');
  };

  return (
    <SurfaceCard padding="md" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="type-heading font-semibold text-ink">
              Islamic Calendar, Festivals &amp; Tasks
            </h3>
            <span className="text-xs bg-accent/10 text-accent font-medium px-2 py-0.5 rounded-full tabular-nums">
              {currentHijri.monthName} {currentHijri.day}, {currentHijri.year} AH
            </span>
          </div>
          <p className="text-xs text-ink-muted mt-0.5">
            Explore categorized sacred events, festivals, birthdays, and create personal tasks with
            reminders.
          </p>
        </div>
        {!hideAddButton && (
          <Button variant="primary" size="sm" onClick={() => setAddModalOpen(true)}>
            <CalendarPlus className="w-4 h-4" />
            <span>Add Event / Task</span>
          </Button>
        )}
      </div>

      {/* Category Filter Tabs */}
      <ScrollArea orientation="horizontal" hideScrollbar fadeSize={16} className="pb-1">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Islamic event categories">
          {CATEGORY_TABS.map((tab) => {
            const active = activeCategory === tab.id;
            const count = categoryCounts[tab.id] ?? 0;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(tab.id)}
                className={`min-h-[40px] sm:min-h-[38px] px-3.5 py-1.5 rounded-[var(--ds-radius-control)] text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-accent text-accent-ink shadow-sm'
                    : 'bg-canvas border border-hairline text-ink-muted hover:text-ink'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    active ? 'text-accent-ink/80' : 'text-ink-muted/75'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </ScrollArea>

      {/* Authenticity Note on Prophets' Dates */}
      <div className="flex items-start gap-2 rounded-[var(--ds-radius-inset)] bg-subtle/50 border border-hairline px-3 py-2 text-[11px] text-ink-body">
        <Info className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" weight="duotone" />
        <p className="leading-relaxed">
          Only historically documented Hijri dates are listed. Birth dates for Prophets other than
          Prophet Muhammad ﷺ are not authentically fixed in Quran or Sahih Sunnah, so their
          remembrance stays anchored to verified occasions (e.g., Musa AS on Ashura, Ibrahim AS on
          Eid al-Adha).
        </p>
      </div>

      {/* Events Grid */}
      {filteredEvents.length === 0 ? (
        <EmptyState
          title="No events in this category yet"
          description="Add a personal Islamic reminder, anniversary, birthday, or worship task to see it here and on the Hijri calendar above."
          action={
            <Button variant="primary" size="sm" onClick={() => setAddModalOpen(true)}>
              <CalendarPlus className="w-4 h-4" />
              <span>Add Event / Task</span>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredEvents.map((event) => {
            const isRemindActive = event.isCustom
              ? event.reminderEnabled
              : !disabledSet.has(event.id);
            const monthLabel =
              HIJRI_MONTH_BY_NUMBER.get(event.hijriMonth) ?? `Month ${event.hijriMonth}`;
            const isTask = event.category === 'task';

            return (
              <div
                key={event.id}
                className={`rounded-[var(--ds-radius-card)] p-3.5 border transition-all min-w-0 ${
                  isTask && event.completed
                    ? 'bg-subtle/60 border-hairline opacity-75'
                    : 'bg-canvas border-hairline-strong hover:border-accent/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {event.rulingType && RULING_LABELS[event.rulingType] ? (
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded inline-flex items-center gap-1 ${
                            RULING_LABELS[event.rulingType]!.className
                          }`}
                        >
                          {event.rulingType === 'forbidden_fast' && (
                            <WarningCircle className="w-3 h-3" weight="fill" />
                          )}
                          <span>{RULING_LABELS[event.rulingType]!.label}</span>
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-accent uppercase tracking-wide">
                          {event.category}
                        </span>
                      )}
                      <span aria-hidden="true" className="text-ink-muted">
                        ·
                      </span>
                      <span className="text-[11px] text-ink-muted font-medium tabular-nums">
                        {event.hijriDay} {monthLabel}
                      </span>
                      {event.dateConfidence && event.dateConfidence !== 'established' && (
                        <span className="text-[10px] text-ink-muted border border-hairline px-1.5 py-0.5 rounded">
                          {CONFIDENCE_LABELS[event.dateConfidence]}
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1 text-sm sm:text-base font-semibold text-ink flex items-center gap-2 flex-wrap">
                      <span>{event.title}</span>
                      {isTask && event.completed && (
                        <span className="text-[10px] bg-accent/15 text-accent px-1.5 py-0.5 rounded font-medium">
                          Completed
                        </span>
                      )}
                    </h4>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isTask && (
                      <button
                        type="button"
                        onClick={() => handleToggleTaskComplete(event.id)}
                        aria-label={event.completed ? 'Mark incomplete' : 'Mark complete'}
                        aria-pressed={Boolean(event.completed)}
                        title={event.completed ? 'Mark incomplete' : 'Mark complete'}
                        className={`min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-[var(--ds-radius-control)] border inline-flex items-center justify-center transition-colors ${
                          event.completed
                            ? 'bg-accent text-accent-ink border-transparent'
                            : 'bg-subtle border-hairline text-ink-muted hover:text-ink'
                        }`}
                      >
                        <Check className="w-4 h-4" weight="bold" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleToggleReminder(event.id)}
                      aria-label={
                        isRemindActive
                          ? `Disable reminder for ${event.title}`
                          : `Enable reminder for ${event.title}`
                      }
                      aria-pressed={isRemindActive}
                      title={
                        isRemindActive
                          ? 'Disable reminder notification'
                          : 'Enable reminder notification'
                      }
                      className={`min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-[var(--ds-radius-control)] border inline-flex items-center justify-center transition-colors ${
                        isRemindActive
                          ? 'bg-accent/15 text-accent border-accent/40'
                          : 'bg-subtle border-hairline text-ink-muted hover:text-ink'
                      }`}
                    >
                      <Bell className="w-4 h-4" weight={isRemindActive ? 'fill' : 'regular'} />
                    </button>
                    {event.isCustom && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomEvent(event.id)}
                        aria-label={`Delete ${event.title}`}
                        title="Delete custom event"
                        className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-[var(--ds-radius-control)] border border-hairline bg-subtle text-ink-muted hover:text-danger inline-flex items-center justify-center transition-colors"
                      >
                        <Trash className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex items-baseline justify-between gap-2">
                  <p dir="rtl" className="font-uthmani text-lg text-gold leading-none">
                    {event.arabicTitle}
                  </p>
                  <span className="text-[10px] text-ink-muted tabular-nums shrink-0">
                    Approx. {event.gregorianApprox}
                  </span>
                </div>

                <p className="mt-2 text-xs text-ink-body leading-relaxed">{event.description}</p>
                {event.virtueOrSignificance && (
                  <p className="mt-1.5 text-[11px] text-accent font-medium bg-accent/5 px-2.5 py-1 rounded-[var(--ds-radius-inset)]">
                    {event.virtueOrSignificance}
                  </p>
                )}
                {(event.scholarlyNote || (event.sources && event.sources.length > 0)) && (
                  <div className="mt-2 pt-1.5 border-t border-hairline/70">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedNoteId(expandedNoteId === event.id ? null : event.id)
                      }
                      aria-expanded={expandedNoteId === event.id}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-ink transition-colors"
                    >
                      <CaretDown
                        className={`w-3 h-3 transition-transform ${
                          expandedNoteId === event.id ? 'rotate-180' : ''
                        }`}
                      />
                      <span>Scholarly Note &amp; Sources</span>
                    </button>
                    {expandedNoteId === event.id && (
                      <div className="mt-1.5 space-y-1 text-[11px] text-ink-body leading-relaxed bg-subtle/45 rounded-[var(--ds-radius-inset)] px-2.5 py-2">
                        {event.scholarlyNote && <p>{event.scholarlyNote}</p>}
                        {event.sources && event.sources.length > 0 && (
                          <p className="text-ink-muted font-medium">
                            Sources: {event.sources.join(' · ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Custom Event / Task BottomSheet */}
      <BottomSheet
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add Islamic Event, Reminder or Task"
        maxWidthClass="md:max-w-xl"
      >
        <form onSubmit={handleCreateCustomEvent} className="space-y-4">
          <div>
            <label htmlFor="islamic-event-title" className="block text-xs font-medium text-ink mb-1">
              Title / Event Name *
            </label>
            <Input
              id="islamic-event-title"
              surface="canvas"
              type="text"
              required
              maxLength={120}
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="e.g. Family Iftar, Anniversary, or Sunnah Fast"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="islamic-event-category"
                className="block text-xs font-medium text-ink mb-1"
              >
                Category
              </label>
              <Select
                id="islamic-event-category"
                surface="canvas"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value as IslamicEventCategory)}
              >
                <option value="custom">Custom Event</option>
                <option value="festival">Festival / Eid</option>
                <option value="birthday">Birthday Celebration</option>
                <option value="worship">Worship Reminder</option>
                <option value="historical">Historical Milestone</option>
                <option value="task">Task / To-Do</option>
              </Select>
            </div>

            <div>
              <label
                htmlFor="islamic-event-arabic"
                className="block text-xs font-medium text-ink mb-1"
              >
                Arabic Title (Optional)
              </label>
              <Input
                id="islamic-event-arabic"
                surface="canvas"
                dir="rtl"
                type="text"
                maxLength={120}
                value={customArabic}
                onChange={(e) => setCustomArabic(e.target.value)}
                placeholder="e.g. ذكرى"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="islamic-event-month"
                className="block text-xs font-medium text-ink mb-1"
              >
                Hijri Month
              </label>
              <Select
                id="islamic-event-month"
                surface="canvas"
                value={customMonth}
                onChange={(e) => setCustomMonth(Number(e.target.value))}
              >
                {HIJRI_MONTHS.map((m) => (
                  <option key={m.number} value={m.number}>
                    {m.number}. {m.name}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label htmlFor="islamic-event-day" className="block text-xs font-medium text-ink mb-1">
                Hijri Day (1–30)
              </label>
              <Input
                id="islamic-event-day"
                surface="canvas"
                type="number"
                inputMode="numeric"
                min={1}
                max={30}
                required
                value={customDayText}
                onChange={(e) => setCustomDayText(e.target.value)}
                onBlur={() => {
                  const n = Number.parseInt(customDayText, 10);
                  if (!Number.isFinite(n)) setCustomDayText('1');
                  else setCustomDayText(String(Math.max(1, Math.min(30, n))));
                }}
              />
            </div>
          </div>

          <div>
            <label htmlFor="islamic-event-desc" className="block text-xs font-medium text-ink mb-1">
              Description / Notes
            </label>
            <Textarea
              id="islamic-event-desc"
              surface="canvas"
              rows={2}
              maxLength={400}
              value={customDesc}
              onChange={(e) => setCustomDesc(e.target.value)}
              placeholder="Add details about this event or task..."
              className="resize-none"
            />
          </div>

          <div>
            <label
              htmlFor="islamic-event-virtue"
              className="block text-xs font-medium text-ink mb-1"
            >
              Virtue / Significance
            </label>
            <Input
              id="islamic-event-virtue"
              surface="canvas"
              type="text"
              maxLength={260}
              value={customVirtue}
              onChange={(e) => setCustomVirtue(e.target.value)}
              placeholder="e.g. Recommended voluntary fasting day"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-hairline">
            <Button type="button" variant="secondary" onClick={() => setAddModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Event / Task
            </Button>
          </div>
        </form>
      </BottomSheet>
    </SurfaceCard>
  );
};
