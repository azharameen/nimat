import React, { useEffect, useState } from 'react';
import {
  BookmarkSimple,
  BookOpen,
  CaretLeft,
  CaretRight,
  Copy,
  FolderSimple,
  NotePencil,
  PushPin,
  Sparkle,
  SpeakerHigh,
  Trash,
} from '@phosphor-icons/react';
import { SURAHS, TAFSIR_EDITIONS } from '../../data/surahs';
import { useApp } from '../../context/AppContext';
import { audioController } from '../../services/audioController';
import { fetchAyahTafsir } from '../../services/quranApi';
import { alignTajweedTokensToWords } from '../../services/quranTextParser';
import type { AyahData, ReadingScript } from '../../types/app';
import { BottomSheet, Button, FormField, SegmentedTabs, Select, SkeletonLines, SurfaceCard, Textarea } from '../ui';
import { TajweedText, TajweedWordTokens } from './TajweedText';

export type StudyDrawerTab = 'tafsir' | 'words' | 'notes' | 'ai';

const STUDY_TABS: ReadonlyArray<{ id: StudyDrawerTab; label: string }> = [
  { id: 'tafsir', label: 'Tafsir' },
  { id: 'words', label: 'Words' },
  { id: 'notes', label: 'Notes' },
  { id: 'ai', label: 'Ask AI' },
];

export const AyahStudyDrawer: React.FC<{
  ayah: AyahData | null;
  initialTab?: StudyDrawerTab;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  script: ReadingScript;
  wordAudioEnabled?: boolean;
  activeWordAudioUrl: string | null;
  onCopyAyah?: (ayah: AyahData) => void;
  onOpenFolderPicker?: (ayah: AyahData) => void;
}> = ({
  ayah,
  initialTab = 'tafsir',
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
  script,
  wordAudioEnabled = true,
  activeWordAudioUrl,
  onCopyAyah,
  onOpenFolderPicker,
}) => {
  const {
    state,
    updatePreferences,
    isBookmarked,
    toggleBookmark,
    isVersePinned,
    togglePinVerse,
    saveReflectionNote,
    removeReflectionNote,
    askScholarWithContext,
  } = useApp();

  const [tab, setTab] = useState<StudyDrawerTab>(initialTab);
  const [tafsirParagraphs, setTafsirParagraphs] = useState<string[]>([]);
  const [loadingTafsir, setLoadingTafsir] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  const selectedTafsirId = state.preferences.preferredTafsirId || 169;
  const activeTafsirMeta =
    TAFSIR_EDITIONS.find((t) => t.id === selectedTafsirId) ?? TAFSIR_EDITIONS[0];

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, ayah?.verseKey]);

  const surahNum = ayah?.surahNumber ?? (ayah ? Number(ayah.verseKey.split(':')[0]) : 1);
  const surahMeta = SURAHS.find((s) => s.number === surahNum) ?? SURAHS[0];
  const savedNote = ayah ? state.notes.find((n) => n.referenceKey === ayah.verseKey) : undefined;

  useEffect(() => {
    setNoteDraft(savedNote?.content ?? '');
  }, [ayah?.verseKey, savedNote?.content]);

  useEffect(() => {
    if (!ayah || tab !== 'tafsir') return;
    let active = true;
    setLoadingTafsir(true);
    fetchAyahTafsir(ayah.verseKey, selectedTafsirId)
      .then((paras) => {
        if (!active) return;
        setTafsirParagraphs(paras);
        setLoadingTafsir(false);
      })
      .catch(() => {
        if (!active) return;
        setTafsirParagraphs(['Unable to load commentary right now.']);
        setLoadingTafsir(false);
      });
    return () => {
      active = false;
    };
  }, [ayah?.verseKey, selectedTafsirId, tab]);

  const arabicFontClass = script === 'indopak' ? 'font-indopak' : 'font-uthmani';
  const bookmarked = ayah ? isBookmarked(ayah.verseKey) : false;
  const pinned = ayah ? isVersePinned(ayah.verseKey) : false;

  const askPrompt = (question: string) => {
    if (!ayah) return;
    onClose();
    askScholarWithContext(
      question,
      `${ayah.verseKey} — ${ayah.textUthmani}\nTranslation: ${ayah.translation}`,
      `Surah ${surahMeta.englishName} ${ayah.verseKey}`,
    );
  };

  return (
    <BottomSheet
      open={Boolean(ayah)}
      onClose={onClose}
      desktopVariant="drawer"
      maxWidthClass="md:max-w-lg"
      title={ayah ? `${surahMeta.englishName} · ${ayah.verseKey}` : 'Ayah Study'}
      subtitle={
        ayah
          ? `${surahMeta.translation}${ayah.juz ? ` · Juz ${ayah.juz}` : ''}${
              ayah.page ? ` · Page ${ayah.page}` : ''
            }`
          : undefined
      }
      footer={
        ayah ? (
          <div className="flex items-center justify-between gap-2">
            <Button variant="secondary" size="sm" disabled={!hasPrev} onClick={onPrev}>
              <CaretLeft className="w-4 h-4" />
              <span>Prev Ayah</span>
            </Button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  togglePinVerse({
                    verseKey: ayah.verseKey,
                    surahNumber: surahNum,
                    ayahNumber: ayah.numberInSurah,
                    surahName: surahMeta.englishName,
                    arabic: ayah.textUthmani,
                    translation: ayah.translation,
                  })
                }
                className={`min-h-[40px] px-3 rounded-[var(--ds-radius-control)] border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  pinned
                    ? 'bg-accent/12 border-accent/35 text-accent'
                    : 'bg-surface border-hairline text-ink-muted hover:text-ink'
                }`}
              >
                <PushPin className="w-3.5 h-3.5" weight={pinned ? 'fill' : 'regular'} />
                <span>{pinned ? 'Pinned' : 'Pin'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  toggleBookmark({
                    id: `quran_${ayah.verseKey}`,
                    type: 'quran',
                    referenceKey: ayah.verseKey,
                    title: `${surahMeta.englishName} · Ayah ${ayah.numberInSurah}`,
                    arabicSnippet: ayah.textUthmani,
                    englishSnippet: ayah.translation,
                    surahNumber: surahNum,
                    ayahNumber: ayah.numberInSurah,
                  })
                }
                className={`min-h-[44px] sm:min-h-[40px] px-3 rounded-[var(--ds-radius-control)] border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  bookmarked
                    ? 'bg-gold/12 border-gold/35 text-gold'
                    : 'bg-surface border-hairline text-ink-muted hover:text-ink'
                }`}
              >
                <BookmarkSimple className="w-3.5 h-3.5" weight={bookmarked ? 'fill' : 'regular'} />
                <span>{bookmarked ? 'Saved' : 'Save'}</span>
              </button>
            </div>

            <Button variant="secondary" size="sm" disabled={!hasNext} onClick={onNext}>
              <span>Next Ayah</span>
              <CaretRight className="w-4 h-4" />
            </Button>
          </div>
        ) : undefined
      }
    >
      {ayah && (
        <div className="space-y-4">
          {/* Compact Verse Context Header — Flat Tonal Surface */}
          <SurfaceCard tone="custom" padding="sm" className="bg-subtle/45 border border-hairline space-y-2.5">
            <p dir="rtl" className={`${arabicFontClass} elder-arabic text-right text-2xl text-ink leading-[2.05]`}>
              {script === 'tajweed' && ayah.textTajweed ? (
                <TajweedText tajweedHtml={ayah.textTajweed} fallbackText={ayah.textUthmani} />
              ) : script === 'indopak' ? (
                ayah.textIndopak || ayah.textUthmani
              ) : (
                ayah.textUthmani
              )}
            </p>
            <p className="text-sm elder-body text-ink-body leading-relaxed">{ayah.translation}</p>

            {(onCopyAyah || onOpenFolderPicker) && (
              <div className="pt-2 border-t border-hairline flex items-center gap-3 text-xs">
                {onCopyAyah && (
                  <button
                    type="button"
                    onClick={() => onCopyAyah(ayah)}
                    className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1.5 font-medium text-ink-muted hover:text-accent transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Verse</span>
                  </button>
                )}
                {onCopyAyah && onOpenFolderPicker && (
                  <span className="text-hairline-strong" aria-hidden="true">
                    ·
                  </span>
                )}
                {onOpenFolderPicker && (
                  <button
                    type="button"
                    onClick={() => onOpenFolderPicker(ayah)}
                    className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1.5 font-medium text-ink-muted hover:text-gold transition-colors"
                  >
                    <FolderSimple className="w-3.5 h-3.5" />
                    <span>Add to Folder</span>
                  </button>
                )}
              </div>
            )}
          </SurfaceCard>

          {/* 4-Tab Study Switcher */}
          <SegmentedTabs
            ariaLabel="Ayah study sections"
            options={STUDY_TABS}
            value={tab}
            onChange={setTab}
            fullWidth
          />

          {/* TAB 1: MULTI-SCHOLAR TAFSIR */}
          {tab === 'tafsir' && (
            <div className="space-y-4">
              <FormField label="Classical & Scholarly Commentary" htmlFor="study-tafsir-select">
                <Select
                  id="study-tafsir-select"
                  sheetTitle="Tafsir Commentary"
                  value={String(selectedTafsirId)}
                  onValueChange={(val) => updatePreferences({ preferredTafsirId: Number(val) })}
                  options={TAFSIR_EDITIONS.map((ed) => ({
                    value: String(ed.id),
                    label: ed.name,
                    description: `${ed.author} · ${ed.language}`,
                  }))}
                />
              </FormField>

              {loadingTafsir ? (
                <SkeletonLines lines={3} />
              ) : (
                <div
                  dir={activeTafsirMeta.direction}
                  className={`space-y-3 ${
                    activeTafsirMeta.direction === 'rtl'
                      ? 'font-uthmani text-lg leading-[2.1] text-right text-ink'
                      : 'text-sm text-ink-body leading-relaxed'
                  }`}
                >
                  {tafsirParagraphs.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: WORD-BY-WORD WITH TAP-TO-HEAR AUDIO */}
          {tab === 'words' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-hairline">
                <p className="text-xs text-ink-muted">
                  Tap any word to hear pronunciation &amp; inspect its meaning.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    askPrompt(
                      `Provide a clear Arabic root (jadhr), word morphology (sarf), and Balagah (rhetorical eloquence) analysis for each key word in Surah ${surahMeta.englishName} (${ayah.verseKey}).`,
                    )
                  }
                  className="min-h-[34px] px-2.5 py-1 rounded-[var(--ds-radius-control)] border border-accent/35 bg-accent-soft/60 text-xs font-semibold text-accent hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Sparkle className="w-3.5 h-3.5" weight="duotone" />
                  <span>Arabic Roots &amp; Balagah</span>
                </button>
              </div>
              {ayah.words && ayah.words.length > 0 ? (() => {
                const tajweedWords =
                  script === 'tajweed' && ayah.textTajweed
                    ? alignTajweedTokensToWords(ayah.textTajweed, ayah.words)
                    : null;

                return (
                  <div dir="rtl" className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {ayah.words.map((w, idx) => {
                      const speaking = Boolean(
                        wordAudioEnabled && w.audioUrl && activeWordAudioUrl === w.audioUrl,
                      );
                      const tokens = tajweedWords?.[idx];
                      return (
                        <button
                          key={w.position}
                          type="button"
                          onClick={() =>
                            wordAudioEnabled &&
                            w.audioUrl &&
                            audioController.playWordAudio(w.audioUrl)
                          }
                          className={`p-3 rounded-[var(--ds-radius-control)] border text-center transition-colors ${
                            speaking
                              ? 'bg-accent/12 border-accent text-accent'
                              : 'bg-surface border-hairline hover:border-accent/40'
                          }`}
                        >
                          <p className={`${arabicFontClass} text-2xl leading-[1.95] text-ink`}>
                            {script === 'tajweed' && tokens && tokens.length > 0 ? (
                              <TajweedWordTokens tokens={tokens} interactiveTooltips />
                            ) : script === 'indopak' ? (
                              w.arabicIndopak || w.arabicUthmani
                            ) : (
                              w.arabicUthmani
                            )}
                          </p>
                          {w.transliteration && (
                            <p dir="ltr" className="mt-1 type-micro font-semibold text-accent">
                              {w.transliteration}
                            </p>
                          )}
                          <p dir="ltr" className="mt-0.5 text-xs text-ink-muted leading-snug">
                            {w.translation}
                          </p>
                          {wordAudioEnabled && w.audioUrl && (
                            <span
                              dir="ltr"
                              className="mt-2 inline-flex items-center gap-1 type-micro font-medium"
                            >
                              <SpeakerHigh
                                className={`w-3 h-3 ${speaking ? 'text-accent' : ''}`}
                                weight={speaking ? 'fill' : 'regular'}
                              />
                              <span>{speaking ? 'Playing' : 'Listen'}</span>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })() : (
                <p className="text-sm text-ink-muted py-4">
                  Word-by-word data loads automatically when connected online.
                </p>
              )}
            </div>
          )}

          {/* TAB 3: PERSONAL TADABBUR NOTES */}
          {tab === 'notes' && (
            <div className="space-y-3">
              <FormField label={`Reflection Note (${ayah.verseKey})`} htmlFor="study-note-area">
                <Textarea
                  id="study-note-area"
                  rows={6}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Write your reflections, lessons learned, or prayers inspired by this Ayah…"
                  className="leading-relaxed"
                />
              </FormField>
              <div className="flex items-center justify-between gap-2">
                {savedNote ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      removeReflectionNote(savedNote.id);
                      setNoteDraft('');
                    }}
                  >
                    <Trash className="w-4 h-4 text-danger" />
                    <span className="text-danger">Delete</span>
                  </Button>
                ) : (
                  <span className="text-xs text-ink-muted">Saved on device · syncs when signed in</span>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!noteDraft.trim()}
                  onClick={() =>
                    saveReflectionNote(
                      ayah.verseKey,
                      `${surahMeta.englishName} · Ayah ${ayah.numberInSurah}`,
                      noteDraft,
                    )
                  }
                >
                  <NotePencil className="w-4 h-4" />
                  <span>Save Note</span>
                </Button>
              </div>
            </div>
          )}

          {/* TAB 4: ASK AI ISLAMIC COMPANION */}
          {tab === 'ai' && (
            <div className="space-y-3">
              <p className="text-sm text-ink-muted leading-relaxed">
                Explore Surah {surahMeta.englishName} ({ayah.verseKey}) with AI Scholar, grounded in Quran, authentic Hadith, and classical tafsir.
              </p>
              <div className="space-y-2">
                {[
                  {
                    label: 'Classical Tafsir & Historical Context',
                    prompt: `Please share the classical tafsir, historical context (Asbab al-Nuzul if any), and main scholarly themes for Surah ${surahMeta.englishName} (${ayah.verseKey}).`,
                  },
                  {
                    label: 'Arabic Roots, Morphology & Balagah',
                    prompt: `Break down the trilateral Arabic roots (jadhr), grammatical morphology (sarf), and rhetorical eloquence (Balagah) in Surah ${surahMeta.englishName} (${ayah.verseKey}).`,
                  },
                  {
                    label: 'Related Authentic Hadiths & Daily Action',
                    prompt: `Share authentic Hadiths connected to Surah ${surahMeta.englishName} (${ayah.verseKey}) and practical ways to apply this verse in daily life.`,
                  },
                ].map((starter) => (
                  <button
                    key={starter.label}
                    type="button"
                    onClick={() => askPrompt(starter.prompt)}
                    className="w-full min-h-[48px] px-4 py-3 rounded-[var(--ds-radius-control)] bg-surface border border-hairline hover:border-accent/40 text-left flex items-center justify-between gap-3 transition-colors"
                  >
                    <span className="text-sm font-medium text-ink">{starter.label}</span>
                    <Sparkle className="w-4 h-4 text-accent shrink-0" weight="duotone" />
                  </button>
                ))}
              </div>
              <Button
                variant="primary"
                fullWidth
                onClick={() =>
                  askPrompt(
                    `Please provide a comprehensive scholarly reflection on Surah ${surahMeta.englishName} (${ayah.verseKey}).`,
                  )
                }
              >
                <BookOpen className="w-4 h-4" />
                <span>Continue in AI Scholar</span>
              </Button>
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
};
