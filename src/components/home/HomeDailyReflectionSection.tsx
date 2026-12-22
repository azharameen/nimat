import React from 'react';
import { ArrowRight, Books, Brain, ShareNetwork, Sparkle } from '@phosphor-icons/react';
import type { DAILY_VERSES } from '../../data/surahs';
import type { HadithItem, ShareableScripture } from '../../types/app';
import { Button, SectionContainer, SurfaceCard } from '../ui';

export type DailyVerseItem = (typeof DAILY_VERSES)[number];

interface HomeDailyReflectionSectionProps {
  dailyVerse: DailyVerseItem;
  dailyHadith: HadithItem;
  onOpenSurahAtAyah: (surahNumber: number, ayahNumber: number) => void;
  onAskScholarWithContext: (prompt: string, context: string, label: string) => void;
  onOpenShareCard: (item: ShareableScripture) => void;
  onBrowseHadith: () => void;
  onAddToHifz: (item: {
    id: string;
    type: 'quran' | 'hadith';
    referenceKey: string;
    title: string;
    arabic: string;
    translation: string;
  }) => void;
}

export const HomeDailyReflectionSection: React.FC<HomeDailyReflectionSectionProps> = ({
  dailyVerse,
  dailyHadith,
  onOpenSurahAtAyah,
  onAskScholarWithContext,
  onOpenShareCard,
  onBrowseHadith,
  onAddToHifz,
}) => (
  <SectionContainer
    title="Daily Reflection"
    subtitle="Curated Quranic verse and authentic Prophetic narration for contemplation"
  >
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-stretch">
      <SurfaceCard
        as="article"
        padding="md"
        className="lg:col-span-7 flex flex-col justify-between"
      >
        <div>
          <p className="text-xs text-ink-muted tabular-nums">
            Daily Verse · Surah {dailyVerse.surahName} ({dailyVerse.surahNumber}:
            {dailyVerse.ayahNumber})
          </p>
          <p
            dir="rtl"
            className="mt-3 text-right font-uthmani elder-arabic text-2xl sm:text-[28px] leading-[2.15] text-ink"
          >
            {dailyVerse.arabic}
          </p>
          <p className="mt-3 font-display elder-body text-base sm:text-[17px] text-ink leading-relaxed max-w-[65ch]">
            “{dailyVerse.translation}”
          </p>
          <p className="mt-2 text-xs sm:text-sm elder-body text-ink-muted leading-relaxed max-w-[65ch]">
            {dailyVerse.reflection}
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-hairline flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenSurahAtAyah(dailyVerse.surahNumber, dailyVerse.ayahNumber)}
            className="px-2.5 text-accent hover:text-accent hover:underline"
          >
            <span>Read in Context</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
          <span className="text-hairline-strong" aria-hidden="true">
            ·
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              onAskScholarWithContext(
                `Share deeper tafsir and practical guidance for Surah ${dailyVerse.surahName} (${dailyVerse.surahNumber}:${dailyVerse.ayahNumber}).`,
                `${dailyVerse.arabic}\n${dailyVerse.translation}`,
                `Surah ${dailyVerse.surahName} ${dailyVerse.surahNumber}:${dailyVerse.ayahNumber}`,
              )
            }
            className="px-2.5 text-ink-muted hover:text-ink"
          >
            <Sparkle className="w-3.5 h-3.5" weight="duotone" />
            <span>Ask AI Scholar</span>
          </Button>
          <span className="text-hairline-strong" aria-hidden="true">
            ·
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              onOpenShareCard({
                kind: 'quran',
                arabic: dailyVerse.arabic,
                translation: dailyVerse.translation,
                citation: `Surah ${dailyVerse.surahName} (${dailyVerse.surahNumber}:${dailyVerse.ayahNumber})`,
                subtitle: 'Noble Quran · Daily Verse',
              })
            }
            className="px-2.5 text-ink-muted hover:text-ink"
          >
            <ShareNetwork className="w-3.5 h-3.5" />
            <span>Share</span>
          </Button>
        </div>
      </SurfaceCard>

      <SurfaceCard
        as="article"
        padding="md"
        className="lg:col-span-5 flex flex-col justify-between"
      >
        <div>
          <p className="text-xs text-ink-muted">
            Daily Hadith · {dailyHadith.bookName} #{dailyHadith.hadithNumber} ·{' '}
            <span className="text-gold font-medium">{dailyHadith.grade}</span>
          </p>
          <p
            dir="rtl"
            className="mt-3 text-right font-uthmani elder-arabic text-xl sm:text-2xl leading-[2.1] text-ink"
          >
            {dailyHadith.arabic}
          </p>
          <p className="mt-3 text-sm sm:text-[15px] elder-body text-ink leading-relaxed max-w-[60ch]">
            “{dailyHadith.english}”
          </p>
          {dailyHadith.narrator && (
            <p className="mt-2 text-xs text-ink-muted">Narrated by {dailyHadith.narrator}</p>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-hairline flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBrowseHadith}
            className="px-2.5 text-accent hover:text-accent hover:underline"
          >
            <Books className="w-3.5 h-3.5" weight="duotone" />
            <span>Browse Hadith</span>
          </Button>
          <span className="text-hairline-strong" aria-hidden="true">
            ·
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              onAddToHifz({
                id: `hadith_${dailyHadith.id}`,
                type: 'hadith',
                referenceKey: dailyHadith.id,
                title: `${dailyHadith.bookName} · #${dailyHadith.hadithNumber}`,
                arabic: dailyHadith.arabic,
                translation: dailyHadith.english,
              })
            }
            className="px-2.5 text-ink-muted hover:text-ink"
          >
            <Brain className="w-3.5 h-3.5" />
            <span>Add to Hifz</span>
          </Button>
          <span className="text-hairline-strong" aria-hidden="true">
            ·
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              onOpenShareCard({
                kind: 'hadith',
                arabic: dailyHadith.arabic,
                translation: dailyHadith.english,
                citation: `${dailyHadith.bookName} #${dailyHadith.hadithNumber}`,
                subtitle: dailyHadith.narrator
                  ? `Narrated by ${dailyHadith.narrator} · ${dailyHadith.grade}`
                  : dailyHadith.grade,
              })
            }
            className="px-2.5 text-ink-muted hover:text-ink"
          >
            <ShareNetwork className="w-3.5 h-3.5" />
            <span>Share</span>
          </Button>
        </div>
      </SurfaceCard>
    </div>
  </SectionContainer>
);
