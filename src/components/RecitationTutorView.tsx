import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ClockCounterClockwise,
  Scroll,
  Sparkle,
  Trash,
} from '@phosphor-icons/react';
import { useApp } from '../context/AppContext';
import { useEntitlements } from '../hooks/useEntitlements';
import { BUNDLED_HADITHS, HADITH_BOOKS } from '../data/hadithBooks';
import { BUNDLED_SURAHS, SURAHS } from '../data/surahs';
import { fetchSurahContent, getAyahAudioUrl } from '../services/quranApi';
import {
  clearRecitationHistory,
  loadRecitationHistory,
} from '../services/recitationService';
import type {
  AyahData,
  HadithItem,
  RecitationHistoryEntry,
  RecitationMistakeEntry,
  RecitationPracticeTarget,
  RecitationTargetKind,
} from '../types/app';
import { Button, PageHeader, SegmentedTabs, Select, SurfaceCard } from './ui';
import { RecitationCoachPanel } from './recitation/RecitationCoachPanel';

interface QuickQuranPreset {
  label: string;
  surahNumber: number;
  ayahNumber: number;
}

const QUICK_QURAN_PRESETS: ReadonlyArray<QuickQuranPreset> = [
  { label: 'Al-Fatihah 1:1', surahNumber: 1, ayahNumber: 1 },
  { label: 'Al-Fatihah 1:2', surahNumber: 1, ayahNumber: 2 },
  { label: 'Ayat al-Kursi 2:255', surahNumber: 2, ayahNumber: 255 },
  { label: 'Al-Ikhlas 112:1', surahNumber: 112, ayahNumber: 1 },
  { label: 'Al-Falaq 113:1', surahNumber: 113, ayahNumber: 1 },
  { label: 'An-Nas 114:1', surahNumber: 114, ayahNumber: 1 },
];

export const RecitationTutorView: React.FC = () => {
  const { state, openMembershipModal, removeRecitationMistake } = useApp();
  const { catalog, membership, activeAddonIds } = useEntitlements();

  const mistakeLog = state.progress.recitationMistakeLog ?? [];

  const [sourceKind, setSourceKind] = useState<RecitationTargetKind>('quran');
  const [selectedSurah, setSelectedSurah] = useState<number>(1);
  const [selectedAyahNumber, setSelectedAyahNumber] = useState<number>(1);
  const [surahAyahs, setSurahAyahs] = useState<AyahData[]>(() => BUNDLED_SURAHS[1] ?? []);
  const [loadingSurah, setLoadingSurah] = useState(false);

  const allBundledHadiths = useMemo<HadithItem[]>(() => {
    const out: HadithItem[] = [];
    for (const book of HADITH_BOOKS) {
      const list = BUNDLED_HADITHS[book.id] ?? [];
      for (const h of list) {
        if (h.arabic && h.arabic.trim().length > 0) {
          out.push(h);
        }
      }
    }
    return out;
  }, []);

  const [selectedHadithId, setSelectedHadithId] = useState<string>(
    () => allBundledHadiths[0]?.id ?? 'bukhari:1',
  );
  const [history, setHistory] = useState<RecitationHistoryEntry[]>(() => loadRecitationHistory());

  const currentSurahMeta = useMemo(
    () => SURAHS.find((s) => s.number === selectedSurah) ?? SURAHS[0],
    [selectedSurah],
  );

  // Load selected Surah verses (instant bundled or cached/API fetch)
  useEffect(() => {
    let active = true;
    const bundled = BUNDLED_SURAHS[selectedSurah];
    if (bundled && bundled.length > 0) {
      setSurahAyahs(bundled);
    }
    setLoadingSurah(true);
    void fetchSurahContent(
      selectedSurah,
      state.preferences.reciter,
      false,
      state.preferences.translationIds,
    )
      .then((content) => {
        if (!active) return;
        if (content.ayahs.length > 0) {
          setSurahAyahs(content.ayahs);
        }
      })
      .catch(() => {
        // Keep bundled ayahs if offline
      })
      .finally(() => {
        if (active) setLoadingSurah(false);
      });
    return () => {
      active = false;
    };
  }, [selectedSurah, state.preferences.reciter, state.preferences.translationIds]);

  const activeAyah = useMemo<AyahData | null>(() => {
    if (surahAyahs.length === 0) return null;
    return (
      surahAyahs.find((a) => a.numberInSurah === selectedAyahNumber) ??
      surahAyahs[0] ??
      null
    );
  }, [surahAyahs, selectedAyahNumber]);

  const activeHadith = useMemo<HadithItem | null>(() => {
    return (
      allBundledHadiths.find((h) => h.id === selectedHadithId) ??
      allBundledHadiths[0] ??
      null
    );
  }, [allBundledHadiths, selectedHadithId]);

  const practiceTarget = useMemo<RecitationPracticeTarget | null>(() => {
    if (sourceKind === 'quran') {
      if (!activeAyah) return null;
      const ayahNum = activeAyah.numberInSurah;
      return {
        kind: 'quran',
        referenceKey: `${selectedSurah}:${ayahNum}`,
        referenceLabel: `Surah ${currentSurahMeta.englishName} · Ayah ${ayahNum}`,
        subtitle: `${currentSurahMeta.arabicName} · ${currentSurahMeta.translation}`,
        arabic:
          state.preferences.script === 'indopak' && activeAyah.textIndopak
            ? activeAyah.textIndopak
            : activeAyah.textUthmani,
        translation: activeAyah.translation,
        transliteration: activeAyah.transliteration,
        audioUrl:
          activeAyah.audioUrl ||
          getAyahAudioUrl(selectedSurah, ayahNum, state.preferences.reciter),
      };
    }

    if (!activeHadith) return null;
    return {
      kind: 'hadith',
      referenceKey: activeHadith.id,
      referenceLabel: `${activeHadith.bookName} · #${activeHadith.hadithNumber}`,
      subtitle: activeHadith.sectionTitle,
      arabic: activeHadith.arabic,
      translation: activeHadith.english,
    };
  }, [
    sourceKind,
    activeAyah,
    selectedSurah,
    currentSurahMeta,
    state.preferences.script,
    state.preferences.reciter,
    activeHadith,
  ]);

  const handleSelectSurah = (surahNum: number) => {
    setSelectedSurah(surahNum);
    setSelectedAyahNumber(1);
  };

  const handleStepAyah = (delta: number) => {
    const maxAyah = surahAyahs.length || currentSurahMeta.ayahCount;
    const next = Math.max(1, Math.min(maxAyah, selectedAyahNumber + delta));
    setSelectedAyahNumber(next);
  };

  const handleDrillMistake = (entry: RecitationMistakeEntry) => {
    if (entry.kind === 'quran') {
      const [sRaw, aRaw] = entry.referenceKey.split(':');
      const sNum = Number(sRaw);
      const aNum = Number(aRaw);
      if (Number.isFinite(sNum) && sNum >= 1 && sNum <= 114) {
        setSourceKind('quran');
        setSelectedSurah(sNum);
        setSelectedAyahNumber(Number.isFinite(aNum) && aNum >= 1 ? aNum : 1);
      }
    } else {
      setSourceKind('hadith');
      setSelectedHadithId(entry.referenceKey);
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto py-1 sm:py-2 space-y-5 animate-fade-in">
      <PageHeader
        kicker="Personal Tajweed & Arabic Teacher"
        title="AI Recitation Tutor"
        subtitle="Recite any Quranic Ayah or Authentic Arabic Hadith aloud for real-time Tajweed, Makharij, and pace-aware guidance."
        actions={
          catalog.premiumMembershipEnabled ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => openMembershipModal()}
            >
              <Sparkle className="w-4 h-4 text-accent" weight="fill" />
              <span>
                {membership.effectiveTier === 'premium'
                  ? membership.isTrialActive
                    ? `Plus Trial · ${membership.trialDaysRemaining}d left`
                    : membership.isPreviewActive
                      ? 'Plus Preview'
                      : `${catalog.plusPlanTitle}${activeAddonIds.length > 0 ? ` +${activeAddonIds.length}` : ''}`
                  : activeAddonIds.length > 0
                    ? `Free + ${activeAddonIds.length} Add-On`
                    : 'Plans & Add-Ons'}
              </span>
            </Button>
          ) : undefined
        }
      />

      {/* Passage Selector Card */}
      <SurfaceCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SegmentedTabs<RecitationTargetKind>
            ariaLabel="Select recitation source"
            value={sourceKind}
            onChange={setSourceKind}
            options={[
              {
                id: 'quran',
                label: 'Holy Quran',
                icon: BookOpen,
              },
              {
                id: 'hadith',
                label: 'Authentic Hadith',
                icon: Scroll,
              },
            ]}
          />

          {sourceKind === 'quran' && (
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                disabled={selectedAyahNumber <= 1}
                onClick={() => handleStepAyah(-1)}
                aria-label="Previous Ayah"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={selectedAyahNumber >= (surahAyahs.length || currentSurahMeta.ayahCount)}
                onClick={() => handleStepAyah(1)}
                aria-label="Next Ayah"
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
        </div>

        {sourceKind === 'quran' ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="tutor-surah-select"
                  className="block text-[11px] font-semibold text-ink-muted mb-1.5"
                >
                  Surah
                </label>
                <Select
                  id="tutor-surah-select"
                  value={selectedSurah}
                  onChange={(e) => handleSelectSurah(Number(e.target.value))}
                  className="sm:text-sm"
                >
                  {SURAHS.map((s) => (
                    <option key={s.number} value={s.number}>
                      {s.number}. {s.englishName} ({s.arabicName}) — {s.ayahCount} Ayahs
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label
                  htmlFor="tutor-ayah-select"
                  className="block text-[11px] font-semibold text-ink-muted mb-1.5"
                >
                  Ayah {loadingSurah ? '· Loading…' : ''}
                </label>
                <Select
                  id="tutor-ayah-select"
                  value={selectedAyahNumber}
                  onChange={(e) => setSelectedAyahNumber(Number(e.target.value))}
                  className="sm:text-sm tabular-nums"
                >
                  {Array.from(
                    { length: Math.max(1, surahAyahs.length || currentSurahMeta.ayahCount) },
                    (_, i) => i + 1,
                  ).map((num) => (
                    <option key={num} value={num}>
                      Ayah {num}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {/* Quick Practice Presets */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 border-t border-hairline text-xs">
              <span className="text-[11px] font-semibold text-ink-muted">
                Quick Practice:
              </span>
              {QUICK_QURAN_PRESETS.map((preset) => {
                const isActive =
                  selectedSurah === preset.surahNumber &&
                  selectedAyahNumber === preset.ayahNumber;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setSelectedSurah(preset.surahNumber);
                      setSelectedAyahNumber(preset.ayahNumber);
                    }}
                    className={`min-h-[36px] sm:min-h-0 inline-flex items-center transition-colors ${
                      isActive
                        ? 'font-semibold text-accent underline underline-offset-4'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div>
            <label
              htmlFor="tutor-hadith-select"
              className="block text-[11px] font-semibold text-ink-muted mb-1.5"
            >
              Authentic Arabic Hadith
            </label>
            <Select
              id="tutor-hadith-select"
              value={selectedHadithId}
              onChange={(e) => setSelectedHadithId(e.target.value)}
              className="sm:text-sm"
            >
              {allBundledHadiths.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.bookName} #{h.hadithNumber} — {h.sectionTitle}
                </option>
              ))}
            </Select>
          </div>
        )}
      </SurfaceCard>

      {/* Active Recitation Coach Stage */}
      {practiceTarget ? (
        <RecitationCoachPanel
          target={practiceTarget}
          onHistoryUpdated={(entries) => setHistory(entries)}
        />
      ) : (
        <SurfaceCard className="p-6 text-center text-xs text-ink-muted">
          Loading passage for recitation practice…
        </SurfaceCard>
      )}

      {/* Free Persistent Tajweed Mistake & Drill Log */}
      <SurfaceCard className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-hairline flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold text-ink">
              Tajweed Mistake &amp; Drill Log ({mistakeLog.length})
            </h2>
            <p className="text-[11px] text-ink-muted mt-0.5">
              100% Free Forever · Every pronunciation focus point stays saved here for repeat drills
            </p>
          </div>
        </div>
        {mistakeLog.length === 0 ? (
          <div className="px-5 py-4 text-xs text-ink-muted">
            No focus points saved yet. Whenever the AI coach spots a Makharij or Tajweed detail during practice, it is saved here automatically for free drilling.
          </div>
        ) : (
          <div className="divide-y divide-hairline">
            {mistakeLog.slice(0, 12).map((entry) => (
              <div
                key={entry.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span
                      dir="rtl"
                      lang="ar"
                      className="font-arabic elder-arabic text-xl text-ink leading-relaxed"
                    >
                      {entry.word}
                    </span>
                    <span className="text-[11px] font-semibold text-accent">
                      {entry.category}
                    </span>
                    <span className="text-[11px] text-ink-muted">{entry.referenceLabel}</span>
                  </div>
                  {entry.tip && (
                    <p className="text-xs elder-body text-ink-muted leading-relaxed">{entry.tip}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleDrillMistake(entry)}
                  >
                    <span>Drill Passage</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => removeRecitationMistake(entry.id)}
                    aria-label="Mark resolved and remove"
                    className="min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 rounded-[var(--ds-radius-control)] border border-hairline text-xs sm:text-[11px] text-ink-muted hover:text-ink hover:border-hairline-strong transition-colors"
                  >
                    Resolved
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>

      {/* Recent Practice History */}
      {history.length > 0 && (
        <SurfaceCard className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-hairline flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ClockCounterClockwise className="w-4 h-4 text-accent" />
              <h2 className="text-xs font-semibold text-ink">
                Recent Practice Sessions ({history.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                clearRecitationHistory();
                setHistory([]);
              }}
              className="min-h-[44px] sm:min-h-[32px] text-xs text-ink-muted hover:text-ink inline-flex items-center gap-1 transition-colors"
            >
              <Trash className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
          <div className="divide-y divide-hairline">
            {history.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink truncate">{item.referenceLabel}</p>
                  <p className="text-ink-muted mt-0.5">
                    {item.verdict} ·{' '}
                    {(() => {
                      const d = new Date(item.createdAt);
                      if (Number.isNaN(d.getTime())) return 'Recent';
                      try {
                        return d.toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        });
                      } catch {
                        return d.toDateString();
                      }
                    })()}
                  </p>
                </div>
                <div className="flex items-center gap-4 tabular-nums shrink-0 text-ink-muted">
                  <span>
                    Tajweed <strong className="text-ink">{item.tajweedScore}%</strong>
                  </span>
                  <span>
                    Makharij <strong className="text-ink">{item.makharijScore}%</strong>
                  </span>
                  <span className="font-semibold text-accent">{item.overallScore}%</span>
                </div>
              </div>
            ))}
          </div>
        </SurfaceCard>
      )}
    </div>
  );
};
