import type {
  MadhhabOption,
  ResponseDepth,
  ScholarAttachment,
  ScholarAttachmentType,
  ScholarContextSettings,
  ScholarMessage,
  ScriptureReferenceData,
} from '../../types/navigation';

export type {
  MadhhabOption,
  ResponseDepth,
  ScholarAttachment,
  ScholarAttachmentType,
  ScholarContextSettings,
  ScholarMessage,
  ScriptureReferenceData,
};

export interface StarterTopic {
  title: string;
  prompt: string;
  badge?: string;
}

export const STARTER_TOPICS: ReadonlyArray<StarterTopic> = [
  {
    title: 'Patience & Calm in Hardship',
    prompt:
      'What does the Quran and authentic Hadith teach about finding calm and patience (Sabr) during difficult trials?',
    badge: 'Spiritual Well-being',
  },
  {
    title: 'Virtues of Surah Al-Kahf on Friday',
    prompt:
      'Explain the authentic Hadiths and key themes of reading Surah Al-Kahf on Fridays.',
    badge: 'Sunnah Practice',
  },
  {
    title: 'Etiquettes of Sincere Dua',
    prompt:
      'What are the Sunnah etiquettes and best times for making Dua according to authentic Hadith and Quran?',
    badge: 'Worship & Adhkar',
  },
  {
    title: 'Building a Sustainable Hifz Routine',
    prompt:
      'Share practical, Sunnah-aligned habits and classical scholarly advice for memorizing the Quran consistently.',
    badge: 'Quran Study',
  },
];

export const MADHHAB_CONFIG: ReadonlyArray<{
  id: MadhhabOption;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'balanced',
    label: 'Balanced (Majority Consensus)',
    shortLabel: 'Balanced',
    description: 'Majority Sunni consensus and balanced scholarly synthesis across schools.',
  },
  {
    id: 'hanafi',
    label: 'Hanafi Fiqh',
    shortLabel: 'Hanafi',
    description: 'Imam Abu Hanifa school (Qiyas, Istihsan & classical Hanafi legal reasoning).',
  },
  {
    id: 'maliki',
    label: 'Maliki Fiqh',
    shortLabel: 'Maliki',
    description: 'Imam Malik school (Amal of Madinah, Maslahah Mursalah & consensus).',
  },
  {
    id: 'shafii',
    label: 'Shafi‘i Fiqh',
    shortLabel: 'Shafi‘i',
    description: 'Imam ash-Shafi‘i school (Usul al-Fiqh & authentic Sunnah methodology).',
  },
  {
    id: 'hanbali',
    label: 'Hanbali Fiqh',
    shortLabel: 'Hanbali',
    description: 'Imam Ahmad ibn Hanbal school (Primary text adherence & Athar of Sahabah).',
  },
];

export const DEPTH_CONFIG: ReadonlyArray<{
  id: ResponseDepth;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'standard',
    label: 'Standard Answer',
    shortLabel: 'Standard',
    description: 'Comprehensive evidence, explanation, and practical reflection (~250–400 words).',
  },
  {
    id: 'concise',
    label: 'Concise Summary',
    shortLabel: 'Concise',
    description: 'Direct bottom-line answer with primary scripture citations (~120–200 words).',
  },
  {
    id: 'deep',
    label: 'Deep Study (Roots & Rulings)',
    shortLabel: 'Deep Study',
    description: 'Arabic root analysis, Balagah nuances, and comparative jurisprudence (~400–600 words).',
  },
];

export const FOLLOW_UP_PROMPTS = [
  {
    label: 'Cite related Quran verses',
    prompt: 'Please cite 2–3 additional related Quranic verses (with Surah:Ayah) that reinforce this topic.',
  },
  {
    label: 'Give practical daily steps',
    prompt: 'Summarize 3 practical, Sunnah-aligned daily steps I can apply from this guidance.',
  },
  {
    label: 'Compare classical scholarly views',
    prompt: 'Summarize how the classical scholars and mainstream Madhhabs approached this question.',
  },
] as const;
