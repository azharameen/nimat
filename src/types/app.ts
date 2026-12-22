import type { IslamicEventItem } from '../data/islamicEvents';

export type AppTab =
  | 'home'
  | 'read'
  | 'quran'
  | 'hadith'
  | 'hifz'
  | 'recitation'
  | 'worship'
  | 'learn'
  | 'scholar'
  | 'hub'
  | 'admin';

export type MembershipTier = 'free' | 'premium';

export type MembershipStatus = 'free' | 'trial' | 'preview' | 'plus';

export type BillingCycle = 'monthly' | 'annual';

export type FeatureAccessMode = 'free_unlimited' | 'metered_free_plus_unlimited' | 'plus_only';

export type SubscriptionFeatureCategory = 'sacred' | 'ai_tutor' | 'scholar' | 'supporter';

export type RuntimeControlledFeatureKey =
  | 'ai_recitation_tutor'
  | 'ai_recitation_voice'
  | 'ai_recitation_personas'
  | 'ai_recitation_bilingual'
  | 'ai_scholar_qa';

export type EntitlementBillingCycle = 'monthly' | 'annual' | 'comped';

export type AddonId = 'voice_coach' | 'deep_scholar' | 'extra_quota';

export interface UserAddonGrant {
  addonId: AddonId;
  status: 'active' | 'revoked' | 'expired';
  billingCycle: EntitlementBillingCycle;
  expiresAt?: number;
}

export interface SubscriptionAddonPack {
  id: AddonId;
  title: string;
  tagline: string;
  description: string;
  enabled: boolean;
  monthlyPrice: number;
  annualPrice: number;
  monthlyCheckoutUrl: string;
  annualCheckoutUrl: string;
  unlockedFeatures: RuntimeControlledFeatureKey[];
  recitationDailyBonus: number;
  voiceDailyQuota: number;
  scholarDailyBonus: number;
  sortOrder: number;
}

export interface UserEntitlementRecord {
  uid: string;
  email?: string;
  displayName?: string;
  tier: 'free' | 'plus';
  status: 'active' | 'revoked' | 'expired';
  billingCycle: EntitlementBillingCycle;
  expiresAt?: number;
  addons?: UserAddonGrant[];
  note?: string;
  grantedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiDailyUsageRecord {
  dateKey: string;
  recitationCount: number;
  voiceCount: number;
  scholarCount: number;
}

export interface SubscriptionFeatureItem {
  id: string;
  category: SubscriptionFeatureCategory;
  title: string;
  description: string;
  enabled: boolean;
  accessMode: FeatureAccessMode;
  freeDailyQuota: number;
  plusDailyQuota: number;
  freeSummaryOverride: string;
  plusSummaryOverride: string;
  highlightInFreeCard: boolean;
  highlightInPlusCard: boolean;
  showInComparison: boolean;
  lockedFreeForever: boolean;
  sortOrder: number;
}

export interface SignInBenefitItem {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
  sortOrder: number;
}

export interface SubscriptionCatalog {
  premiumMembershipEnabled: boolean;
  interactivePreviewEnabled: boolean;
  trialEnabled: boolean;
  trialDays: number;
  currencyCode: string;
  currencySymbol: string;
  monthlyPrice: number;
  annualPrice: number;
  monthlyCheckoutUrl: string;
  annualCheckoutUrl: string;
  promoBanner: string;
  sacredCommitmentText: string;
  freePlanTitle: string;
  freePlanTagline: string;
  plusPlanTitle: string;
  plusPlanTagline: string;
  signInBenefitsTitle: string;
  signInBenefitsSubtitle: string;
  signInBenefits: SignInBenefitItem[];
  features: SubscriptionFeatureItem[];
  addons: SubscriptionAddonPack[];
  updatedAt?: unknown;
}

export interface FeatureEntitlementResult {
  featureId: RuntimeControlledFeatureKey;
  enabled: boolean;
  accessMode: FeatureAccessMode;
  canUse: boolean;
  isUnlimited: boolean;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  effectiveTier: MembershipTier;
  activeAddonIds: AddonId[];
  recommendedPackId: 'plus_core' | AddonId;
  reason: 'allowed' | 'disabled' | 'auth_required' | 'plus_required' | 'quota_reached';
}

export type RecitationVoiceName = 'Kore' | 'Charon' | 'Zephyr' | 'Puck' | 'Fenrir';

export type RecitationFeedbackLanguage = 'english' | 'arabic' | 'bilingual';

export type RecitationPace = 'tahqiq' | 'tadwir' | 'hadr';

export type RecitationTargetKind = 'quran' | 'hadith';

export interface RecitationMistakeEntry {
  id: string;
  referenceKey: string;
  referenceLabel: string;
  kind: RecitationTargetKind;
  word: string;
  category: string;
  tip: string;
  createdAt: number;
}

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

export interface RecitationPracticeTarget {
  kind: RecitationTargetKind;
  referenceKey: string;
  referenceLabel: string;
  arabic: string;
  translation?: string;
  transliteration?: string;
  audioUrl?: string;
  subtitle?: string;
}

export interface RecitationCorrection {
  word: string;
  category: string;
  issue: string;
  tip: string;
}

export interface RecitationFeedbackResult {
  heardTranscript: string;
  overallScore: number;
  tajweedScore: number;
  makharijScore: number;
  fluencyScore: number;
  verdict: string;
  encouragement: string;
  spokenFeedbackScript: string;
  corrections: RecitationCorrection[];
  nextPracticeDrill: string;
}

export interface RecitationHistoryEntry {
  id: string;
  kind: RecitationTargetKind;
  referenceKey: string;
  referenceLabel: string;
  overallScore: number;
  tajweedScore: number;
  makharijScore: number;
  fluencyScore: number;
  verdict: string;
  createdAt: number;
}

export interface RecitationQuotaStatus {
  usedToday: number;
  dailyLimit: number;
  remaining: number;
  isUnlimited: boolean;
  canRecite: boolean;
  tier: MembershipTier;
}

export type ThemeMode =
  | 'mushaf'
  | 'light'
  | 'sepia'
  | 'sage'
  | 'elder'
  | 'kids'
  | 'dark'
  | 'oled';

export type ReadingScript = 'uthmani' | 'tajweed' | 'indopak';

export type ReadingLayout = 'verseByVerse' | 'wordByWord' | 'mushaf';

export type DailyGoalUnit = 'verses' | 'pages' | 'minutes';

export type QuranBrowseMode =
  | { kind: 'surah'; surahNumber: number }
  | { kind: 'juz'; juzNumber: number }
  | { kind: 'page'; pageNumber: number };

export interface AudioRangeConfig {
  enabled: boolean;
  fromAyah: number;
  toAyah: number;
  repeatPerVerse: number; // 1, 2, 3, 5, 10, -1 (infinite)
  repeatRange: number; // 1, 3, 5, -1 (infinite)
  delaySeconds: number; // 0, 2, 5
}

export interface BookmarkFolder {
  id: string;
  name: string;
  bookmarkIds: string[];
}

export interface PinnedVerse {
  verseKey: string;
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  arabic: string;
  translation: string;
  pinnedAt: number;
}

export interface TranslationEdition {
  id: number;
  name: string;
  author: string;
  language: string;
  direction: 'ltr' | 'rtl';
}

export interface TafsirEdition {
  id: number;
  name: string;
  author: string;
  language: string;
  direction: 'ltr' | 'rtl';
}

export interface VerseTranslation {
  resourceId: number;
  name: string;
  language: string;
  direction: 'ltr' | 'rtl';
  rawText: string;
  plainText: string;
}

export interface SurahInfoData {
  surahNumber: number;
  shortText: string;
  paragraphs: string[];
  source: string;
  revelationOrder: number;
}

export interface QuranSearchHit {
  verseKey: string;
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  arabicText: string;
  highlightedHtml: string;
  translationName: string;
}

export interface ShareableScripture {
  kind: 'quran' | 'hadith';
  arabic: string;
  translation: string;
  citation: string;
  subtitle?: string;
}

export type ReciterId =
  | 'ar.alafasy'
  | 'ar.abdulbasitmurattal'
  | 'ar.husary'
  | 'ar.abdurrahmaansudais';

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

export interface SurahMeta {
  number: number;
  arabicName: string;
  englishName: string;
  translation: string;
  ayahCount: number;
  revelationType: 'Meccan' | 'Medinan';
  juzStart: number;
}

export interface WordData {
  position: number;
  arabicUthmani: string;
  arabicIndopak?: string;
  transliteration: string;
  translation: string;
  audioUrl?: string;
  lineNumber?: number;
}

export interface AyahData {
  numberInSurah: number;
  surahNumber?: number;
  globalNumber?: number;
  verseKey: string; // e.g. "1:1"
  textUthmani: string;
  textIndopak: string;
  textTajweed?: string;
  translation: string;
  translations?: VerseTranslation[];
  transliteration?: string;
  tafsir?: string;
  words?: WordData[];
  endLineNumber?: number;
  audioUrl?: string;
  juz?: number;
  hizbNumber?: number;
  page?: number;
}

export interface SurahContent {
  surahNumber: number;
  browseMode?: QuranBrowseMode;
  ayahs: AyahData[];
  source: 'quran.com' | 'alquran.cloud' | 'bundled';
  cachedAt: number;
}

export interface HadithBookMeta {
  id: string;
  name: string;
  arabicName: string;
  author: string;
  era: string;
  englishEdition: string;
  arabicEdition: string;
  totalHadithsApprox: number;
  tier: 'Sahihayn' | 'Sunan' | 'Classical';
  description: string;
}

export interface HadithItem {
  id: string;
  bookId: string;
  bookName: string;
  sectionNumber: number;
  sectionTitle: string;
  hadithNumber: string;
  arabic: string;
  english: string;
  narrator?: string;
  grade: string;
}

export interface BookmarkItem {
  id: string;
  type: 'quran' | 'hadith';
  referenceKey: string; // e.g. "2:255" or "bukhari:1"
  title: string;
  arabicSnippet: string;
  englishSnippet: string;
  surahNumber?: number;
  ayahNumber?: number;
  bookId?: string;
  createdAt: number;
}

export interface HifzCard {
  id: string;
  type: 'quran' | 'hadith';
  referenceKey: string;
  title: string;
  arabic: string;
  textTajweed?: string;
  translation: string;
  audioUrl?: string;
  surahNumber?: number;
  ayahNumber?: number;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: number; // epoch ms
  lastReviewedAt?: number;
  masteryPercent: number; // 0..100
  createdAt: number;
}

export interface ReflectionNote {
  id: string;
  referenceKey: string;
  title: string;
  content: string;
  updatedAt: number;
  createdAt: number;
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

export interface UserPreferences {
  theme: ThemeMode;
  script: ReadingScript;
  layout: ReadingLayout;
  arabicFontSize: number; // 24..46
  translationFontSize: number; // 14..22
  translationIds: number[]; // max 3
  showTranslation: boolean;
  showTranslationInMushaf: boolean;
  showTransliteration: boolean;
  autoScrollAudio: boolean;
  wordAudioOnTap: boolean;
  preferredTafsirId: number;
  reciter: ReciterId;
  playbackSpeed: number;
  prayerMethod: PrayerMethodKey;
  asrMadhab: AsrMadhab;
  prayerOffsets: {
    fajr: number;
    dhuhr: number;
    asr: number;
    maghrib: number;
    isha: number;
  };
  location: CityLocation;
  locationConfirmed?: boolean;
  dailyGoalUnit: DailyGoalUnit;
  dailyGoalTarget: number;
  khatamTargetDays: number;
  bookmarkFolders: BookmarkFolder[];
  pinnedVerses: PinnedVerse[];
  telemetryOptOut: boolean;
  notificationsEnabled: boolean;
  prayerReminderMinutes: 0 | 10 | 15;
  hifzReminderEnabled: boolean;
  membershipTier: MembershipTier;
  membershipStatus: MembershipStatus;
  membershipBillingCycle: BillingCycle;
  membershipTrialStartedAt: number;
  membershipTrialEndsAt: number;
  recitationVoiceEnabled: boolean;
  recitationCaptionsEnabled: boolean;
  recitationVoiceName: RecitationVoiceName;
  recitationFeedbackLanguage: RecitationFeedbackLanguage;
  recitationPace?: RecitationPace;
  prayerChimeEnabled?: boolean;
  mercifulConsistencyEnabled?: boolean;
  hijriOffsetDays?: number;
  autoNightMode?: boolean;
  elderComfort?: boolean;
  customIslamicEvents?: IslamicEventItem[];
  disabledEventReminders?: string[];
}

export interface BannerPayload {
  id: string;
  active: boolean;
  kind: 'seasonal' | 'announcement';
  title: string;
  body: string;
  ctaLabel?: string;
  ctaTab?: AppTab;
  ctaSurah?: number;
}

export type ScholarModelId =
  | 'gemini-3.5-flash-lite'
  | 'gemini-4-hydrogen'
  | 'gemini-4-neon'
  | 'gemini-4-argon'
  | 'gemini-4-carbon'
  | (string & {});
export type ScholarThinkingLevel = 'MINIMAL' | 'LOW' | 'MEDIUM' | 'HIGH';

export interface RemoteConfigValues {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  announcementBanner: BannerPayload | null;
  seasonalBanner: BannerPayload | null;
  aiScholarEnabled: boolean;
  aiScholarPrimaryModel: ScholarModelId;
  aiScholarFallbackModel: ScholarModelId;
  aiScholarThinkingLevel: ScholarThinkingLevel;
  aiRecitationModel: ScholarModelId;
  wordAudioEnabled: boolean;
  featureFlagWordByWord: boolean;
  featureFlagOfflineCache: boolean;
  aiRecitationEnabled: boolean;
  aiRecitationVoiceEnabled: boolean;
  aiRecitationFreeDailyQuota: number;
  premiumMembershipEnabled: boolean;
  curatedEventsOverlayJson?: string;
  platformVersionPolicyJson?: string;
  source: 'remote' | 'default';
}

export type TelemetryErrorSource =
  | 'error_boundary'
  | 'window_error'
  | 'unhandled_rejection'
  | 'api_error';

export interface PushRegistrationState {
  supported: boolean;
  vapidConfigured: boolean;
  permission: NotificationPermission | 'unsupported';
  tokenRegistered: boolean;
}

export interface ReadingProgress {
  currentStreak: number;
  longestStreak: number;
  lastReadDate: string; // YYYY-MM-DD
  todayVersesRead: number;
  todayPagesRead: number;
  todayMinutesRead: number;
  recentReadDates: string[]; // last 14 days YYYY-MM-DD
  lastSurahNumber: number;
  lastAyahNumber: number;
  completedJuz: number[]; // 1..30
  masteredNameIds: number[]; // 1..99
  aiRecitationCount: number;
  lastAiRecitationDate: string; // YYYY-MM-DD
  aiScholarCount: number;
  lastAiScholarDate: string; // YYYY-MM-DD
  aiRecitationVoiceCount: number;
  lastAiRecitationVoiceDate: string; // YYYY-MM-DD
  dailySalahLogs?: Record<string, DailySalahRecord>;
  recitationMistakeLog?: RecitationMistakeEntry[];
  graceDates?: string[];
  totalHasanatEstimate?: number;
  fastingLog?: Record<string, FastingEntry>;
  qadaCounts?: QadaCounts;
  jumuahCheck?: JumuahChecklistState;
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

export interface ReminderCategoryPrefs {
  sunnahFasts: boolean;
  jumuah: boolean;
  dailyAdhkar: boolean;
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

export interface LocalAppState {
  preferences: UserPreferences;
  progress: ReadingProgress;
  bookmarks: BookmarkItem[];
  hifzCards: HifzCard[];
  notes: ReflectionNote[];
  dhikrByDate: Record<string, DailyDhikrStat>;
  updatedAt: number;
}

export interface ScholarMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  contextLabel?: string;
  createdAt: number;
}

export type ToastVariant = 'info' | 'success' | 'warning' | 'error';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: number;
  title: string;
  description?: string;
  variant: ToastVariant;
  durationMs: number;
  action?: ToastAction;
}

export type PlatformTier =
  | 'web_pwa'
  | 'android'
  | 'ios'
  | 'desktop_win'
  | 'desktop_mac'
  | 'desktop_linux'
  | 'wear_os'
  | 'apple_watch'
  | 'android_tv'
  | 'apple_tv';

export type SyncTransport =
  | 'cloud_firestore'
  | 'wear_data_layer'
  | 'watch_connectivity'
  | 'tv_paired_channel';

export type SyncConnectionState =
  | 'connected_live'
  | 'synced_cached'
  | 'syncing'
  | 'standalone_offline'
  | 'pairing_pending'
  | 'stale_offline'
  | 'degraded_firestore'
  | 'auth_required'
  | 'revoked';

export type SyncCategoryKey =
  | 'prayerSchedule'
  | 'tasbeehAndAdhkar'
  | 'salahAndFastingLogs'
  | 'quranPosition'
  | 'hifzAndBookmarks'
  | 'preferencesAndTheme'
  | 'tvScheduleBoard';

export type DeviceCapability =
  | 'prayer_times'
  | 'qibla_compass'
  | 'tasbeeh_haptics'
  | 'quran_reader'
  | 'hifz_deck'
  | 'ai_scholar'
  | 'ai_recitation'
  | 'push_alerts'
  | 'tray_hotkey'
  | 'ten_foot_display'
  | 'offline_cache';

export interface LinkedDeviceRecord {
  id: string;
  ownerId: string;
  deviceName: string;
  platformTier: PlatformTier;
  appVersion: string;
  syncTransport: SyncTransport;
  pairingMode: 'account' | 'tethered' | 'household_tv' | 'masjid_tv';
  connectionState: SyncConnectionState;
  capabilities: DeviceCapability[];
  syncCategories: Record<SyncCategoryKey, boolean>;
  hostDeviceId?: string;
  scheduleId?: string;
  channelId?: string;
  revoked: boolean;
  lastSyncedAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface WatchPrayerSlot {
  id: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  name: string;
  arabicName: string;
  time: string;
  isNext: boolean;
}

export interface WatchPrayerSyncPayload {
  schemaVersion: 2;
  dateKey: string;
  cityName: string;
  hijriDate: string;
  calculationMethod: string;
  asrMadhab: 'shafi' | 'hanafi';
  sunrise: string;
  prayers: WatchPrayerSlot[];
  nextPrayerName: string;
  nextPrayerTime: string;
  qiblaBearing: number;
  latitude: number;
  longitude: number;
  salahCompletedToday?: Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', boolean>;
  updatedAtMs: number;
}

export type CanonicalDhikrPresetId =
  | 'subhanallah'
  | 'alhamdulillah'
  | 'allahuakbar'
  | 'astaghfirullah'
  | 'salawat'
  | 'subhanallah_wabihamdihi'
  | 'tahlil';

export interface WatchTasbeehDeltaPayload {
  type: 'tasbeeh_update' | 'tasbeeh_daily_snapshot';
  deviceId: string;
  dateKey: string;
  phraseId: CanonicalDhikrPresetId;
  count: number;
  delta: number;
  resetEpoch: number;
  dailyPhraseCounts?: Partial<Record<CanonicalDhikrPresetId, number>>;
  updatedAtMs: number;
}

export interface WatchAdapterCursor {
  deviceId: string;
  lastSeenCount: number;
  lastPhraseId: CanonicalDhikrPresetId | null;
  lastResetEpoch: number;
  lastUpdatedAtMs: number;
}

export interface PendingTvPairTarget {
  code: string;
  sessionId?: string;
  env?: string;
}

export interface TvPairingSession {
  sessionId: string;
  code: string;
  pollSecretHash: string;
  tvDeviceId: string;
  tvPlatform: 'android_tv' | 'apple_tv';
  env: 'development' | 'production';
  failedAttempts: number;
  status: 'pending' | 'claimed' | 'consumed' | 'locked' | 'expired';
  claimedByUid?: string;
  displayMode?: 'household' | 'masjid';
  scheduleId?: string;
  handoffChannelId?: string;
  consumedGraceUntil?: number;
  expiresAt: number;
  expireAt: unknown;
  createdAt: number;
}

export interface TvPairingCodeIndex {
  code: string;
  sessionId: string;
  env: 'development' | 'production';
  expiresAt: number;
  expireAt: unknown;
}

export interface TvChannelRecord {
  channelId: string;
  ownerUid: string;
  scheduleId: string;
  tvDeviceId: string;
  tvPlatform: 'android_tv' | 'apple_tv';
  env: 'development' | 'production';
  tokenHash: string;
  revoked: boolean;
  createdAt: number;
  lastPolledAt: number;
}

export interface SharedDisplaySchedule {
  id: string;
  ownerUid: string;
  displayMode: 'household' | 'masjid';
  displayTitle: string;
  location: {
    name: string;
    country: string;
    latitude: number;
    longitude: number;
    timeZone?: string;
    recommendedMethod: string;
  };
  prayerMethod: string;
  asrMadhab: 'shafi' | 'hanafi';
  prayerOffsets: {
    fajr: number;
    dhuhr: number;
    asr: number;
    maghrib: number;
    isha: number;
  };
  hijriOffsetDays: number;
  iqamahOffsetsMinutes?: {
    fajr: number;
    dhuhr: number;
    asr: number;
    maghrib: number;
    isha: number;
  };
  jumuahTime?: string;
  masjidNotice?: string;
  themeMode: 'dark' | 'oled' | 'mushaf' | 'elder';
  autoNightMode: boolean;
  elderComfort: boolean;
  channelRevokedVersion: number;
  updatedAt: number;
}

export type PublicSharedDisplaySchedule = Omit<SharedDisplaySchedule, 'ownerUid'>;

