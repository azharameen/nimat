export type SalahPrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface DailySalahRecord {
  dateKey: string;
  prayers: Record<SalahPrayerKey, boolean>;
  sunnahCount: number;
}

export interface LifeGuidanceTopic {
  id: string;
  title: string;
  arabicTitle: string;
  summary: string;
  verseKeys: string[];
  hadithKeywords: string[];
  nameNumbers: number[];
}

export type PrayerMethodKey =
  | 'MuslimWorldLeague'
  | 'NorthAmerica'
  | 'UmmAlQura'
  | 'Egyptian'
  | 'Karachi'
  | 'MoonsightingCommittee'
  | 'Tehran'
  | 'Singapore'
  | 'Turkey';

export type AsrMadhab = 'shafi' | 'hanafi';

export interface CityLocation {
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  timeZone?: string;
  recommendedMethod: PrayerMethodKey;
}

export interface DhikrPreset {
  id: string;
  title: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  defaultTarget: number;
  virtue: string;
}

export interface AdhkarItem {
  id: string;
  period: 'morning' | 'evening' | 'afterSalah';
  title: string;
  arabic: string;
  transliteration: string;
  translation: string;
  repeatCount: number;
  source: string;
}

export interface DailyDhikrStat {
  dateKey: string; // YYYY-MM-DD
  totalCount: number;
  countsByPreset: Record<string, number>;
  completedAdhkarIds: string[];
  countsByDeviceAndPreset?: Record<string, Record<string, number>>;
  resetEpochs?: Record<string, number>;
}

export interface AsmaName {
  number: number;
  arabic: string;
  transliteration: string;
  meaning: string;
  reflection: string;
  reference: string;
}

export interface DailyLearningLesson {
  id: string;
  category: 'Tajweed' | 'Arabic Root' | 'Seerah' | 'Tadabbur';
  title: string;
  arabicTerm?: string;
  summary: string;
  explanation: string;
  actionStep: string;
  source: string;
}

export type FastingCategory = 'ramadan' | 'mon_thu' | 'white_days' | 'qada' | 'voluntary';

export interface FastingEntry {
  dateKey: string; // YYYY-MM-DD
  category: FastingCategory;
  note?: string;
}

export type QadaKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'fasts';

export type QadaCounts = Record<QadaKey, number>;

export interface JumuahChecklistState {
  weekKey: string; // Friday YYYY-MM-DD of current Islamic week
  completedIds: string[];
}

export type MasnoonDuaCategory =
  | 'Morning'
  | 'Evening'
  | 'After Salah'
  | 'Mosque & Wudu'
  | 'Home & Travel'
  | 'Distress & Istikhara'
  | 'Rabbana Duas';

export interface MasnoonDuaItem {
  id: string;
  category: MasnoonDuaCategory;
  title: string;
  arabic: string;
  transliteration: string;
  translation: string;
  source: string;
  grade: string;
  repeatCount?: number;
  occasionNote?: string;
}

export type MadhhabFilter = 'all' | 'hanafi' | 'majority';

export type FiqhRulingLabel =
  | 'fard'
  | 'wajib'
  | 'sunnah_muakkadah'
  | 'sunnah_nafl'
  | 'mubah'
  | 'makruh'
  | 'haram';

export type GuideCategoryId =
  | 'purification'
  | 'prayers'
  | 'funeral'
  | 'fasting_pilgrimage';

export type GuideTopicId =
  | 'wudu'
  | 'ghusl'
  | 'tayammum'
  | 'salah'
  | 'voluntary_prayers'
  | 'janazah_ghusl'
  | 'janazah_salah'
  | 'fasting'
  | 'umrah';

export interface GuideStepItem {
  id: string;
  stepNumber: number;
  title: string;
  instruction: string;
  ruling?: FiqhRulingLabel;
  hanafiNote?: string;
  majorityNote?: string;
  arabic?: string;
  transliteration?: string;
  translation?: string;
  source: string;
}

export interface GuideSubTab {
  id: string;
  label: string;
  subtitle?: string;
  overview?: string;
  steps: GuideStepItem[];
}

export interface GuideSummaryNote {
  label: string;
  detail: string;
  tone?: 'info' | 'warning' | 'ruling';
}

export interface IslamicPracticeGuide {
  id: GuideTopicId;
  category?: GuideCategoryId;
  title: string;
  arabicTitle: string;
  subtitle: string;
  overview: string;
  scholarlyDisclaimer?: string;
  summaryNotes?: GuideSummaryNote[];
  steps: GuideStepItem[];
  subTabs?: GuideSubTab[];
}

export type PerPrayerAlerts = Record<SalahPrayerKey, boolean>;

export interface FardDutiesAlerts {
  jumuahFard: boolean;
  ramadanSuhoorIftar: boolean;
  zakatHawl: boolean;
  qadaNudge: boolean;
}

export interface ReminderCategoryPrefs {
  sunnahFasts: boolean;
  suhoorIftarVoluntary?: boolean;
  jumuah: boolean;
  jumuahKahfAndHour?: boolean;
  dailyAdhkar: boolean;
  tahajjud?: boolean;
  bedtimeWindDown?: boolean;
  allCalendarEvents?: boolean;
  quranDailyGoal?: boolean;
  historicalMilestones: boolean;
}

export interface SunnahQuickSurahItem {
  id: string;
  title: string;
  arabicTitle: string;
  surahNumber: number;
  ayahNumber: number;
  badge: string;
  virtue: string;
  fridayHighlight?: boolean;
}

export type NisabStandard = 'silver' | 'gold';

export interface ZakatAssetsInput {
  cashAndBank: number;
  goldGrams: number;
  goldPricePerGram: number;
  silverGrams: number;
  silverPricePerGram: number;
  investmentsAndShares: number;
  businessInventory: number;
  shortTermDebts: number;
  nisabStandard: NisabStandard;
}

export interface ZakatCalculationResult {
  cashAndBank: number;
  goldValue: number;
  silverValue: number;
  investmentsAndShares: number;
  businessInventory: number;
  grossZakatableAssets: number;
  shortTermDebts: number;
  netZakatableWealth: number;
  nisabStandard: NisabStandard;
  nisabThreshold: number;
  isNisabMet: boolean;
  zakatDue: number;
}

export interface ZakatCharityEntry {
  id: string;
  dateKey: string;
  amount: number;
  kind: 'zakat' | 'sadaqah' | 'fitr';
  note: string;
  createdAt: number;
}

export interface ZakatLocalVault {
  assets: ZakatAssetsInput;
  charityLog: ZakatCharityEntry[];
  updatedAt: number;
}
