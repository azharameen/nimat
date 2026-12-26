import type { IslamicEventItem } from '../data/islamicEvents';
import type { BillingCycle, MembershipStatus, MembershipTier } from './entitlements';
import type {
  BookmarkFolder,
  BookmarkItem,
  DailyGoalUnit,
  HifzCard,
  PinnedVerse,
  ReadingLayout,
  ReadingScript,
  RecitationFeedbackLanguage,
  RecitationMistakeEntry,
  RecitationPace,
  RecitationVoiceName,
  ReciterId,
  ReflectionNote,
} from './quran';
import type {
  AsrMadhab,
  CityLocation,
  DailyDhikrStat,
  DailySalahRecord,
  FardDutiesAlerts,
  FastingEntry,
  JumuahChecklistState,
  PerPrayerAlerts,
  PrayerMethodKey,
  QadaCounts,
  ReminderCategoryPrefs,
} from './worship';

export type PrayerSoundMode = 'system' | 'chime' | 'adhan' | 'silent';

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
  | 'settings'
  | 'admin';

export type ThemeMode =
  | 'mushaf'
  | 'light'
  | 'sepia'
  | 'sage'
  | 'elder'
  | 'kids'
  | 'dark'
  | 'oled';

export interface PersonalProfile {
  preferredName: string; // max 60 chars, '' falls back to account name or neutral greeting
  wakeTime: string; // 24h HH:mm local time
  sleepTime: string; // 24h HH:mm local time
  heightCm: number; // e.g. 170 cm
  weightKg: number; // e.g. 70 kg
  age: number; // e.g. 30
  gender: 'male' | 'female' | 'unspecified';
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'active';
  setupCompletedAt: number; // epoch ms (0 = not completed yet)
  welcomeDismissedAt: number; // epoch ms (0 = not dismissed)
  updatedAt?: number; // epoch ms for deterministic multi-device merge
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
  prayerSoundMode?: PrayerSoundMode;
  fardDndBypassEnabled?: boolean;
  fardSilentVibrateOnly?: boolean;
  perPrayerAlerts?: PerPrayerAlerts;
  fardDutiesAlerts?: FardDutiesAlerts;
  reminderCategories?: ReminderCategoryPrefs;
  masjidQuietEnabled?: boolean;
  masjidAutoSilenceDevice?: boolean;
  hapticsEnabled?: boolean;
  mercifulConsistencyEnabled?: boolean;
  hijriOffsetDays?: number;
  autoNightMode?: boolean;
  elderComfort?: boolean;
  customIslamicEvents?: IslamicEventItem[];
  disabledEventReminders?: string[];
  personalProfile?: PersonalProfile;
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
  exactAlarmGranted?: boolean;
  dndPolicyGranted?: boolean;
  timeSensitiveGranted?: boolean;
  ringerMode?: 'normal' | 'vibrate' | 'silent' | 'unknown';
  dndActive?: boolean;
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

export interface LocalAppState {
  preferences: UserPreferences;
  progress: ReadingProgress;
  bookmarks: BookmarkItem[];
  hifzCards: HifzCard[];
  notes: ReflectionNote[];
  dhikrByDate: Record<string, DailyDhikrStat>;
  updatedAt: number;
}

export type ScholarAttachmentType = 'image' | 'document' | 'scripture';

export interface ScriptureReferenceData {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  textArabic?: string;
  textTranslation?: string;
}

export interface ScholarAttachment {
  id: string;
  type: ScholarAttachmentType;
  name: string;
  mimeType?: string;
  data?: string;
  previewUrl?: string;
  sizeBytes?: number;
  scriptureRef?: ScriptureReferenceData;
}

export type MadhhabOption =
  | 'balanced'
  | 'hanafi'
  | 'maliki'
  | 'shafii'
  | 'hanbali';

export type ResponseDepth = 'standard' | 'concise' | 'deep';

export interface ScholarContextSettings {
  madhhab: MadhhabOption;
  depth: ResponseDepth;
}

export interface ScholarMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  contextLabel?: string;
  createdAt: number;
  attachments?: ScholarAttachment[];
  contextSettings?: ScholarContextSettings;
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
