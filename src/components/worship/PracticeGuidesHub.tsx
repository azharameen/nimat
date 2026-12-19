import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Info,
  SpeakerHigh,
  Stop,
  WarningCircle,
} from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import { STEP_BY_STEP_GUIDES } from '../../data/islamicKnowledge';
import {
  hadithSpeechController,
  type HadithSpeechState,
} from '../../services/hadithSpeechController';
import type {
  FiqhRulingLabel,
  GuideCategoryId,
  GuideStepItem,
  IslamicPracticeGuide,
  MadhhabFilter,
} from '../../types/app';
import { consumePendingGuideTarget } from '../../utils/islamicContentHelpers';
import { Button, ScrollArea, SearchBar, SegmentedTabs, SurfaceCard } from '../ui';

const CATEGORY_OPTIONS: ReadonlyArray<{ id: 'all' | GuideCategoryId; label: string }> = [
  { id: 'all', label: 'All Guides (9)' },
  { id: 'purification', label: 'Purification' },
  { id: 'prayers', label: 'Prayers' },
  { id: 'funeral', label: 'Janazah & Funeral' },
  { id: 'fasting_pilgrimage', label: 'Fasting & Umrah' },
];

const MADHHAB_OPTIONS: ReadonlyArray<{ id: MadhhabFilter; label: string }> = [
  { id: 'all', label: 'All Notes' },
  { id: 'hanafi', label: 'Hanafi' },
  { id: 'majority', label: 'Majority' },
];

const RULING_BADGE_MAP: Record<FiqhRulingLabel, { label: string; className: string }> = {
  fard: {
    label: 'Fard',
    className: 'bg-accent/15 text-accent border border-accent/30',
  },
  wajib: {
    label: 'Wajib',
    className: 'bg-gold/15 text-gold border border-gold/30',
  },
  sunnah_muakkadah: {
    label: "Sunnah Mu'akkadah",
    className: 'bg-subtle text-ink border border-hairline-strong',
  },
  sunnah_nafl: {
    label: 'Sunnah / Nafl',
    className: 'bg-subtle/70 text-ink-muted border border-hairline',
  },
  mubah: {
    label: 'Mubah',
    className: 'bg-subtle/60 text-ink-muted border border-hairline',
  },
  makruh: {
    label: 'Makruh',
    className: 'bg-danger/10 text-danger border border-danger/25',
  },
  haram: {
    label: 'Forbidden (Haram)',
    className: 'bg-danger/15 text-danger border border-danger/35',
  },
};

function getShortGuideLabel(guide: IslamicPracticeGuide): string {
  switch (guide.id) {
    case 'wudu':
      return 'Wudu';
    case 'ghusl':
      return 'Ghusl';
    case 'tayammum':
      return 'Tayammum';
    case 'salah':
      return '5 Daily Prayers';
    case 'voluntary_prayers':
      return "Jumu'ah & Nafl";
    case 'janazah_ghusl':
      return 'Janazah Ghusl & Kafan';
    case 'janazah_salah':
      return 'Janazah Prayer';
    case 'fasting':
      return 'Fasting & Qada';
    case 'umrah':
      return 'Umrah';
  }
}

export const PracticeGuidesHub: React.FC<{ initialGuideId?: string }> = ({ initialGuideId }) => {
  const { askScholarWithContext } = useApp();
  const [categoryFilter, setCategoryFilter] = useState<'all' | GuideCategoryId>('all');
  const [query, setQuery] = useState('');
  const [madhhab, setMadhhab] = useState<MadhhabFilter>('all');
  const [selectedGuideId, setSelectedGuideId] = useState<string>(() => {
    const pending = consumePendingGuideTarget();
    return pending || initialGuideId || 'wudu';
  });
  const [selectedSubTabId, setSelectedSubTabId] = useState<string>('');
  const [speechState, setSpeechState] = useState<HadithSpeechState>(() =>
    hadithSpeechController.getState(),
  );

  useEffect(() => {
    return hadithSpeechController.subscribe(setSpeechState);
  }, []);

  useEffect(() => {
    if (initialGuideId) {
      setSelectedGuideId(initialGuideId);
    }
  }, [initialGuideId]);

  const filteredGuides = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STEP_BY_STEP_GUIDES.filter((g) => {
      if (categoryFilter !== 'all' && g.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.overview.toLowerCase().includes(q) ||
        g.arabicTitle.includes(q) ||
        g.steps.some(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.instruction.toLowerCase().includes(q),
        ) ||
        (g.subTabs ?? []).some(
          (t) =>
            t.label.toLowerCase().includes(q) ||
            t.steps.some(
              (s) =>
                s.title.toLowerCase().includes(q) ||
                s.instruction.toLowerCase().includes(q),
            ),
        )
      );
    });
  }, [categoryFilter, query]);

  const activeGuide = useMemo(() => {
    return (
      filteredGuides.find((g) => g.id === selectedGuideId) ??
      filteredGuides[0] ??
      STEP_BY_STEP_GUIDES[0]
    );
  }, [filteredGuides, selectedGuideId]);

  const activeSubTab = useMemo(() => {
    const tabs = activeGuide.subTabs;
    if (!tabs || tabs.length === 0) return null;
    return tabs.find((t) => t.id === selectedSubTabId) ?? tabs[0];
  }, [activeGuide, selectedSubTabId]);

  useEffect(() => {
    if (activeGuide.subTabs && activeGuide.subTabs.length > 0) {
      if (!activeGuide.subTabs.some((t) => t.id === selectedSubTabId)) {
        setSelectedSubTabId(activeGuide.subTabs[0].id);
      }
    } else if (selectedSubTabId) {
      setSelectedSubTabId('');
    }
  }, [activeGuide, selectedSubTabId]);

  const visibleSteps: GuideStepItem[] = activeSubTab ? activeSubTab.steps : activeGuide.steps;

  return (
    <div className="space-y-4">
      {/* Category & Search Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <ScrollArea orientation="horizontal" hideScrollbar fadeSize={16} className="min-w-0 pb-1">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Guide categories">
            {CATEGORY_OPTIONS.map((opt) => {
              const active = categoryFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategoryFilter(opt.id)}
                  className={`min-h-[40px] sm:min-h-[38px] px-3.5 py-1.5 rounded-[var(--ds-radius-control)] text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? 'bg-accent text-accent-ink border-transparent'
                      : 'bg-canvas border-hairline text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </ScrollArea>

        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search Wudu, Ghusl, Janazah, Kafan…"
          size="sm"
          className="lg:w-72 shrink-0"
        />
      </div>

      {/* Guide Selector Pills + Madhhab Toggle */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <ScrollArea orientation="horizontal" hideScrollbar fadeSize={16} className="min-w-0 pb-1">
          <div className="flex items-center gap-1.5">
            {filteredGuides.map((guide) => {
              const active = guide.id === activeGuide.id;
              return (
                <button
                  key={guide.id}
                  type="button"
                  onClick={() => setSelectedGuideId(guide.id)}
                  className={`min-h-[40px] sm:min-h-[38px] px-3 py-1.5 rounded-[var(--ds-radius-control)] text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? 'bg-subtle text-ink border-accent/60 shadow-sm'
                      : 'bg-canvas border-hairline text-ink-muted hover:text-ink'
                  }`}
                >
                  {getShortGuideLabel(guide)}
                </button>
              );
            })}
          </div>
        </ScrollArea>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <span className="text-[11px] font-medium text-ink-muted">Fiqh View:</span>
          <SegmentedTabs
            ariaLabel="Fiqh madhhab note filter"
            options={[...MADHHAB_OPTIONS]}
            value={madhhab}
            onChange={(v) => setMadhhab(v as MadhhabFilter)}
          />
        </div>
      </div>

      {/* Active Guide Header */}
      <SurfaceCard padding="md" className="space-y-3 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-accent">{activeGuide.subtitle}</p>
            <h2 className="mt-0.5 type-heading font-semibold text-ink">{activeGuide.title}</h2>
          </div>
          <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
            <span dir="rtl" className="font-uthmani elder-arabic text-2xl text-accent">
              {activeGuide.arabicTitle}
            </span>
            <button
              type="button"
              onClick={() =>
                askScholarWithContext(
                  `Provide authentic rulings, sources, and respectful Hanafi vs. Majority notes for ${activeGuide.title}${activeSubTab ? ` (${activeSubTab.label})` : ''}.`,
                  `${activeGuide.title}\n${activeGuide.overview}`,
                  activeGuide.title,
                )
              }
              className="min-h-[38px] inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
            >
              <span>Ask AI Scholar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <p className="text-sm elder-body text-ink-body leading-relaxed max-w-[72ch]">
          {activeGuide.overview}
        </p>

        {activeGuide.scholarlyDisclaimer && (
          <div className="flex items-start gap-2 rounded-[var(--ds-radius-inset)] bg-subtle/60 border border-hairline px-3 py-2 text-xs text-ink-body">
            <Info className="w-4 h-4 text-accent shrink-0 mt-0.5" weight="duotone" />
            <p>{activeGuide.scholarlyDisclaimer}</p>
          </div>
        )}

        {activeGuide.summaryNotes && activeGuide.summaryNotes.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
            {activeGuide.summaryNotes.map((note, idx) => (
              <div
                key={`${activeGuide.id}_summary_${idx}`}
                className={`rounded-[var(--ds-radius-inset)] px-3 py-2.5 border text-xs min-w-0 ${
                  note.tone === 'warning'
                    ? 'bg-danger/5 border-danger/25 text-ink-body'
                    : note.tone === 'ruling'
                      ? 'bg-accent/5 border-accent/25 text-ink-body'
                      : 'bg-canvas border-hairline text-ink-body'
                }`}
              >
                <p className="font-semibold text-ink flex items-center gap-1.5 mb-1">
                  {note.tone === 'warning' && (
                    <WarningCircle className="w-3.5 h-3.5 text-danger shrink-0" weight="fill" />
                  )}
                  <span>{note.label}</span>
                </p>
                <p className="leading-relaxed">{note.detail}</p>
              </div>
            ))}
          </div>
        )}

        {/* Sub-tabs for Janazah Ghusl & Kafan / Salat al-Janazah (Male / Female / Child) */}
        {activeGuide.subTabs && activeGuide.subTabs.length > 0 && activeSubTab && (
          <div className="pt-2 border-t border-hairline space-y-2.5">
            <SegmentedTabs
              ariaLabel="Select person category"
              options={activeGuide.subTabs.map((t) => ({ id: t.id, label: t.label }))}
              value={activeSubTab.id}
              onChange={setSelectedSubTabId}
            />
            {(activeSubTab.subtitle || activeSubTab.overview) && (
              <div className="text-xs text-ink-body space-y-0.5">
                {activeSubTab.subtitle && (
                  <p className="font-semibold text-accent">{activeSubTab.subtitle}</p>
                )}
                {activeSubTab.overview && (
                  <p className="leading-relaxed max-w-[72ch]">{activeSubTab.overview}</p>
                )}
              </div>
            )}
          </div>
        )}
      </SurfaceCard>

      {/* Step Cards */}
      <div className="space-y-3">
        {visibleSteps.map((step) => {
          const speechId = `guide_${step.id}`;
          const isSpeakingStep =
            speechState.activeHadithId === speechId &&
            (speechState.isPlaying || speechState.isPaused);
          const badge = step.ruling ? RULING_BADGE_MAP[step.ruling] : null;
          const showHanafi = Boolean(step.hanafiNote) && (madhhab === 'all' || madhhab === 'hanafi');
          const showMajority =
            Boolean(step.majorityNote) && (madhhab === 'all' || madhhab === 'majority');

          return (
            <SurfaceCard key={step.id} as="article" padding="md" className="space-y-2.5 min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-[var(--ds-radius-inset)] bg-accent/12 text-accent text-xs font-semibold tabular-nums flex items-center justify-center shrink-0">
                    {step.stepNumber}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm sm:text-base font-semibold text-ink">
                        {step.title}
                      </h3>
                      {badge && (
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-ink-muted">{step.source}</p>
                  </div>
                </div>

                {(step.arabic || step.translation) && (
                  <Button
                    variant={isSpeakingStep ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => {
                      if (isSpeakingStep) {
                        hadithSpeechController.stop();
                      } else {
                        hadithSpeechController.speakPhrase({
                          id: speechId,
                          title: step.title,
                          subtitle: activeGuide.title,
                          arabic: step.arabic,
                          english: step.translation || step.instruction,
                        });
                      }
                    }}
                  >
                    {isSpeakingStep ? (
                      <Stop className="w-3.5 h-3.5" weight="fill" />
                    ) : (
                      <SpeakerHigh className="w-3.5 h-3.5" weight="duotone" />
                    )}
                    <span>{isSpeakingStep ? 'Stop' : 'Listen'}</span>
                  </Button>
                )}
              </div>

              <p className="text-sm elder-body text-ink-body leading-relaxed max-w-[72ch]">
                {step.instruction}
              </p>

              {(showHanafi || showMajority) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-0.5">
                  {showHanafi && (
                    <div className="rounded-[var(--ds-radius-inset)] bg-accent/6 border border-accent/20 px-3 py-2 text-xs min-w-0">
                      <p className="font-semibold text-accent mb-0.5">Hanafi Note</p>
                      <p className="text-ink-body leading-relaxed">{step.hanafiNote}</p>
                    </div>
                  )}
                  {showMajority && (
                    <div className="rounded-[var(--ds-radius-inset)] bg-gold/6 border border-gold/25 px-3 py-2 text-xs min-w-0">
                      <p className="font-semibold text-gold mb-0.5">
                        Majority (Shafi&apos;i / Maliki / Hanbali)
                      </p>
                      <p className="text-ink-body leading-relaxed">{step.majorityNote}</p>
                    </div>
                  )}
                </div>
              )}

              {step.arabic && (
                <div className="rounded-[var(--ds-radius-inset)] bg-subtle/45 px-3.5 py-2.5 space-y-1.5 min-w-0">
                  <p
                    dir="rtl"
                    className="font-uthmani elder-arabic text-xl sm:text-2xl text-right leading-[2.1] text-ink"
                  >
                    {step.arabic}
                  </p>
                  {step.transliteration && (
                    <p className="text-xs italic text-ink-muted">{step.transliteration}</p>
                  )}
                  {step.translation && (
                    <p className="text-xs sm:text-sm elder-body text-ink-body">
                      “{step.translation}”
                    </p>
                  )}
                </div>
              )}
            </SurfaceCard>
          );
        })}
      </div>
    </div>
  );
};
