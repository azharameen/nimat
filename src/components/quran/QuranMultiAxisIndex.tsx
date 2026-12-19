import React, { useEffect, useMemo, useState } from 'react';
import { ArrowsDownUp, BookOpen, CaretRight } from '@phosphor-icons/react';
import {
  FAVORITE_PASSAGES,
  JUZ_METADATA,
  REVELATION_ORDER,
  SURAHS,
} from '../../data/surahs';
import { useFilteredList } from '../../hooks/useReusableLogic';
import type { QuranBrowseMode } from '../../types/app';
import { BookCard, Button, ScrollArea, SearchBar, SegmentedTabs } from '../ui';

type IndexAxis = 'surah' | 'juz' | 'page';

const AXIS_OPTIONS: ReadonlyArray<{ id: IndexAxis; label: string }> = [
  { id: 'surah', label: 'Surah' },
  { id: 'juz', label: 'Juz' },
  { id: 'page', label: 'Page' },
];

export const QuranMultiAxisIndex: React.FC<{
  browseMode: QuranBrowseMode;
  activeSurahAyahCount: number;
  cachedSurahs: number[];
  onSelectSurah: (surahNumber: number, ayahNumber?: number) => void;
  onSelectJuz: (juzNumber: number) => void;
  onSelectPage: (pageNumber: number) => void;
  onJumpToAyahInCurrent: (ayahNumber: number) => void;
}> = ({
  browseMode,
  activeSurahAyahCount,
  cachedSurahs,
  onSelectSurah,
  onSelectJuz,
  onSelectPage,
  onJumpToAyahInCurrent,
}) => {
  const [axis, setAxis] = useState<IndexAxis>(browseMode.kind);
  const [surahSearch, setSurahSearch] = useState('');
  const [sortByRevelation, setSortByRevelation] = useState(false);
  const [pageInput, setPageInput] = useState(
    browseMode.kind === 'page' ? String(browseMode.pageNumber) : '1',
  );
  const [ayahInput, setAyahInput] = useState('');

  useEffect(() => {
    if (browseMode.kind === 'page') {
      setPageInput(String(browseMode.pageNumber));
    }
  }, [browseMode]);

  const sortedSurahs = useMemo(() => {
    if (!sortByRevelation) return SURAHS;
    return [...SURAHS].sort(
      (a, b) => (REVELATION_ORDER[a.number] ?? a.number) - (REVELATION_ORDER[b.number] ?? b.number),
    );
  }, [sortByRevelation]);

  const { filtered: filteredSurahs } = useFilteredList(
    sortedSurahs,
    surahSearch,
    (s, q, raw) =>
      s.englishName.toLowerCase().includes(q) ||
      s.translation.toLowerCase().includes(q) ||
      s.arabicName.includes(raw) ||
      String(s.number) === q,
  );

  const handleJumpPage = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(pageInput);
    if (Number.isInteger(num) && num >= 1 && num <= 604) {
      onSelectPage(num);
    }
  };

  const handleJumpAyah = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(ayahInput);
    if (Number.isInteger(num) && num >= 1 && num <= activeSurahAyahCount) {
      onJumpToAyahInCurrent(num);
      setAyahInput('');
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="pb-3 border-b border-hairline shrink-0 space-y-2.5">
        <SegmentedTabs
          ariaLabel="Navigate Quran by Surah, Juz, or Page"
          options={AXIS_OPTIONS}
          value={axis}
          onChange={setAxis}
          fullWidth
        />

        {axis === 'surah' && (
          <>
            <SearchBar
              value={surahSearch}
              onChange={setSurahSearch}
              placeholder="Search Surah by name or #…"
              primaryShortcutTarget
              shortcutHint="/"
              resultCount={filteredSurahs.length}
              totalCount={SURAHS.length}
              size="sm"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSortByRevelation((v) => !v)}
                className="min-h-[34px] px-2.5 rounded-[var(--ds-radius-inset)] text-[11px] font-medium text-ink-muted hover:text-ink hover:bg-subtle inline-flex items-center gap-1.5 transition-colors"
              >
                <ArrowsDownUp className="w-3.5 h-3.5 text-accent" />
                <span>{sortByRevelation ? 'Revelation Order' : 'Mushaf Order (1–114)'}</span>
              </button>

              {browseMode.kind === 'surah' && (
                <form onSubmit={handleJumpAyah} className="flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    max={activeSurahAyahCount}
                    value={ayahInput}
                    onChange={(e) => setAyahInput(e.target.value)}
                    placeholder={`Ayah 1–${activeSurahAyahCount}`}
                    aria-label="Jump to Ayah number in current Surah"
                    className="w-24 h-8 rounded-[var(--ds-radius-inset)] border border-hairline-strong bg-surface px-2 text-[11px] tabular-nums text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
                  />
                  <button
                    type="submit"
                    aria-label="Jump to Ayah"
                    className="h-8 px-2.5 rounded-[var(--ds-radius-inset)] bg-subtle hover:bg-accent/15 text-xs font-semibold text-accent"
                  >
                    Go
                  </button>
                </form>
              )}
            </div>
          </>
        )}
      </div>

      {/* AXIS 1: 114 SURAHS + FAVORITE PASSAGES */}
      {axis === 'surah' && (
        <ScrollArea className="flex-1 min-h-0 pt-2.5">
          {!surahSearch.trim() && (
            <div className="mb-3 pb-3 border-b border-hairline">
              <p className="px-1 text-[11px] font-medium text-ink-muted mb-1.5">
                Frequent Passages
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {FAVORITE_PASSAGES.map((fav) => (
                  <button
                    key={fav.label}
                    type="button"
                    onClick={() => onSelectSurah(fav.surahNumber, fav.ayahNumber)}
                    className="min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded-[var(--ds-radius-control)] bg-surface border border-hairline hover:border-accent/40 text-left transition-colors"
                  >
                    <p className="text-xs font-semibold text-ink truncate">{fav.label}</p>
                    <p className="text-[10px] text-ink-muted tabular-nums truncate">{fav.meta}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5 pb-2">
            {filteredSurahs.map((s) => {
              const isSelected =
                browseMode.kind === 'surah' && browseMode.surahNumber === s.number;
              const isCached = cachedSurahs.includes(s.number);
              const revNum = REVELATION_ORDER[s.number];
              return (
                <BookCard
                  key={s.number}
                  indexLabel={sortByRevelation ? revNum : s.number}
                  title={s.englishName}
                  arabicTitle={s.arabicName}
                  meta={
                    sortByRevelation
                      ? `Surah ${s.number} · ${s.revelationType} · ${s.ayahCount} Ayat`
                      : `${s.translation} · ${s.ayahCount} Ayat`
                  }
                  active={isSelected}
                  offlineSaved={isCached}
                  onClick={() => onSelectSurah(s.number, 1)}
                />
              );
            })}
          </div>
        </ScrollArea>
      )}

      {/* AXIS 2: 30 JUZ */}
      {axis === 'juz' && (
        <ScrollArea className="flex-1 min-h-0 pt-2.5">
          <div className="space-y-1.5 pb-2">
            {JUZ_METADATA.map((juz) => {
              const active = browseMode.kind === 'juz' && browseMode.juzNumber === juz.number;
              return (
                <button
                  key={juz.number}
                  type="button"
                  onClick={() => onSelectJuz(juz.number)}
                  className={`w-full min-h-[54px] px-3 py-2.5 rounded-[var(--ds-radius-control)] border text-left flex items-center justify-between gap-3 transition-colors ${
                    active
                      ? 'bg-accent text-accent-ink border-transparent'
                      : 'bg-surface border-hairline hover:border-accent/40 text-ink'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-[var(--ds-radius-inset)] flex items-center justify-center text-xs font-semibold tabular-nums shrink-0 ${
                        active ? 'bg-accent-ink/15 text-accent-ink' : 'bg-subtle text-accent'
                      }`}
                    >
                      {juz.number}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">Juz {juz.number}</p>
                      <p
                        className={`text-[11px] truncate tabular-nums ${
                          active ? 'text-accent-ink/80' : 'text-ink-muted'
                        }`}
                      >
                        {juz.startRef} · p.{juz.startPage}
                      </p>
                    </div>
                  </div>
                  <span
                    dir="rtl"
                    className={`font-uthmani text-base shrink-0 ${
                      active ? 'text-accent-ink' : 'text-accent'
                    }`}
                  >
                    {juz.arabicName}
                  </span>
                </button>
              );
            })}
          </div>
        </ScrollArea>
      )}

      {/* AXIS 3: 604 MADANI MUSHAF PAGES */}
      {axis === 'page' && (
        <ScrollArea className="flex-1 min-h-0 pt-3">
          <div className="space-y-4 pb-3">
            <form onSubmit={handleJumpPage} className="space-y-2">
              <label htmlFor="mushaf-page-jump" className="block text-xs font-medium text-ink-muted">
                Jump to Madani Mushaf Page (1–604)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="mushaf-page-jump"
                  type="number"
                  min={1}
                  max={604}
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  className="flex-1 min-h-[44px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-3.5 text-sm font-semibold tabular-nums text-ink focus:outline-none focus:border-accent"
                />
                <Button type="submit" variant="primary" size="sm">
                  <BookOpen className="w-4 h-4" />
                  <span>Open</span>
                </Button>
              </div>
            </form>

            <div>
              <p className="text-[11px] font-medium text-ink-muted mb-2">
                Juz Starting Pages
              </p>
              <div className="space-y-1">
                {JUZ_METADATA.map((juz) => {
                  const active =
                    browseMode.kind === 'page' && browseMode.pageNumber === juz.startPage;
                  return (
                    <button
                      key={juz.number}
                      type="button"
                      onClick={() => onSelectPage(juz.startPage)}
                      className={`w-full min-h-[42px] px-3 py-2 rounded-[var(--ds-radius-control)] flex items-center justify-between text-xs transition-colors ${
                        active
                          ? 'bg-accent text-accent-ink font-semibold'
                          : 'bg-surface border border-hairline hover:border-accent/40 text-ink'
                      }`}
                    >
                      <span className="tabular-nums font-medium">
                        Page {juz.startPage} · Juz {juz.number}
                      </span>
                      <span className="inline-flex items-center gap-1 opacity-80">
                        <span>{juz.startRef}</span>
                        <CaretRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </ScrollArea>
      )}
    </div>
  );
};
