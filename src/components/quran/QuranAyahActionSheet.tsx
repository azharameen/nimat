import React from 'react';
import {
  BookOpen,
  Brain,
  Copy,
  FolderSimple,
  Microphone,
  PushPin,
  Repeat,
  ShareNetwork,
  Sparkle,
} from '@phosphor-icons/react';
import { SURAHS } from '../../data/surahs';
import type { AyahData, ReadingScript, SurahMeta } from '../../types/app';
import { BottomSheet, Button, ListContainer, ListItem } from '../ui';

interface QuranAyahActionSheetProps {
  ayah: AyahData | null;
  surahMeta: SurahMeta;
  selectedSurahNum: number;
  script: ReadingScript;
  isVersePinned: (verseKey: string) => boolean;
  onClose: () => void;
  onPracticeRecitation: (ayah: AyahData, meta: SurahMeta) => void;
  onStudyAyah: (ayah: AyahData) => void;
  onTogglePin: (ayah: AyahData, surahNum: number, surahName: string) => void;
  onOpenFolderPicker: (ayah: AyahData) => void;
  onAddToHifz: (ayah: AyahData, surahNum: number, surahName: string) => void;
  onLoopFromAyah: (ayah: AyahData) => void;
  onAskScholar: (ayah: AyahData, surahName: string) => void;
  onShareCard: (ayah: AyahData, surahName: string) => void;
  onCopyAyah: (ayah: AyahData) => void;
}

export const QuranAyahActionSheet: React.FC<QuranAyahActionSheetProps> = ({
  ayah,
  surahMeta,
  selectedSurahNum,
  isVersePinned,
  onClose,
  onPracticeRecitation,
  onStudyAyah,
  onTogglePin,
  onOpenFolderPicker,
  onAddToHifz,
  onLoopFromAyah,
  onAskScholar,
  onShareCard,
  onCopyAyah,
}) => (
  <BottomSheet
    open={Boolean(ayah)}
    onClose={onClose}
    title={ayah ? `Ayah ${ayah.verseKey}` : 'Ayah Actions'}
    subtitle={ayah ? surahMeta.englishName : undefined}
    footer={
      <Button variant="secondary" fullWidth onClick={onClose}>
        Close
      </Button>
    }
  >
    {ayah && (() => {
      const sNum = ayah.surahNumber ?? selectedSurahNum;
      const resolvedMeta = SURAHS.find((s) => s.number === sNum) ?? surahMeta;
      const sName = resolvedMeta.englishName;

      return (
        <ListContainer>
          <ListItem
            leading={<Microphone className="w-[18px] h-[18px] text-accent" weight="duotone" />}
            title="Practice Recitation (AI Teacher)"
            subtitle="Check Tajweed, Makharij & get spoken voice coaching"
            onClick={() => onPracticeRecitation(ayah, resolvedMeta)}
          />
          <ListItem
            leading={<BookOpen className="w-[18px] h-[18px] text-accent" weight="duotone" />}
            title="Study Ayah (Tafsir & Words)"
            subtitle="Multi-scholar tafsir, word audio & notes"
            onClick={() => onStudyAyah(ayah)}
          />
          <ListItem
            leading={
              <PushPin
                className="w-[18px] h-[18px] text-accent"
                weight={isVersePinned(ayah.verseKey) ? 'fill' : 'regular'}
              />
            }
            title={
              isVersePinned(ayah.verseKey) ? 'Unpin Verse' : 'Pin Verse to Compare'
            }
            subtitle="Keep handy in the Pinned side-by-side tray"
            onClick={() => onTogglePin(ayah, sNum, sName)}
          />
          <ListItem
            leading={<FolderSimple className="w-[18px] h-[18px] text-gold" weight="duotone" />}
            title="Organize into Bookmark Folder"
            subtitle="Save and file under a custom collection"
            onClick={() => onOpenFolderPicker(ayah)}
          />
          <ListItem
            leading={<Brain className="w-[18px] h-[18px] text-accent" weight="duotone" />}
            title="Add to Hifz Studio"
            subtitle="Add to spaced-repetition memorization deck"
            onClick={() => onAddToHifz(ayah, sNum, sName)}
          />
          <ListItem
            leading={<Repeat className="w-[18px] h-[18px] text-accent" />}
            title="Loop From This Ayah"
            subtitle="Configure verse-range repeat for Hifz"
            onClick={() => onLoopFromAyah(ayah)}
          />
          <ListItem
            leading={<Sparkle className="w-[18px] h-[18px] text-accent" weight="duotone" />}
            title="Ask AI Scholar"
            subtitle="Explore tafsir, Arabic roots & authentic Hadiths"
            onClick={() => onAskScholar(ayah, sName)}
          />
          <ListItem
            leading={<ShareNetwork className="w-[18px] h-[18px] text-accent" />}
            title="Share Reflection Card"
            subtitle="Export calligraphy card image or text"
            onClick={() => onShareCard(ayah, sName)}
          />
          <ListItem
            leading={<Copy className="w-[18px] h-[18px] text-ink-muted" />}
            title="Copy Verse & Translation"
            subtitle="Copy formatted Arabic and English text"
            onClick={() => onCopyAyah(ayah)}
          />
        </ListContainer>
      );
    })()}
  </BottomSheet>
);
