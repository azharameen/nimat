import React, { useEffect, useMemo, useState } from 'react';
import { Check, ShareNetwork, SpeakerHigh, Stop } from '@phosphor-icons/react';
import { MASNOON_DUAS } from '../../data/islamicKnowledge';
import { useApp } from '../../context/AppContext';
import { hadithSpeechController, type HadithSpeechState } from '../../services/hadithSpeechController';
import type { MasnoonDuaCategory } from '../../types/app';
import { ScrollArea, SearchBar, SurfaceCard } from '../ui';

const CATEGORIES: ReadonlyArray<'All' | MasnoonDuaCategory> = [
  'All',
  'Morning',
  'Evening',
  'After Salah',
  'Mosque & Wudu',
  'Home & Travel',
  'Distress & Istikhara',
  'Rabbana Duas',
];

export interface MasnoonDuaLibraryProps {
  initialQuery?: string;
}

export const MasnoonDuaLibrary: React.FC<MasnoonDuaLibraryProps> = ({ initialQuery = '' }) => {
  const { todayDhikr, toggleAdhkarComplete, openShareCard } = useApp();
  const [category, setCategory] = useState<'All' | MasnoonDuaCategory>('All');
  const [query, setQuery] = useState(initialQuery);
  const [speechState, setSpeechState] = useState<HadithSpeechState>(() =>
    hadithSpeechController.getState(),
  );

  useEffect(() => {
    if (initialQuery) {
      setCategory('All');
      setQuery(initialQuery);
    }
  }, [initialQuery]);

  useEffect(() => {
    return hadithSpeechController.subscribe(setSpeechState);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MASNOON_DUAS.filter((d) => {
      if (category !== 'All' && d.category !== category) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.translation.toLowerCase().includes(q) ||
        d.transliteration.toLowerCase().includes(q) ||
        d.source.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <SurfaceCard padding="md" className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="type-heading font-semibold text-ink">Masnoon Duas &amp; Rabbana Supplications</h2>
          <p className="text-xs text-ink-muted tabular-nums">
            {filtered.length} of {MASNOON_DUAS.length} authentic graded supplications · Audio pauses Quran cleanly
          </p>
        </div>
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search Dua, occasion, or source…"
          size="sm"
          className="md:w-72"
        />
      </div>

      <ScrollArea orientation="horizontal" hideScrollbar fadeSize={16} className="pb-1">
        <div className="flex items-center gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[38px] px-3 py-1.5 rounded-[var(--ds-radius-control)] text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                  active
                    ? 'bg-accent text-accent-ink border-transparent'
                    : 'bg-canvas border-hairline text-ink-muted hover:text-ink'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </ScrollArea>

      {filtered.length === 0 ? (
        <div className="py-8 text-center border-t border-hairline space-y-2">
          <p className="text-xs text-ink-muted">No matching supplications found.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('All');
            }}
            className="text-xs font-semibold text-accent hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="divide-y divide-hairline">
          {filtered.map((dua) => {
            const done = todayDhikr.completedAdhkarIds.includes(dua.id);
            const isSpeaking =
              speechState.activeHadithId === dua.id && speechState.isPlaying;

            return (
              <div
                key={dua.id}
                className={`py-4 px-2.5 rounded-[var(--ds-radius-control)] transition-colors ${
                  done ? 'bg-accent/5' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{dua.title}</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      {dua.category} · {dua.source} · {dua.grade}
                      {dua.repeatCount && dua.repeatCount > 1 ? ` · ${dua.repeatCount}×` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (isSpeaking) {
                          hadithSpeechController.stop();
                        } else {
                          hadithSpeechController.speakPhrase({
                            id: dua.id,
                            title: dua.title,
                            subtitle: `${dua.category} · ${dua.source}`,
                            arabic: dua.arabic,
                            english: dua.translation,
                          });
                        }
                      }}
                      aria-label={isSpeaking ? `Stop ${dua.title}` : `Listen to ${dua.title}`}
                      className={`min-w-[44px] min-h-[44px] sm:min-w-[40px] sm:min-h-[40px] px-2.5 rounded-[var(--ds-radius-control)] border text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                        isSpeaking
                          ? 'bg-accent text-accent-ink border-transparent'
                          : 'bg-canvas border-hairline text-ink hover:border-accent/45'
                      }`}
                    >
                      {isSpeaking ? (
                        <>
                          <Stop className="w-3.5 h-3.5" weight="fill" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <SpeakerHigh className="w-3.5 h-3.5 text-accent" />
                          <span>Listen</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        openShareCard({
                          kind: 'hadith',
                          arabic: dua.arabic,
                          translation: dua.translation,
                          citation: `${dua.title} (${dua.source})`,
                          subtitle: dua.category,
                        })
                      }
                      aria-label={`Share ${dua.title}`}
                      className="min-w-[44px] min-h-[44px] sm:min-w-[40px] sm:min-h-[40px] rounded-[var(--ds-radius-control)] border border-hairline bg-canvas text-ink-muted hover:text-ink hover:border-accent/45 inline-flex items-center justify-center"
                    >
                      <ShareNetwork className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleAdhkarComplete(dua.id)}
                      aria-pressed={done}
                      aria-label={`Mark ${dua.title} recited today`}
                      className={`min-w-[44px] min-h-[44px] sm:min-w-[40px] sm:min-h-[40px] rounded-[var(--ds-radius-control)] border inline-flex items-center justify-center transition-colors ${
                        done
                          ? 'bg-accent text-accent-ink border-transparent'
                          : 'bg-canvas border-hairline-strong text-transparent hover:border-accent/45'
                      }`}
                    >
                      <Check className="w-4 h-4" weight="bold" />
                    </button>
                  </div>
                </div>

                <p dir="rtl" className="mt-3 text-right font-uthmani elder-arabic text-xl sm:text-2xl leading-[2.1] text-ink">
                  {dua.arabic}
                </p>
                <p className="mt-1.5 text-xs font-medium text-accent">{dua.transliteration}</p>
                <p className="mt-1 text-xs elder-body text-ink-muted leading-relaxed max-w-[65ch]">
                  {dua.translation}
                </p>
                {dua.occasionNote && (
                  <p className="mt-1 text-[11px] text-ink-muted/85 italic">{dua.occasionNote}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </SurfaceCard>
  );
};
