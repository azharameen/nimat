import React, { useEffect, useMemo, useState } from 'react';
import {
  CaretUpDown,
  NotePencil,
  Pause,
  SidebarSimple,
  SpeakerHigh,
  Trash,
} from '@phosphor-icons/react';
import { HADITH_BOOKS } from '../data/hadithBooks';
import { useApp } from '../context/AppContext';
import { useChrome } from '../context/ChromeContext';
import { useClipboard, useFilteredList } from '../hooks/useReusableLogic';
import { fetchHadithSection, getBookSections } from '../services/hadithApi';
import {
  hadithSpeechController,
  type HadithSpeechState,
} from '../services/hadithSpeechController';
import { toSafeFirestoreId } from '../services/syncRepository';
import type { HadithItem } from '../types/app';
import { AdaptiveHadithToolbar } from './hadith/AdaptiveHadithToolbar';
import { HadithNarrationDock } from './hadith/HadithNarrationDock';
import {
  HadithCollectionIndex,
  type HadithIndexTab,
  type HadithTierFilter,
} from './hadith/HadithCollectionIndex';
import { BookmarkFolderSheet } from './BookmarkFolderSheet';
import {
  BottomSheet,
  Button,
  EmptyState,
  FormField,
  IconButton,
  MasterDetailLayout,
  PageHeader,
  SearchBar,
  SkeletonCard,
  SurfaceCard,
  Textarea,
  Tooltip,
} from './ui';

export const HadithLibrary: React.FC = () => {
  const {
    state,
    toggleBookmark,
    isBookmarked,
    addToHifz,
    saveReflectionNote,
    removeReflectionNote,
    askScholarWithContext,
    targetHadithBook,
    openShareCard,
    openRecitationCoach,
    showToast,
  } = useApp();
  const { chromeHidden, sidebarCollapsed } = useChrome();

  const [speechState, setSpeechState] = useState<HadithSpeechState>(() =>
    hadithSpeechController.getState(),
  );

  const [selectedBookId, setSelectedBookId] = useState<string>(
    () => targetHadithBook?.bookId ?? 'bukhari',
  );
  const sections = useMemo(() => getBookSections(selectedBookId), [selectedBookId]);
  const [selectedSection, setSelectedSection] = useState<number>(
    () => getBookSections(targetHadithBook?.bookId ?? 'bukhari')[0]?.sectionNumber ?? 1,
  );
  const [items, setItems] = useState<HadithItem[]>([]);
  const [sourceLabel, setSourceLabel] = useState<'cdn' | 'cache' | 'bundled'>('bundled');
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>(
    () => targetHadithBook?.searchQuery ?? '',
  );
  const [tierFilter, setTierFilter] = useState<HadithTierFilter>('all');
  const [indexTab, setIndexTab] = useState<HadithIndexTab>('books');
  const [librarySheetOpen, setLibrarySheetOpen] = useState<boolean>(false);
  const [desktopPaneOpen, setDesktopPaneOpen] = useState<boolean>(true);
  const [activePopoverHadithId, setActivePopoverHadithId] = useState<string | null>(null);
  const [folderPickerBookmarkId, setFolderPickerBookmarkId] = useState<string | null>(null);
  const [noteSheetHadith, setNoteSheetHadith] = useState<HadithItem | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>('');

  const getHadithNoteKey = (hadith: HadithItem) =>
    `hadith:${hadith.bookId}:${hadith.hadithNumber}`;

  const getHadithBookmarkId = (hadith: HadithItem) =>
    toSafeFirestoreId(`hadith_${hadith.id}`);

  const handleOpenFolderPicker = (hadith: HadithItem) => {
    if (!isBookmarked(hadith.id)) {
      toggleBookmark({
        id: `hadith_${hadith.id}`,
        type: 'hadith',
        referenceKey: hadith.id,
        title: `${hadith.bookName} · #${hadith.hadithNumber}`,
        arabicSnippet: hadith.arabic.slice(0, 600),
        englishSnippet: hadith.english.slice(0, 600),
        bookId: hadith.bookId,
      });
    }
    setFolderPickerBookmarkId(getHadithBookmarkId(hadith));
  };

  const handleOpenNoteSheet = (hadith: HadithItem) => {
    const existing = state.notes.find((n) => n.referenceKey === getHadithNoteKey(hadith));
    setNoteDraft(existing?.content ?? '');
    setNoteSheetHadith(hadith);
  };

  const { copy: copyToClipboard } = useClipboard({
    onError: () => showToast('Unable to copy to clipboard on this browser.'),
  });

  const handleCopyHadith = async (hadith: HadithItem) => {
    const parts = [
      hadith.arabic ? hadith.arabic : null,
      hadith.narrator ? `Narrated by ${hadith.narrator}:` : null,
      `"${hadith.english}"`,
      `— ${hadith.bookName} #${hadith.hadithNumber} (${hadith.grade})`,
    ].filter(Boolean);
    const ok = await copyToClipboard(parts.join('\n\n'));
    if (ok) {
      showToast(`Copied ${hadith.bookName} #${hadith.hadithNumber}`);
    }
  };

  const activeBook = useMemo(
    () => HADITH_BOOKS.find((b) => b.id === selectedBookId) ?? HADITH_BOOKS[0],
    [selectedBookId],
  );

  const activeSectionMeta = useMemo(
    () => sections.find((s) => s.sectionNumber === selectedSection) ?? sections[0],
    [sections, selectedSection],
  );

  const handleSelectBook = (bookId: string) => {
    const firstSection = getBookSections(bookId)[0]?.sectionNumber ?? 1;
    setSelectedBookId(bookId);
    setSelectedSection(firstSection);
    setSearchTerm('');
  };

  useEffect(() => {
    if (targetHadithBook?.bookId) {
      const exists = HADITH_BOOKS.some((b) => b.id === targetHadithBook.bookId);
      if (exists) {
        const firstSection = getBookSections(targetHadithBook.bookId)[0]?.sectionNumber ?? 1;
        setSelectedBookId(targetHadithBook.bookId);
        setSelectedSection(firstSection);
        setTierFilter('all');
        setSearchTerm(targetHadithBook.searchQuery ?? '');
      }
    }
  }, [targetHadithBook]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchHadithSection(selectedBookId, selectedSection)
      .then((res) => {
        if (!mounted) return;
        setItems(res.items);
        setSourceLabel(res.source);
        setLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [selectedBookId, selectedSection]);

  const { filtered: filteredHadiths } = useFilteredList(
    items,
    searchTerm,
    (h, q, raw) =>
      h.english.toLowerCase().includes(q) ||
      h.arabic.includes(raw) ||
      h.hadithNumber.toLowerCase().includes(q) ||
      h.sectionTitle.toLowerCase().includes(q),
  );

  useEffect(() => {
    const unsub = hadithSpeechController.subscribe(setSpeechState);
    return () => {
      unsub();
      hadithSpeechController.stop();
    };
  }, []);

  const activeSpeechIndex = useMemo(
    () =>
      speechState.activeHadithId
        ? filteredHadiths.findIndex((h) => h.id === speechState.activeHadithId)
        : -1,
    [filteredHadiths, speechState.activeHadithId],
  );

  useEffect(() => {
    if (!speechState.activeHadithId || activeSpeechIndex === -1) {
      hadithSpeechController.setTrackHandlers({ onPrev: null, onNext: null });
      return;
    }
    hadithSpeechController.setTrackHandlers({
      onPrev:
        activeSpeechIndex > 0
          ? () => hadithSpeechController.playHadith(filteredHadiths[activeSpeechIndex - 1])
          : null,
      onNext:
        activeSpeechIndex < filteredHadiths.length - 1
          ? () => hadithSpeechController.playHadith(filteredHadiths[activeSpeechIndex + 1])
          : null,
    });
  }, [activeSpeechIndex, filteredHadiths, speechState.activeHadithId]);

  const handleToggleHadithNarration = (hadith: HadithItem) => {
    if (!speechState.supported) {
      showToast('Spoken narration is not supported on this browser.');
      return;
    }
    hadithSpeechController.playHadith(hadith);
  };

  const handleListenChapter = () => {
    if (!speechState.supported) {
      showToast('Spoken narration is not supported on this browser.');
      return;
    }
    if (activeSpeechIndex !== -1) {
      hadithSpeechController.togglePlayPause();
      return;
    }
    if (filteredHadiths.length > 0) {
      hadithSpeechController.playHadith(filteredHadiths[0]);
    }
  };

  return (
    <div className={speechState.activeHadithId ? 'pb-24' : undefined}>
      {/* Adaptive Master-Detail Layout */}
      <MasterDetailLayout
        asideLabel="Hadith books and chapters"
        asideVisible={desktopPaneOpen}
        asideClassName="h-[calc(100dvh-var(--app-header-h)-2rem)]"
        aside={
          <>
            <div className="flex items-center justify-between pb-2.5 shrink-0">
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold text-ink truncate">
                  Hadith Index
                </h2>
                <p className="type-micro truncate">
                  {HADITH_BOOKS.length} books · {sections.length}{' '}
                  {sections.length === 1 ? 'chapter' : 'chapters'}
                </p>
              </div>
              <IconButton
                onClick={() => setDesktopPaneOpen(false)}
                aria-label="Collapse Hadith index pane"
                tooltip="Collapse index"
              >
                <SidebarSimple className="w-[18px] h-[18px]" weight="duotone" />
              </IconButton>
            </div>
            <HadithCollectionIndex
              selectedBookId={selectedBookId}
              activeBook={activeBook}
              sections={sections}
              selectedSection={selectedSection}
              activeTab={indexTab}
              onChangeTab={setIndexTab}
              tierFilter={tierFilter}
              onChangeTierFilter={setTierFilter}
              onSelectBook={handleSelectBook}
              onSelectSection={setSelectedSection}
            />
          </>
        }
      >
        <div className="space-y-3.5 sm:space-y-4">
          <PageHeader
            sticky
            showReadingProgress
            kicker="Kutub al-Sittah · Muwatta Malik · Nawawi 40 · Qudsi 40 · Riyad as-Salihin"
            title="Hadith Library"
            actions={
              <>
                <Button
                  variant="primary"
                  size="sm"
                  className="md:hidden"
                  onClick={() => {
                    setIndexTab('books');
                    setLibrarySheetOpen(true);
                  }}
                >
                  <CaretUpDown className="w-4 h-4" />
                  <span>Collections</span>
                </Button>
                {!desktopPaneOpen && (
                  <Tooltip content="Open Hadith books & chapters index" side="bottom">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="hidden md:inline-flex"
                      onClick={() => setDesktopPaneOpen(true)}
                    >
                      <SidebarSimple className="w-4 h-4" />
                      <span>Index</span>
                    </Button>
                  </Tooltip>
                )}
              </>
            }
          />

          {/* Compact Mobile Active Book/Chapter Strip */}
          <button
            type="button"
            onClick={() => {
              setIndexTab('chapters');
              setLibrarySheetOpen(true);
            }}
            className="md:hidden w-full min-h-[48px] px-3.5 py-2 rounded-[var(--ds-radius-control)] bg-surface border border-hairline-strong flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-transform"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink truncate">{activeBook.name}</p>
              <p className="type-micro truncate tabular-nums">
                Ch. {selectedSection}: {activeSectionMeta?.title ?? 'Select Chapter'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent shrink-0 whitespace-nowrap">
              <span>Chapters</span>
              <CaretUpDown className="w-4 h-4" />
            </span>
          </button>

          <SurfaceCard padding="md" className="space-y-2.5">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <h2 className="type-heading font-semibold text-ink">{activeBook.name}</h2>
                  <span dir="rtl" className="font-uthmani text-lg text-accent">
                    {activeBook.arabicName}
                  </span>
                </div>
                <p className="text-xs text-ink-muted mt-0.5">
                  {activeBook.author} ({activeBook.era}) ·{' '}
                  {sourceLabel === 'cache'
                    ? 'Saved offline'
                    : sourceLabel === 'cdn'
                      ? 'Online scholarly index'
                      : 'Built-in collection'}
                </p>
              </div>

              {speechState.supported && !loading && filteredHadiths.length > 0 && (
                <Tooltip
                  content={
                    activeSpeechIndex !== -1 && speechState.isPlaying
                      ? 'Pause spoken chapter narration'
                      : 'Read this chapter aloud'
                  }
                  side="bottom"
                >
                  <Button
                    variant={activeSpeechIndex !== -1 && speechState.isPlaying ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={handleListenChapter}
                    className="shrink-0 whitespace-nowrap"
                  >
                    {activeSpeechIndex !== -1 && speechState.isPlaying ? (
                      <Pause className="w-4 h-4 shrink-0" weight="fill" />
                    ) : (
                      <SpeakerHigh className="w-4 h-4 shrink-0" weight="duotone" />
                    )}
                    <span>
                      {activeSpeechIndex !== -1
                        ? speechState.isPlaying
                          ? 'Pause Chapter'
                          : 'Resume Chapter'
                        : 'Listen to Chapter'}
                    </span>
                  </Button>
                </Tooltip>
              )}
            </div>

            <p className="text-xs text-ink-muted leading-relaxed">{activeBook.description}</p>

            {/* Unified SearchBar with / shortcut & live match count */}
            <div className="pt-0.5">
              <SearchBar
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder={`Filter narrations in Book ${selectedSection}…`}
                primaryShortcutTarget
                shortcutHint="/"
                resultCount={filteredHadiths.length}
                totalCount={items.length}
              />
            </div>
          </SurfaceCard>

          {/* Narrations Feed */}
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <SkeletonCard key={i} lines={3} />
              ))}
            </div>
          ) : filteredHadiths.length === 0 ? (
            <EmptyState
              title="No matching narrations"
              description="No narrations match your filter in this chapter. Try clearing your search or switching chapters."
              action={
                searchTerm ? (
                  <Button variant="secondary" onClick={() => setSearchTerm('')}>
                    Clear Search
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-3">
              {filteredHadiths.map((hadith) => {
                const bookmarked = isBookmarked(hadith.id);
                const bookmarkDocId = getHadithBookmarkId(hadith);
                const assignedFolder = state.preferences.bookmarkFolders.find((f) =>
                  f.bookmarkIds.includes(bookmarkDocId),
                );
                const hadithNote = state.notes.find(
                  (n) => n.referenceKey === getHadithNoteKey(hadith),
                );
                const isNarrating = speechState.activeHadithId === hadith.id;
                const isNarrationPlaying = isNarrating && speechState.isPlaying;
                return (
                  <SurfaceCard
                    key={hadith.id}
                    as="article"
                    tone={isNarrating ? 'custom' : 'default'}
                    padding="md"
                    className={
                      isNarrating
                        ? 'bg-surface border border-accent/55 ring-1 ring-accent/25'
                        : undefined
                    }
                  >
                    <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-hairline relative">
                      <div className="flex items-center gap-1.5 text-xs text-ink-muted min-w-0 flex-1 max-w-[65%] sm:max-w-[60%] overflow-hidden whitespace-nowrap">
                        <span className="font-semibold text-accent shrink-0 truncate max-w-[130px] sm:max-w-[180px]">
                          {hadith.bookName}
                        </span>
                        <span aria-hidden="true" className="opacity-40 shrink-0">·</span>
                        <span className="tabular-nums font-medium text-ink shrink-0">
                          #{hadith.hadithNumber}
                        </span>
                        <span aria-hidden="true" className="opacity-40 shrink-0 hidden sm:inline">·</span>
                        <span className="truncate min-w-0 hidden sm:inline" title={hadith.sectionTitle}>
                          {hadith.sectionTitle}
                        </span>
                        <span aria-hidden="true" className="opacity-40 shrink-0">·</span>
                        <span className="font-medium text-gold shrink-0">{hadith.grade}</span>
                        {assignedFolder && (
                          <>
                            <span aria-hidden="true" className="opacity-40 shrink-0 hidden lg:inline">·</span>
                            <span className="text-ink-muted truncate max-w-[110px] hidden lg:inline">
                              {assignedFolder.name}
                            </span>
                          </>
                        )}
                      </div>

                      <AdaptiveHadithToolbar
                        hadith={hadith}
                        bookmarked={bookmarked}
                        assignedFolder={assignedFolder}
                        hadithNote={hadithNote}
                        isNarrating={isNarrating}
                        isNarrationPlaying={isNarrationPlaying}
                        onToggleNarration={() => handleToggleHadithNarration(hadith)}
                        isPopoverOpen={activePopoverHadithId === hadith.id}
                        onTogglePopover={() =>
                          setActivePopoverHadithId((cur) => (cur === hadith.id ? null : hadith.id))
                        }
                        onClosePopover={() => setActivePopoverHadithId(null)}
                        onToggleBookmark={() =>
                          toggleBookmark({
                            id: `hadith_${hadith.id}`,
                            type: 'hadith',
                            referenceKey: hadith.id,
                            title: `${hadith.bookName} · #${hadith.hadithNumber}`,
                            arabicSnippet: hadith.arabic.slice(0, 600),
                            englishSnippet: hadith.english.slice(0, 600),
                            bookId: hadith.bookId,
                          })
                        }
                        onOpenShareCard={() =>
                          openShareCard({
                            kind: 'hadith',
                            arabic: hadith.arabic || hadith.english,
                            translation: hadith.english,
                            citation: `${hadith.bookName} #${hadith.hadithNumber}`,
                            subtitle: hadith.narrator
                              ? `Narrated by ${hadith.narrator} · ${hadith.grade}`
                              : `${hadith.sectionTitle} · ${hadith.grade}`,
                          })
                        }
                        onOpenFolderPicker={() => handleOpenFolderPicker(hadith)}
                        onOpenNoteSheet={() => handleOpenNoteSheet(hadith)}
                        onCopy={() => void handleCopyHadith(hadith)}
                        onOpenRecitationCoach={() =>
                          openRecitationCoach({
                            kind: 'hadith',
                            referenceKey: hadith.id,
                            referenceLabel: `${hadith.bookName} · #${hadith.hadithNumber}`,
                            subtitle: hadith.sectionTitle,
                            arabic: hadith.arabic,
                            translation: hadith.english,
                          })
                        }
                        onAddToHifz={() =>
                          addToHifz({
                            id: `hadith_${hadith.id}`,
                            type: 'hadith',
                            referenceKey: hadith.id,
                            title: `${hadith.bookName} · #${hadith.hadithNumber}`,
                            arabic: hadith.arabic || hadith.english,
                            translation: hadith.english,
                          })
                        }
                        onAskScholar={() =>
                          askScholarWithContext(
                            `Explain the commentary (Sharh), lessons, and Quranic connections of this authentic Hadith from ${hadith.bookName} (#${hadith.hadithNumber}).`,
                            `${hadith.bookName} #${hadith.hadithNumber} (${hadith.grade})\n${hadith.english}`,
                            `${hadith.bookName} #${hadith.hadithNumber}`,
                          )
                        }
                      />
                    </div>

                    {hadith.arabic && (
                      <p dir="rtl" className="mt-3.5 text-right font-uthmani elder-arabic text-xl sm:text-2xl text-ink">
                        {hadith.arabic}
                      </p>
                    )}

                    {hadith.narrator && (
                      <p className="mt-3 text-xs font-medium text-ink-muted">
                        Narrated by {hadith.narrator}
                      </p>
                    )}

                    <p className="mt-1.5 text-sm sm:text-[15px] elder-body text-ink-body leading-relaxed max-w-[72ch]">
                      {hadith.english}
                    </p>

                    {hadithNote && (
                      <div className="mt-3.5 pt-2.5 border-t border-hairline flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="type-micro font-semibold text-accent inline-flex items-center gap-1.5">
                            <NotePencil className="w-3.5 h-3.5" weight="duotone" />
                            <span>Reflection Note</span>
                          </p>
                          <p className="mt-1 text-xs sm:text-sm text-ink-body leading-relaxed whitespace-pre-wrap">
                            {hadithNote.content}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenNoteSheet(hadith)}
                          className="min-h-[44px] sm:min-h-[36px] px-2.5 text-xs font-medium text-ink-muted hover:text-accent shrink-0"
                        >
                          Edit
                        </button>
                      </div>
                    )}
                  </SurfaceCard>
                );
              })}
            </div>
          )}
        </div>
      </MasterDetailLayout>

      {/* Mobile Book & Chapter Picker Bottom Sheet */}
      <BottomSheet
        open={librarySheetOpen}
        onClose={() => setLibrarySheetOpen(false)}
        title="Hadith Index"
        subtitle={`${activeBook.name} · Ch. ${selectedSection}`}
        maxHeightClass="max-h-[86dvh]"
        footer={
          <Button variant="secondary" fullWidth onClick={() => setLibrarySheetOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="h-[62dvh] flex flex-col">
          <HadithCollectionIndex
            selectedBookId={selectedBookId}
            activeBook={activeBook}
            sections={sections}
            selectedSection={selectedSection}
            activeTab={indexTab}
            onChangeTab={setIndexTab}
            tierFilter={tierFilter}
            onChangeTierFilter={setTierFilter}
            onSelectBook={handleSelectBook}
            onSelectSection={(secNum) => {
              setSelectedSection(secNum);
              setLibrarySheetOpen(false);
            }}
          />
        </div>
      </BottomSheet>

      {/* Hadith Personal Reflection Note Editor */}
      <BottomSheet
        open={Boolean(noteSheetHadith)}
        onClose={() => setNoteSheetHadith(null)}
        desktopVariant="dialog"
        title={
          noteSheetHadith
            ? `Reflection · ${noteSheetHadith.bookName} #${noteSheetHadith.hadithNumber}`
            : 'Reflection Note'
        }
        subtitle="Saved privately to your Reflection Notes"
        footer={
          noteSheetHadith
            ? (() => {
                const existingNote = state.notes.find(
                  (n) => n.referenceKey === getHadithNoteKey(noteSheetHadith),
                );
                return (
                  <div className="flex items-center justify-between gap-2">
                    {existingNote ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          removeReflectionNote(existingNote.id);
                          setNoteDraft('');
                          setNoteSheetHadith(null);
                        }}
                      >
                        <Trash className="w-4 h-4 text-danger" />
                        <span className="text-danger">Delete</span>
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setNoteSheetHadith(null)}
                      >
                        Cancel
                      </Button>
                    )}

                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!noteDraft.trim()}
                      onClick={() => {
                        saveReflectionNote(
                          getHadithNoteKey(noteSheetHadith),
                          `${noteSheetHadith.bookName} · #${noteSheetHadith.hadithNumber}`,
                          noteDraft.trim(),
                        );
                        setNoteSheetHadith(null);
                      }}
                    >
                      <NotePencil className="w-4 h-4" />
                      <span>{existingNote ? 'Update Note' : 'Save Note'}</span>
                    </Button>
                  </div>
                );
              })()
            : undefined
        }
      >
        {noteSheetHadith && (
          <div className="space-y-3.5">
            <p className="text-xs text-ink-muted leading-relaxed line-clamp-3">
              “{noteSheetHadith.english}”
            </p>
            <FormField label="Personal reflection" htmlFor="hadith-reflection-note">
              <Textarea
                id="hadith-reflection-note"
                rows={5}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Write a personal reflection, lesson, or practical action from this Hadith..."
              />
            </FormField>
          </div>
        )}
      </BottomSheet>

      {/* Shared Bookmark Folder Picker */}
      <BookmarkFolderSheet
        bookmarkId={folderPickerBookmarkId}
        onClose={() => setFolderPickerBookmarkId(null)}
        subtitle="Organize your saved Hadiths into custom collections"
      />

      {/* Floating Client-Side Hadith Narration Player */}
      <HadithNarrationDock
        speechState={speechState}
        sidebarCollapsed={sidebarCollapsed}
        chromeHidden={chromeHidden}
        hasPrev={activeSpeechIndex > 0}
        hasNext={activeSpeechIndex !== -1 && activeSpeechIndex < filteredHadiths.length - 1}
      />
    </div>
  );
};
