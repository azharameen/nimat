import React, { useEffect, useState } from 'react';
import { Check } from '@phosphor-icons/react';
import { ASMA_UL_HUSNA } from '../../data/islamicKnowledge';
import { useApp } from '../../context/AppContext';
import { useFilteredList } from '../../hooks/useReusableLogic';
import { ProgressTrack, SearchBar, SurfaceCard } from '../ui';

export interface AsmaUlHusnaPanelProps {
  initialQuery?: string;
}

export const AsmaUlHusnaPanel: React.FC<AsmaUlHusnaPanelProps> = ({ initialQuery = '' }) => {
  const { state, toggleMasteredName } = useApp();
  const [nameQuery, setNameQuery] = useState(initialQuery);

  useEffect(() => {
    if (initialQuery) setNameQuery(initialQuery);
  }, [initialQuery]);

  const { filtered: filteredNames } = useFilteredList(
    ASMA_UL_HUSNA,
    nameQuery,
    (n, q, raw) =>
      n.transliteration.toLowerCase().includes(q) ||
      n.meaning.toLowerCase().includes(q) ||
      n.arabic.includes(raw) ||
      String(n.number) === q,
  );

  const masteryPct = Math.round((state.progress.masteredNameIds.length / 99) * 100);

  return (
    <div className="space-y-3.5">
      <SurfaceCard padding="md" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 flex-wrap">
              <p className="text-sm font-semibold text-ink">Asma ul Husna Mastery</p>
              <span className="text-xs font-semibold text-accent tabular-nums">
                {masteryPct}%
              </span>
            </div>
            <p className="text-xs text-ink-muted tabular-nums mt-0.5">
              {state.progress.masteredNameIds.length} of 99 Names marked as learned · Tap the check on any card to track progress.
            </p>
          </div>
          <SearchBar
            value={nameQuery}
            onChange={setNameQuery}
            placeholder="Search 99 Names…"
            primaryShortcutTarget
            shortcutHint="/"
            resultCount={filteredNames.length}
            totalCount={ASMA_UL_HUSNA.length}
            size="sm"
            className="w-full sm:w-68 shrink-0"
          />
        </div>
        <ProgressTrack value={masteryPct} className="h-2" />
      </SurfaceCard>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {filteredNames.map((n) => {
          const mastered = state.progress.masteredNameIds.includes(n.number);
          return (
            <SurfaceCard
              key={n.number}
              as="article"
              tone={mastered ? 'custom' : 'default'}
              padding="md"
              className={`transition-colors ${
                mastered ? 'bg-accent/8 border border-accent/30' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted tabular-nums pt-0.5">
                  #{n.number} · {n.reference}
                </span>
                <button
                  type="button"
                  onClick={() => toggleMasteredName(n.number)}
                  aria-label={`Mark ${n.transliteration} as learned`}
                  className={`min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-[var(--ds-radius-control)] flex items-center justify-center border transition-colors active:scale-[0.95] ${
                    mastered
                      ? 'bg-accent text-accent-ink border-transparent'
                      : 'bg-canvas border-hairline-strong text-transparent hover:border-accent'
                  }`}
                >
                  <Check className="w-4 h-4" weight="bold" />
                </button>
              </div>

              <p dir="rtl" className="mt-1 text-right font-uthmani elder-arabic text-2xl sm:text-[28px] text-accent">
                {n.arabic}
              </p>
              <h3 className="mt-0.5 font-display text-base font-semibold text-ink">
                {n.transliteration}
              </h3>
              <p className="text-xs font-medium text-gold">{n.meaning}</p>
              <p className="mt-1.5 text-xs elder-body text-ink-muted leading-relaxed">
                {n.reflection}
              </p>
            </SurfaceCard>
          );
        })}
      </div>
    </div>
  );
};
