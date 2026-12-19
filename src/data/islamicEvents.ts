import islamicEventsJson from './content/islamicEvents.json';

export type IslamicEventCategory =
  | 'festival'
  | 'historical'
  | 'worship'
  | 'birthday'
  | 'custom'
  | 'task';

export type IslamicEventRulingType =
  | 'fard'
  | 'wajib'
  | 'sunnah_muakkadah'
  | 'sunnah_nafl'
  | 'mubah'
  | 'makruh'
  | 'haram'
  | 'forbidden_fast'
  | 'historical';

export type IslamicEventDateConfidence =
  | 'established'
  | 'scholarly_variance'
  | 'estimated_window';

export interface IslamicEventItem {
  id: string;
  title: string;
  arabicTitle: string;
  category: IslamicEventCategory;
  hijriMonth: number; // 1-12 (1: Muharram, 9: Ramadan, 12: Dhu al-Hijjah)
  hijriDay: number; // 1-30
  gregorianApprox: string; // e.g. "June / July" for reference
  description: string;
  virtueOrSignificance: string;
  reminderEnabled: boolean;
  rulingType?: IslamicEventRulingType;
  dateConfidence?: IslamicEventDateConfidence;
  scholarlyNote?: string;
  sources?: string[];
  isCustom?: boolean;
  completed?: boolean; // For tasks
}

export const CANONICAL_ISLAMIC_EVENTS: ReadonlyArray<IslamicEventItem> =
  islamicEventsJson as ReadonlyArray<IslamicEventItem>;
