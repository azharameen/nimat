import type {
  SignInBenefitItem,
  SubscriptionAddonPack,
  SubscriptionCatalog,
  SubscriptionFeatureItem,
} from '../types/app';

export const DEFAULT_SUBSCRIPTION_ADDONS: SubscriptionAddonPack[] = [
  {
    id: 'voice_coach',
    title: 'Voice Coach Add-On',
    tagline: 'Spoken Gemini Teacher Voice + 5 Personas + Pace Calibration',
    description:
      'Hear gentle spoken Tajweed feedback after recitations, switch among 5 teacher personas (Kore, Charon, Zephyr, Puck, Fenrir), and unlock +10 daily Tajweed checks.',
    enabled: true,
    monthlyPrice: 69,
    annualPrice: 599,
    monthlyCheckoutUrl: '',
    annualCheckoutUrl: '',
    unlockedFeatures: [
      'ai_recitation_voice',
      'ai_recitation_personas',
      'ai_recitation_bilingual',
    ],
    recitationDailyBonus: 10,
    voiceDailyQuota: 20,
    scholarDailyBonus: 0,
    sortOrder: 10,
  },
  {
    id: 'deep_scholar',
    title: 'Deep Scholar Add-On',
    tagline: '+30 daily AI Scholar Q&As + Balagah & Root Research Mode',
    description:
      'Built for students of knowledge: adds +30 daily AI Scholar queries with deeper Arabic root, Balagah eloquence, and balanced multi-madhab comparative Fiqh depth.',
    enabled: true,
    monthlyPrice: 49,
    annualPrice: 449,
    monthlyCheckoutUrl: '',
    annualCheckoutUrl: '',
    unlockedFeatures: [],
    recitationDailyBonus: 0,
    voiceDailyQuota: 0,
    scholarDailyBonus: 30,
    sortOrder: 20,
  },
  {
    id: 'extra_quota',
    title: 'Extra Quota Boost',
    tagline: '+15 AI Recitation checks & +15 AI Scholar questions every day',
    description:
      'Ideal for Ramadan, Hifz sprints, or study groups—stacks cleanly onto Free Forever or Plus Core whenever you want higher daily limits.',
    enabled: true,
    monthlyPrice: 39,
    annualPrice: 349,
    monthlyCheckoutUrl: '',
    annualCheckoutUrl: '',
    unlockedFeatures: [],
    recitationDailyBonus: 15,
    voiceDailyQuota: 0,
    scholarDailyBonus: 15,
    sortOrder: 30,
  },
];

export const DEFAULT_SUBSCRIPTION_FEATURES: SubscriptionFeatureItem[] = [
  {
    id: 'sacred_quran_reader',
    category: 'sacred',
    title: 'Complete Holy Quran, Calm Mode & Tafsir',
    description:
      'Verse-by-Verse, Word-by-Word, Calm Mushaf Focus Mode, and classical Tafsirs completely free without ads.',
    enabled: true,
    accessMode: 'free_unlimited',
    freeDailyQuota: 999,
    plusDailyQuota: 999,
    freeSummaryOverride: '100% Free Forever',
    plusSummaryOverride: '100% Free Forever',
    highlightInFreeCard: true,
    highlightInPlusCard: false,
    showInComparison: true,
    lockedFreeForever: true,
    sortOrder: 10,
  },
  {
    id: 'sacred_hadith_library',
    category: 'sacred',
    title: 'Authentic Hadith & Topic Explorer',
    description:
      'Sahih al-Bukhari, Muslim, Sunan, Forty Nawawi, plus curated life-guidance topics linking Quran & Hadith.',
    enabled: true,
    accessMode: 'free_unlimited',
    freeDailyQuota: 999,
    plusDailyQuota: 999,
    freeSummaryOverride: '100% Free Forever',
    plusSummaryOverride: '100% Free Forever',
    highlightInFreeCard: true,
    highlightInPlusCard: false,
    showInComparison: true,
    lockedFreeForever: true,
    sortOrder: 20,
  },
  {
    id: 'sacred_hifz_worship',
    category: 'sacred',
    title: 'Daily Salah Log, Hifz, Prayer Times & Mistake Drills',
    description:
      '5-prayer Salah tracker, merciful consistency streaks, 172-city offline prayer times, Qibla, and free Tajweed mistake history.',
    enabled: true,
    accessMode: 'free_unlimited',
    freeDailyQuota: 999,
    plusDailyQuota: 999,
    freeSummaryOverride: '100% Free Forever',
    plusSummaryOverride: '100% Free Forever',
    highlightInFreeCard: true,
    highlightInPlusCard: false,
    showInComparison: true,
    lockedFreeForever: true,
    sortOrder: 30,
  },
  {
    id: 'sacred_offline_sync',
    category: 'sacred',
    title: 'Offline Reading, Privacy & Multi-Device Sync',
    description:
      'Ad-free offline caching, zero GPS tracking required, and unlimited Google Cloud Sync across phone and desktop.',
    enabled: true,
    accessMode: 'free_unlimited',
    freeDailyQuota: 999,
    plusDailyQuota: 999,
    freeSummaryOverride: 'Included, ad-free',
    plusSummaryOverride: 'Included, ad-free',
    highlightInFreeCard: false,
    highlightInPlusCard: false,
    showInComparison: true,
    lockedFreeForever: true,
    sortOrder: 40,
  },
  {
    id: 'ai_recitation_tutor',
    category: 'ai_tutor',
    title: 'AI Recitation Tutor & Pace-Aware Tajweed',
    description:
      'Multimodal Gemini audio check with Tahqiq/Tadwir/Hadr pace calibration, Blur-to-Recite testing, and Makharij scoring.',
    enabled: true,
    accessMode: 'metered_free_plus_unlimited',
    freeDailyQuota: 3,
    plusDailyQuota: 15,
    freeSummaryOverride: '',
    plusSummaryOverride: '',
    highlightInFreeCard: true,
    highlightInPlusCard: true,
    showInComparison: true,
    lockedFreeForever: false,
    sortOrder: 50,
  },
  {
    id: 'ai_recitation_voice',
    category: 'ai_tutor',
    title: 'Spoken AI Teacher Voice (Gemini TTS)',
    description:
      'Hear spoken corrective coaching alongside bilingual captions (20 spoken replies/day with Voice Coach Add-On).',
    enabled: true,
    accessMode: 'plus_only',
    freeDailyQuota: 0,
    plusDailyQuota: 0,
    freeSummaryOverride: 'Written coaching & captions',
    plusSummaryOverride: 'Voice Coach Add-On (20/day)',
    highlightInFreeCard: false,
    highlightInPlusCard: false,
    showInComparison: true,
    lockedFreeForever: false,
    sortOrder: 60,
  },
  {
    id: 'ai_recitation_personas',
    category: 'ai_tutor',
    title: '5 Specialized Teacher Voice Personas',
    description:
      'Choose among Kore, Charon, Zephyr, Puck, and Fenrir spoken teacher styles inside the Voice Coach Add-On.',
    enabled: true,
    accessMode: 'plus_only',
    freeDailyQuota: 0,
    plusDailyQuota: 0,
    freeSummaryOverride: 'Written coaching',
    plusSummaryOverride: 'Voice Coach Add-On',
    highlightInFreeCard: false,
    highlightInPlusCard: false,
    showInComparison: true,
    lockedFreeForever: false,
    sortOrder: 70,
  },
  {
    id: 'ai_recitation_bilingual',
    category: 'ai_tutor',
    title: 'Arabic & Bilingual Recitation Coaching',
    description:
      'Receive Tajweed explanations in Classical Arabic or side-by-side English & Arabic (included in Plus Core & Voice Coach).',
    enabled: true,
    accessMode: 'plus_only',
    freeDailyQuota: 0,
    plusDailyQuota: 0,
    freeSummaryOverride: 'English coaching',
    plusSummaryOverride: 'Included in Plus Core',
    highlightInFreeCard: false,
    highlightInPlusCard: true,
    showInComparison: true,
    lockedFreeForever: false,
    sortOrder: 75,
  },
  {
    id: 'ai_scholar_qa',
    category: 'scholar',
    title: 'AI Scholar Source-Cited Q&A & Balagah',
    description:
      'Ask Quran and Hadith questions with clickable Surah:Ayah citations, Arabic root breakdowns, and multi-madhab balance.',
    enabled: true,
    accessMode: 'metered_free_plus_unlimited',
    freeDailyQuota: 5,
    plusDailyQuota: 20,
    freeSummaryOverride: '',
    plusSummaryOverride: '',
    highlightInFreeCard: true,
    highlightInPlusCard: true,
    showInComparison: true,
    lockedFreeForever: false,
    sortOrder: 80,
  },
  {
    id: 'supporter_sadaqah_mission',
    category: 'supporter',
    title: 'Sustains Ad-Free Global Quran Access',
    description:
      'Plus Core and modular Add-Ons fund cloud AI compute so sacred scripture, Salah tools, and mistake logs stay 100% ad-free.',
    enabled: true,
    accessMode: 'plus_only',
    freeDailyQuota: 0,
    plusDailyQuota: 0,
    freeSummaryOverride: 'Ad-free forever',
    plusSummaryOverride: 'Sustains free core',
    highlightInFreeCard: false,
    highlightInPlusCard: true,
    showInComparison: true,
    lockedFreeForever: false,
    sortOrder: 90,
  },
];

export interface CompetitorBenchmarkRow {
  provider: string;
  priceIndia: string;
  model: string;
  painSolvedHere: string;
}

export const COMPETITOR_BENCHMARKS: ReadonlyArray<CompetitorBenchmarkRow> = [
  {
    provider: 'Nimat Plus Core',
    priceIndia: '₹79/mo · ₹699/yr',
    model: 'Ad-free core + modular Add-Ons (₹39–₹69/mo)',
    painSolvedHere: 'Pay only for features you actually use; mistake logs & Salah tools stay free',
  },
  {
    provider: 'Tarteel AI',
    priceIndia: '~₹499/mo (India App Store)',
    model: 'Single all-in AI paywall; mistake log gated',
    painSolvedHere: '84% lower entry price, pace calibration (Tahqiq/Hadr), & free mistake ledger',
  },
  {
    provider: 'Muslim Pro + Qalbox',
    priceIndia: '₹69–₹150/mo + ads on Free',
    model: 'Ad-supported utility + bundled video streaming',
    painSolvedHere: 'Zero ads forever, zero streaming bloat, & 172-city offline/no-GPS privacy',
  },
  {
    provider: 'Bayyinah TV',
    priceIndia: '~₹460/mo · ₹4,600/yr',
    model: 'High course paywall + strict device limits',
    painSolvedHere: 'Deep Balagah/root Q&A via ₹49/mo add-on + unlimited multi-device sync',
  },
  {
    provider: 'Quranly / Pillars',
    priceIndia: '~$4.99/mo (Quranly) · Free utility (Pillars)',
    model: 'Separate habit streak or Salah tracker apps',
    painSolvedHere: 'Combines Pillars Salah log + Hasanat uplift with merciful grace-day streaks',
  },
];

export const DEFAULT_SIGN_IN_BENEFITS_TITLE = 'Free with Google Sign-In';
export const DEFAULT_SIGN_IN_BENEFITS_SUBTITLE =
  'Quran, Tafsir, Hadith, Hifz, Salah Log, and Tajweed Mistake Drills stay open for guests. Signing in adds:';

export const DEFAULT_SIGN_IN_BENEFITS: SignInBenefitItem[] = [
  {
    id: 'signin_cloud_sync',
    title: 'Multi-Device Cloud Sync (No Device Limits)',
    description:
      'Sync bookmarks, Hifz decks, Salah logs, mistake drills, and reading rhythm seamlessly across phone, tablet, and desktop.',
    enabled: true,
    sortOrder: 10,
  },
  {
    id: 'signin_daily_ai_quota',
    title: 'Free Daily AI Study & Recitation Quota',
    description:
      'Includes 3 daily AI Recitation Tajweed checks and 5 daily AI Scholar Q&As at ₹0—with zero ads.',
    enabled: true,
    sortOrder: 20,
  },
  {
    id: 'signin_plus_eligibility',
    title: 'Modular Plus Core & Add-On Readiness',
    description:
      'Link your Account ID to activate Plus Core (₹79/mo) or mix-and-match only the Voice, Scholar, or Quota packs you want.',
    enabled: true,
    sortOrder: 30,
  },
];

export const DEFAULT_SUBSCRIPTION_CATALOG: SubscriptionCatalog = {
  premiumMembershipEnabled: true,
  interactivePreviewEnabled: false,
  trialEnabled: false,
  trialDays: 7,
  currencyCode: 'INR',
  currencySymbol: '₹',
  monthlyPrice: 79,
  annualPrice: 699,
  monthlyCheckoutUrl: '',
  annualCheckoutUrl: '',
  promoBanner: '',
  sacredCommitmentText:
    'The Holy Quran, Calm Mushaf, Tafsir, Hadith, Topic Explorer, Hifz, Daily Salah Log, Prayer Times (zero-GPS offline option), and Tajweed Mistake Drills stay 100% free forever without ads.',
  freePlanTitle: 'Free Forever',
  freePlanTagline: 'Complete sacred texts, Salah log, mistake drills & starter AI quota',
  plusPlanTitle: 'Plus Core',
  plusPlanTagline: '15 daily AI Tajweed checks, 20 Scholar Q&As & Arabic coaching',
  signInBenefitsTitle: DEFAULT_SIGN_IN_BENEFITS_TITLE,
  signInBenefitsSubtitle: DEFAULT_SIGN_IN_BENEFITS_SUBTITLE,
  signInBenefits: DEFAULT_SIGN_IN_BENEFITS,
  features: DEFAULT_SUBSCRIPTION_FEATURES,
  addons: DEFAULT_SUBSCRIPTION_ADDONS,
};

export interface CurrencyPreset {
  code: string;
  symbol: string;
  locale: string;
  label: string;
}

export const CURRENCY_PRESETS: ReadonlyArray<CurrencyPreset> = [
  { code: 'INR', symbol: '₹', locale: 'en-IN', label: 'INR (₹) · India' },
  { code: 'USD', symbol: '$', locale: 'en-US', label: 'USD ($)' },
  { code: 'AED', symbol: 'AED ', locale: 'en-AE', label: 'AED' },
  { code: 'SAR', symbol: 'SAR ', locale: 'en-SA', label: 'SAR' },
  { code: 'GBP', symbol: '£', locale: 'en-GB', label: 'GBP (£)' },
  { code: 'EUR', symbol: '€', locale: 'en-IE', label: 'EUR (€)' },
];

const CURRENCY_LOCALE_BY_CODE: Record<string, string> = {
  INR: 'en-IN',
  USD: 'en-US',
  GBP: 'en-GB',
  EUR: 'en-IE',
  AED: 'en-AE',
  SAR: 'en-SA',
  MYR: 'ms-MY',
  IDR: 'id-ID',
  SGD: 'en-SG',
  PKR: 'en-PK',
  BDT: 'en-BD',
};

export function resolveLocaleForCurrency(currencyCode?: string, symbol?: string): string | undefined {
  const code = (currencyCode ?? '').trim().toUpperCase();
  if (code && CURRENCY_LOCALE_BY_CODE[code]) {
    return CURRENCY_LOCALE_BY_CODE[code];
  }
  if ((symbol ?? '').trim() === '₹') {
    return 'en-IN';
  }
  return undefined;
}
