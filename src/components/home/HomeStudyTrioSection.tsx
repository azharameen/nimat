import React from 'react';
import { ArrowRight, GraduationCap, Sparkle } from '@phosphor-icons/react';
import type { AsmaName, DailyLearningLesson } from '../../types/app';
import type { LearnSubTab } from '../../context/AppContext';
import { Button, SectionContainer, SurfaceCard } from '../ui';

interface HomeStudyTrioSectionProps {
  dailyName: AsmaName;
  masteredNamesCount: number;
  dailyLesson: DailyLearningLesson;
  onOpenLearnSection: (section: LearnSubTab) => void;
  onOpenScholar: () => void;
}

export const HomeStudyTrioSection: React.FC<HomeStudyTrioSectionProps> = ({
  dailyName,
  masteredNamesCount,
  dailyLesson,
  onOpenLearnSection,
  onOpenScholar,
}) => (
  <SectionContainer
    title="Study & Spiritual Growth"
    subtitle="Names of Allah, classical learning notes, and source-cited research"
  >
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 items-stretch">
      <SurfaceCard as="article" padding="md" className="flex flex-col justify-between">
        <div>
          <p className="text-xs text-ink-muted tabular-nums">
            Asma ul Husna · Name #{dailyName.number} of 99
          </p>
          <p dir="rtl" className="mt-3 text-right font-uthmani elder-arabic text-3xl text-accent">
            {dailyName.arabic}
          </p>
          <h3 className="mt-2 type-heading font-semibold text-ink">
            {dailyName.transliteration}
          </h3>
          <p className="text-sm font-medium text-gold">{dailyName.meaning}</p>
          <p className="mt-2 text-xs elder-body text-ink-muted leading-relaxed">
            {dailyName.reflection}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onOpenLearnSection('names')}
          className="mt-4 self-start px-2.5 text-accent hover:text-accent hover:underline"
        >
          <span>Explore All 99 Names ({masteredNamesCount}/99)</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Button>
      </SurfaceCard>

      <SurfaceCard as="article" padding="md" className="flex flex-col justify-between">
        <div>
          <p className="text-xs text-ink-muted">Daily Lesson · {dailyLesson.category}</p>
          <h3 className="mt-2 type-heading font-semibold text-ink">{dailyLesson.title}</h3>
          {dailyLesson.arabicTerm && (
            <p dir="rtl" className="mt-1.5 font-uthmani text-xl text-accent text-right">
              {dailyLesson.arabicTerm}
            </p>
          )}
          <p className="mt-2 text-xs text-ink-muted leading-relaxed">{dailyLesson.summary}</p>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenLearnSection('lessons')}
            className="px-2.5 text-accent hover:text-accent hover:underline"
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Read Lesson &amp; Practice</span>
          </Button>
          <span className="text-hairline-strong" aria-hidden="true">
            ·
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenLearnSection('topics')}
            className="px-2.5 text-ink-muted hover:text-accent"
          >
            <span>Life Topics</span>
            <ArrowRight className="w-3 h-3" />
          </Button>
        </div>
      </SurfaceCard>

      <SurfaceCard
        as="article"
        tone="subtle"
        padding="md"
        className="md:col-span-2 lg:col-span-1 flex flex-col justify-between"
      >
        <div>
          <p className="text-xs text-accent font-medium">Source-Cited Guidance</p>
          <h3 className="mt-2 type-heading font-semibold text-ink">AI Scholar</h3>
          <p className="mt-2 text-xs text-ink-muted leading-relaxed">
            Ask questions grounded in the Holy Quran, authentic Hadith collections, and classical tafsir — with clear Surah and Hadith citations.
          </p>
        </div>
        <Button variant="primary" fullWidth className="mt-5" onClick={onOpenScholar}>
          <Sparkle className="w-4 h-4" weight="duotone" />
          <span>Open AI Scholar</span>
        </Button>
      </SurfaceCard>
    </div>
  </SectionContainer>
);
