import React, { useEffect, useMemo, useState } from 'react';
import {
  Books,
  CaretLeft,
  CaretRight,
  Check,
  ListBullets,
} from '@phosphor-icons/react';
import { HADITH_BOOKS } from '../../data/hadithBooks';
import { useFilteredList } from '../../hooks/useReusableLogic';
import { getBookSections, type HadithSectionMeta } from '../../services/hadithApi';
import type { HadithBookMeta } from '../../types/app';
import {
  BookCard,
  ListContainer,
  ListItem,
  ScrollArea,
  SearchBar,
  SegmentedTabs,
  type SegmentedOption,
} from '../ui';

export type HadithIndexTab = 'books' | 'chapters';
export type HadithTierFilter = 'all' | 'Sahihayn' | 'Sunan' | 'Classical';

const TIER_OPTIONS: ReadonlyArray<{ id: HadithTierFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'Sahihayn', label: 'Sahihayn' },
  { id: 'Sunan', label: 'Sunan' },
  { id: 'Classical', label: 'Classical' },
];

export interface HadithCollectionIndexProps {
  selectedBookId: string;
  activeBook: HadithBookMeta;
  sections: HadithSectionMeta[];
  selectedSection: number;
  activeTab: HadithIndexTab;
  onChangeTab: (tab: HadithIndexTab) => void;
  tierFilter: HadithTierFilter;
  onChangeTierFilter: (tier: HadithTierFilter) => void;
  onSelectBook: (bookId: string) => void;
  onSelectSection: (sectionNumber: number) => void;
}

export const HadithCollectionIndex: React.FC<HadithCollectionIndexProps> = ({
  selectedBookId,
  activeBook,
  sections,
  selectedSection,
  activeTab,
  onChangeTab,
  tierFilter,
  onChangeTierFilter,
  onSelectBook,
  onSelectSection,
}) => {
  const [chapterSearch, setChapterSearch] = useState('');

  // Clear chapter search whenever the active book changes
  useEffect(() => {
    setChapterSearch('');
  }, [selectedBookId]);

  const filteredBooks = useMemo(() => {
    if (tierFilter === 'all') return HADITH_BOOKS;
    return HADITH_BOOKS.filter((b) => b.tier === tierFilter);
  }, [tierFilter]);

  const { filtered: filteredSections } = useFilteredList(
    sections,
    chapterSearch,
    (sec, q) =>
      sec.title.toLowerCase().includes(q) ||
      String(sec.sectionNumber).includes(q) ||
      `book ${sec.sectionNumber}`.includes(q) ||
      `chapter ${sec.sectionNumber}`.includes(q),
  );

  const activeSectionMeta = useMemo(
    () => sections.find((s) => s.sectionNumber === selectedSection) ?? sections[0],
    [sections, selectedSection],
  );

  const tabOptions = useMemo<ReadonlyArray<SegmentedOption<HadithIndexTab>>>(
    () => [
      {
        id: 'books',
        label: 'Books',
        count: HADITH_BOOKS.length,
        icon: Books,
      },
      {
        id: 'chapters',
        label: 'Chapters',
        count: sections.length,
        icon: ListBullets,
      },
    ],
    [sections.length],
  );

  const handleBookPick = (bookId: string) => {
    if (bookId !== selectedBookId) {
      onSelectBook(bookId);
    }
    // Always drill into Chapters so users immediately discover & navigate chapters of the chosen book
    onChangeTab('chapters');
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Pinned Top Navigation Controls */}
      <div className="pb-3 border-b border-hairline shrink-0 space-y-2.5">
        <SegmentedTabs
          ariaLabel="Switch between Hadith Books and Chapters"
          options={tabOptions}
          value={activeTab}
          onChange={onChangeTab}
          fullWidth
        />

        {activeTab === 'books' ? (
          <div className="space-y-2">
            {/* Compact Active Chapter Shortcut Strip */}
            <button
              type="button"
              onClick={() => onChangeTab('chapters')}
              className="w-full min-h-[44px] sm:min-h-[40px] px-2.5 py-1.5 rounded-[var(--ds-radius-control)] bg-subtle/70 hover:bg-subtle border border-hairline flex items-center justify-between gap-2 text-left transition-colors active:scale-[0.99] group"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-ink-muted truncate">
                  Reading <span className="font-semibold text-ink">{activeBook.name}</span>
                </p>
                <p className="text-[11px] font-medium text-accent truncate tabular-nums">
                  Ch. {selectedSection}: {activeSectionMeta?.title ?? 'Opening Chapter'}
                </p>
              </div>
              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-accent shrink-0 whitespace-nowrap">
                <span>Chapters</span>
                <CaretRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>

            {/* Scholarly Tier Filter Row */}
            <div
              role="radiogroup"
              aria-label="Filter collections by scholarly tier"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar"
            >
              {TIER_OPTIONS.map((opt) => {
                const selected = tierFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onChangeTierFilter(opt.id)}
                    className={`min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-[var(--ds-radius-inset)] text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      selected
                        ? 'bg-accent/12 text-accent font-semibold'
                        : 'text-ink-muted hover:text-ink hover:bg-subtle'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {/* Active Book Breadcrumb / Switcher */}
            <button
              type="button"
              onClick={() => onChangeTab('books')}
              className="w-full min-h-[44px] px-2.5 py-2 rounded-[var(--ds-radius-control)] bg-subtle/70 hover:bg-subtle border border-hairline flex items-center justify-between gap-2 text-left transition-colors active:scale-[0.99] group"
              aria-label={`Switch book from ${activeBook.name}`}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="w-7 h-7 rounded-[var(--ds-radius-inset)] bg-surface border border-hairline flex items-center justify-center text-ink-muted group-hover:text-accent shrink-0 transition-colors">
                  <CaretLeft className="w-3.5 h-3.5" weight="bold" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-ink truncate">{activeBook.name}</p>
                  <p className="text-[11px] text-ink-muted truncate tabular-nums">
                    {activeBook.tier} · {sections.length}{' '}
                    {sections.length === 1 ? 'chapter' : 'chapters'}
                  </p>
                </div>
              </div>
              <span
                dir="rtl"
                className="font-uthmani text-sm text-accent shrink-0 leading-none"
              >
                {activeBook.arabicName}
              </span>
            </button>

            {sections.length > 4 && (
              <SearchBar
                value={chapterSearch}
                onChange={setChapterSearch}
                placeholder="Filter chapters by title or #…"
                resultCount={filteredSections.length}
                totalCount={sections.length}
                size="sm"
              />
            )}
          </div>
        )}
      </div>

      {/* TAB 1: AUTHENTIC HADITH COLLECTIONS (BOOKS) */}
      {activeTab === 'books' && (
        <ScrollArea className="flex-1 min-h-0 pt-2.5">
          <div className="space-y-1.5 pb-2">
            {filteredBooks.map((book) => {
              const chapterCount = getBookSections(book.id).length;
              const chapterLabel = chapterCount === 1 ? '1 chapter' : `${chapterCount} chapters`;
              return (
                <BookCard
                  key={book.id}
                  title={book.name}
                  arabicTitle={book.arabicName}
                  meta={`${book.tier} · ${chapterLabel} · ~${book.totalHadithsApprox.toLocaleString()}`}
                  active={book.id === selectedBookId}
                  onClick={() => handleBookPick(book.id)}
                />
              );
            })}
          </div>
        </ScrollArea>
      )}

      {/* TAB 2: CHAPTERS OF THE ACTIVE BOOK */}
      {activeTab === 'chapters' && (
        <ScrollArea className="flex-1 min-h-0 pt-2.5">
          {filteredSections.length === 0 ? (
            <div className="py-8 px-3 text-center space-y-2">
              <p className="text-xs font-medium text-ink">No matching chapters</p>
              <p className="text-[11px] text-ink-muted">
                Try another keyword or clear your chapter filter.
              </p>
              {chapterSearch && (
                <button
                  type="button"
                  onClick={() => setChapterSearch('')}
                  className="min-h-[44px] sm:min-h-[36px] px-3 text-xs font-semibold text-accent hover:underline"
                >
                  Clear filter
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2 pb-2">
              <ListContainer>
                {filteredSections.map((sec) => {
                  const active = sec.sectionNumber === selectedSection;
                  return (
                    <ListItem
                      key={sec.sectionNumber}
                      compact
                      active={active}
                      leading={
                        <span
                          className={`w-6 h-6 rounded-[var(--ds-radius-inset)] text-[11px] font-semibold tabular-nums flex items-center justify-center ${
                            active
                              ? 'bg-accent text-accent-ink'
                              : 'bg-subtle text-ink-muted'
                          }`}
                        >
                          {sec.sectionNumber}
                        </span>
                      }
                      title={sec.title}
                      trailing={
                        active ? (
                          <Check className="w-4 h-4 text-accent shrink-0" weight="bold" />
                        ) : undefined
                      }
                      onClick={() => onSelectSection(sec.sectionNumber)}
                    />
                  );
                })}
              </ListContainer>

              {sections.length === 1 && (
                <div className="pt-2 px-1 flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                  <span>Complete anthology in a single volume.</span>
                  <button
                    type="button"
                    onClick={() => onChangeTab('books')}
                    className="font-semibold text-accent hover:underline whitespace-nowrap shrink-0"
                  >
                    All books
                  </button>
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      )}
    </div>
  );
};
