import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from '@phosphor-icons/react';
import {
  ASMA_UL_HUSNA,
  DAILY_LEARNING_LESSONS,
  LIFE_GUIDANCE_TOPICS,
} from '../data/islamicKnowledge';
import { type LearnSubTab, useApp } from '../context/AppContext';
import { useFilteredList } from '../hooks/useReusableLogic';
import { setPendingHubTab, setPendingWorshipTarget } from '../utils/navigationRoutes';
import { PracticeGuidesHub } from './worship/PracticeGuidesHub';
import { PageHeader, ScrollArea, SearchBar, SurfaceCard } from './ui';

type LearnStudyTab = 'guides' | 'lessons' | 'topics';

function toStudyTab(tab: LearnSubTab): LearnStudyTab {
  if (tab === 'lessons' || tab === 'topics' || tab === 'guides') return tab;
  return 'guides';
}

const SECTION_META: Record<LearnStudyTab, { kicker: string; title: string }> = {
  guides: {
    kicker: 'Multi-Madhhab Reference · Hanafi & Majority Notes · Offline Ready',
    title: 'Practice & Fiqh Guides',
  },
  lessons: {
    kicker: 'Tajweed · Arabic Roots · Seerah · Tadabbur',
    title: 'Daily Lessons',
  },
  topics: {
    kicker: 'Quran · Authentic Hadith · 99 Names of Allah',
    title: 'Life Guidance Topics',
  },
};

export const DailyLearningView: React.FC<{
  initialSection?: LearnSubTab;
}> = ({ initialSection = 'guides' }) => {
  const {
    openSurahAtAyah,
    openHadithBook,
    askScholarWithContext,
    setActiveTab,
    targetLearnSection,
  } = useApp();

  const [section, setSection] = useState<LearnStudyTab>(() => toStudyTab(initialSection));
  const [topicQuery, setTopicQuery] = useState('');
  const [lessonFilter, setLessonFilter] = useState<
    'All' | 'Tajweed' | 'Arabic Root' | 'Seerah' | 'Tadabbur'
  >('All');

  const didMountSectionRef = useRef(false);

  useEffect(() => {
    setSection(toStudyTab(initialSection));
  }, [initialSection]);

  useEffect(() => {
    if (!didMountSectionRef.current) {
      didMountSectionRef.current = true;
      return;
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [section]);

  useEffect(() => {
    if (!targetLearnSection) return;
    if (targetLearnSection.section === 'names') {
      setPendingWorshipTarget({
        tab: 'dhikr',
        dhikrMode: 'names',
        query: targetLearnSection.nameQuery ?? '',
      });
      setActiveTab('worship');
      return;
    }
    if (targetLearnSection.section === 'khatam') {
      setPendingHubTab('goals');
      setActiveTab('hub');
      return;
    }
    if (targetLearnSection.section === 'insights') {
      setPendingHubTab('stats');
      setActiveTab('hub');
      return;
    }
    if (targetLearnSection.section === 'bookmarks') {
      setPendingHubTab('saved');
      setActiveTab('hub');
      return;
    }
    setSection(toStudyTab(targetLearnSection.section));
  }, [targetLearnSection, setActiveTab]);

  const filteredLessons = useMemo(() => {
    if (lessonFilter === 'All') return DAILY_LEARNING_LESSONS;
    return DAILY_LEARNING_LESSONS.filter((l) => l.category === lessonFilter);
  }, [lessonFilter]);

  const { filtered: filteredTopics } = useFilteredList(
    LIFE_GUIDANCE_TOPICS,
    topicQuery,
    (t, q, raw) =>
      t.title.toLowerCase().includes(q) ||
      t.summary.toLowerCase().includes(q) ||
      t.arabicTitle.includes(raw) ||
      t.hadithKeywords.some((kw) => kw.toLowerCase().includes(q)),
  );

  const meta = SECTION_META[section];

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader kicker={meta.kicker} title={meta.title} />

      {/* MULTI-MADHHAB PRACTICE & FIQH GUIDES HUB */}
      {section === 'guides' && <PracticeGuidesHub />}

      {/* DAILY LEARNING LESSONS */}
      {section === 'lessons' && (
        <div className="space-y-3.5">
          <ScrollArea orientation="horizontal" hideScrollbar fadeSize={16} className="pb-1">
            <div className="flex items-center gap-1.5">
              {(['All', 'Tajweed', 'Arabic Root', 'Seerah', 'Tadabbur'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setLessonFilter(cat)}
                  className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-[var(--ds-radius-control)] text-xs font-medium border whitespace-nowrap shrink-0 transition-colors active:scale-[0.97] ${
                    lessonFilter === cat
                      ? 'bg-accent text-accent-ink border-transparent'
                      : 'bg-surface border-hairline-strong text-ink-muted hover:text-ink'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </ScrollArea>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {filteredLessons.map((lesson) => (
              <SurfaceCard
                key={lesson.id}
                as="article"
                padding="md"
                className="flex flex-col justify-between space-y-3.5"
              >
                <div>
                  <p className="text-[11px] text-ink-muted">
                    {lesson.category} · {lesson.source}
                  </p>
                  <div className="mt-1.5 flex items-baseline justify-between gap-3">
                    <h2 className="type-heading font-semibold text-ink">{lesson.title}</h2>
                    {lesson.arabicTerm && (
                      <span dir="rtl" className="font-uthmani text-xl text-accent shrink-0">
                        {lesson.arabicTerm}
                      </span>
                    )}
                  </div>
                  <p className="mt-2.5 text-sm text-ink-body leading-relaxed max-w-[65ch]">
                    {lesson.explanation}
                  </p>
                </div>

                <div className="pt-3 border-t border-hairline">
                  <p className="text-[11px] font-semibold text-accent">Today’s Practice</p>
                  <p className="mt-0.5 text-xs text-ink-muted leading-relaxed max-w-[65ch]">
                    {lesson.actionStep}
                  </p>
                </div>
              </SurfaceCard>
            ))}
          </div>
        </div>
      )}

      {/* UNIFIED LIFE-GUIDANCE TOPIC EXPLORER */}
      {section === 'topics' && (
        <div className="space-y-3.5">
          <SurfaceCard
            padding="md"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-ink">
                Unified Quran, Hadith &amp; 99 Names Topic Explorer
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Jump straight from real-life situations to primary Quranic verses, authentic Hadiths, and Names of Allah.
              </p>
            </div>
            <SearchBar
              value={topicQuery}
              onChange={setTopicQuery}
              placeholder="Search topics (Patience, Rizq, Grief…)"
              primaryShortcutTarget
              shortcutHint="/"
              resultCount={filteredTopics.length}
              totalCount={LIFE_GUIDANCE_TOPICS.length}
              size="sm"
              className="w-full sm:w-68 shrink-0"
            />
          </SurfaceCard>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {filteredTopics.map((topic) => {
              const linkedNames = topic.nameNumbers
                .map((num) => ASMA_UL_HUSNA.find((n) => n.number === num))
                .filter((n): n is NonNullable<typeof n> => Boolean(n));

              return (
                <SurfaceCard
                  key={topic.id}
                  as="article"
                  padding="md"
                  className="flex flex-col justify-between space-y-3.5"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-accent">
                          Quran · Hadith · Names of Allah
                        </p>
                        <h3 className="mt-0.5 type-heading font-semibold text-ink">
                          {topic.title}
                        </h3>
                      </div>
                      <span dir="rtl" className="font-uthmani text-xl text-gold shrink-0">
                        {topic.arabicTitle}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm elder-body text-ink-body leading-relaxed">
                      {topic.summary}
                    </p>

                    {/* Linked Quran Verses */}
                    <div className="pt-2 border-t border-hairline space-y-1.5">
                      <p className="text-[11px] font-semibold text-ink-muted">
                        Quranic References
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {topic.verseKeys.map((vk) => {
                          const [surahStr, ayahStr] = vk.split(':');
                          const surahNum = Number(surahStr);
                          const ayahNum = Number(ayahStr);
                          return (
                            <button
                              key={vk}
                              type="button"
                              onClick={() => openSurahAtAyah(surahNum, ayahNum)}
                              className="min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 rounded-[var(--ds-radius-inset)] border border-hairline-strong bg-canvas hover:border-accent/50 text-xs font-medium text-ink transition-colors text-left"
                            >
                              <span className="text-accent font-semibold tabular-nums">
                                Surah {vk}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Linked Hadiths & 99 Names */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-hairline text-xs">
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-ink-muted">
                          Authentic Hadith Themes
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          {topic.hadithKeywords.map((kw) => (
                            <button
                              key={kw}
                              type="button"
                              onClick={() => openHadithBook('bukhari')}
                              className="min-h-[36px] sm:min-h-0 inline-flex items-center text-left text-xs font-medium text-ink hover:text-accent hover:underline capitalize"
                            >
                              {kw}
                            </button>
                          ))}
                        </div>
                      </div>

                      {linkedNames.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-[11px] font-semibold text-ink-muted">
                            Names of Allah
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {linkedNames.map((n) => (
                              <button
                                key={n.number}
                                type="button"
                                onClick={() => {
                                  setPendingWorshipTarget({
                                    tab: 'dhikr',
                                    dhikrMode: 'names',
                                    query: String(n.number),
                                  });
                                  setActiveTab('worship');
                                }}
                                className="min-h-[36px] sm:min-h-0 inline-flex items-center text-xs font-medium text-gold hover:underline"
                              >
                                {n.transliteration} ({n.meaning})
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-hairline">
                    <button
                      type="button"
                      onClick={() =>
                        askScholarWithContext(
                          `Guide me through what the Quran and authentic Hadith say about ${topic.title}, including practical daily steps.`,
                          `Topic: ${topic.title}\nVerses: ${topic.verseKeys.join(', ')}`,
                          topic.title,
                        )
                      }
                      className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
                    >
                      <span>Ask AI Scholar on {topic.title}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
