import type { IslamicEventCategory, IslamicEventItem } from '../data/islamicEvents.ts';

export const MAX_CUSTOM_ISLAMIC_EVENTS = 50;
export const MAX_DISABLED_EVENT_REMINDERS = 50;

const VALID_ISLAMIC_EVENT_CATEGORIES: ReadonlySet<string> = new Set<IslamicEventCategory>([
  'festival',
  'historical',
  'worship',
  'birthday',
  'custom',
  'task',
]);

const SAFE_EVENT_ID_RE = /^[a-zA-Z0-9_-]+$/;

export function sanitizeCustomIslamicEvents(value: unknown): IslamicEventItem[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: IslamicEventItem[] = [];

  for (const raw of value) {
    if (out.length >= MAX_CUSTOM_ISLAMIC_EVENTS) break;
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<IslamicEventItem>;
    const id = typeof item.id === 'string' ? item.id.trim().slice(0, 80) : '';
    if (!id || !SAFE_EVENT_ID_RE.test(id) || seen.has(id)) continue;

    const title = typeof item.title === 'string' ? item.title.trim().slice(0, 120) : '';
    if (!title) continue;

    const monthNum = Number(item.hijriMonth);
    const dayNum = Number(item.hijriDay);
    if (!Number.isFinite(monthNum) || !Number.isFinite(dayNum)) continue;
    const hijriMonth = Math.max(1, Math.min(12, Math.round(monthNum)));
    const hijriDay = Math.max(1, Math.min(30, Math.round(dayNum)));

    const category: IslamicEventCategory =
      typeof item.category === 'string' && VALID_ISLAMIC_EVENT_CATEGORIES.has(item.category)
        ? (item.category as IslamicEventCategory)
        : 'custom';

    seen.add(id);
    out.push({
      id,
      title,
      arabicTitle:
        typeof item.arabicTitle === 'string' ? item.arabicTitle.trim().slice(0, 120) : '',
      category,
      hijriMonth,
      hijriDay,
      gregorianApprox:
        typeof item.gregorianApprox === 'string' && item.gregorianApprox.trim()
          ? item.gregorianApprox.trim().slice(0, 60)
          : 'Custom Date',
      description:
        typeof item.description === 'string' ? item.description.trim().slice(0, 400) : '',
      virtueOrSignificance:
        typeof item.virtueOrSignificance === 'string'
          ? item.virtueOrSignificance.trim().slice(0, 260)
          : '',
      reminderEnabled: item.reminderEnabled !== false,
      isCustom: true,
      completed: Boolean(item.completed),
    });
  }

  return out;
}

export function sanitizeDisabledEventReminders(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of value) {
    if (out.length >= MAX_DISABLED_EVENT_REMINDERS) break;
    if (typeof raw !== 'string') continue;
    const id = raw.trim().slice(0, 80);
    if (!id || !SAFE_EVENT_ID_RE.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function mergeCustomIslamicEvents(
  cloudValue: unknown,
  localValue: unknown,
): IslamicEventItem[] {
  const merged = new Map<string, IslamicEventItem>();
  for (const item of sanitizeCustomIslamicEvents(cloudValue)) {
    merged.set(item.id, item);
  }
  for (const item of sanitizeCustomIslamicEvents(localValue)) {
    if (!merged.has(item.id)) {
      merged.set(item.id, item);
    }
  }
  return Array.from(merged.values()).slice(0, MAX_CUSTOM_ISLAMIC_EVENTS);
}
