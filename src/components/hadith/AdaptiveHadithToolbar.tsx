import React, { useMemo } from 'react';
import {
  BookmarkSimple,
  ShareNetwork,
  FolderSimple,
  NotePencil,
  Copy,
  Microphone,
  Brain,
  Sparkle,
  SpeakerHigh,
  Pause,
} from '@phosphor-icons/react';
import type { BookmarkFolder, HadithItem, ReflectionNote } from '../../types/app';
import { AdaptiveActionToolbar, type ToolbarAction } from '../ui/AdaptiveActionToolbar';

export interface AdaptiveHadithToolbarProps {
  hadith: HadithItem;
  bookmarked: boolean;
  assignedFolder?: BookmarkFolder;
  hadithNote?: ReflectionNote;
  isNarrating?: boolean;
  isNarrationPlaying?: boolean;
  onToggleNarration: () => void;
  onToggleBookmark: () => void;
  onOpenShareCard: () => void;
  onOpenFolderPicker: () => void;
  onOpenNoteSheet: () => void;
  onCopy: () => void;
  onOpenRecitationCoach: () => void;
  onAddToHifz: () => void;
  onAskScholar: () => void;
  /** Available card/feed content width in pixels */
  availableWidth?: number;
  /** Whether the more options popover menu is open */
  isPopoverOpen: boolean;
  onTogglePopover: () => void;
  onClosePopover: () => void;
}

export const AdaptiveHadithToolbar: React.FC<AdaptiveHadithToolbarProps> = ({
  hadith,
  bookmarked,
  assignedFolder,
  hadithNote,
  isNarrating = false,
  isNarrationPlaying = false,
  onToggleNarration,
  onToggleBookmark,
  onOpenShareCard,
  onOpenFolderPicker,
  onOpenNoteSheet,
  onCopy,
  onOpenRecitationCoach,
  onAddToHifz,
  onAskScholar,
  availableWidth,
  isPopoverOpen,
  onTogglePopover,
  onClosePopover,
}) => {
  const actions = useMemo<ToolbarAction[]>(() => {
    const list: ToolbarAction[] = [
      {
        id: 'listen',
        label: isNarrationPlaying
          ? 'Pause narration'
          : isNarrating
            ? 'Resume narration'
            : 'Listen to Hadith',
        icon: isNarrationPlaying ? (
          <Pause className="w-4 h-4" weight="fill" />
        ) : (
          <SpeakerHigh className="w-4 h-4" weight={isNarrating ? 'fill' : 'regular'} />
        ),
        minTier: 'compact',
        tone: 'accent',
        active: isNarrating,
        onClick: onToggleNarration,
      },
      {
        id: 'bookmark',
        label: bookmarked ? 'Remove bookmark' : 'Bookmark Hadith',
        icon: <BookmarkSimple className="w-4 h-4" weight={bookmarked ? 'fill' : 'regular'} />,
        minTier: 'compact',
        tone: 'gold',
        active: bookmarked,
        onClick: onToggleBookmark,
      },
      {
        id: 'share',
        label: 'Share reflection card',
        icon: <ShareNetwork className="w-4 h-4" />,
        minTier: 'medium',
        onClick: onOpenShareCard,
      },
    ];

    if (hadith.arabic) {
      list.push({
        id: 'recitation',
        label: 'Practice Arabic Recitation',
        subtitle: 'Check pronunciation & spoken teacher feedback',
        icon: <Microphone className="w-4 h-4 text-accent" weight="duotone" />,
        minTier: 'medium',
        onClick: onOpenRecitationCoach,
      });
    }

    list.push(
      {
        id: 'scholar',
        label: 'Ask AI Scholar',
        subtitle: 'Classical Sharh & Quran connections',
        icon: <Sparkle className="w-4 h-4 text-gold" weight="duotone" />,
        minTier: 'spacious',
        onClick: onAskScholar,
      },
      {
        id: 'note',
        label: hadithNote ? 'Edit Reflection Note' : 'Add Reflection Note',
        icon: (
          <NotePencil
            className="w-4 h-4 text-accent"
            weight={hadithNote ? 'fill' : 'regular'}
          />
        ),
        minTier: 'spacious',
        active: Boolean(hadithNote),
        badge: hadithNote ? 'Note saved' : undefined,
        onClick: onOpenNoteSheet,
      },
      {
        id: 'copy',
        label: 'Copy Hadith Text',
        icon: <Copy className="w-4 h-4 text-ink-muted" />,
        minTier: 'full',
        onClick: onCopy,
      },
      {
        id: 'folder',
        label: assignedFolder ? `Folder: ${assignedFolder.name}` : 'Organize into Folder',
        icon: (
          <FolderSimple
            className="w-4 h-4 text-gold"
            weight={assignedFolder ? 'fill' : 'regular'}
          />
        ),
        minTier: 'full',
        active: Boolean(assignedFolder),
        badge: assignedFolder ? assignedFolder.name : undefined,
        onClick: onOpenFolderPicker,
      },
      {
        id: 'hifz',
        label: 'Add to Hifz Studio',
        icon: <Brain className="w-4 h-4 text-accent" />,
        minTier: 'full',
        onClick: onAddToHifz,
      },
    );

    return list;
  }, [
    hadith.arabic,
    bookmarked,
    assignedFolder,
    hadithNote,
    isNarrating,
    isNarrationPlaying,
    onToggleNarration,
    onToggleBookmark,
    onOpenShareCard,
    onOpenRecitationCoach,
    onAskScholar,
    onOpenNoteSheet,
    onCopy,
    onOpenFolderPicker,
    onAddToHifz,
  ]);

  return (
    <AdaptiveActionToolbar
      actions={actions}
      availableWidth={availableWidth}
      maxToolbarRatio={0.4}
      maxToolbarWidthPx={248}
      minVisibleActions={2}
      isPopoverOpen={isPopoverOpen}
      onTogglePopover={onTogglePopover}
      onClosePopover={onClosePopover}
      popoverTitle="More Hadith Options"
      popoverSubtitle={`#${hadith.hadithNumber}`}
      ariaLabel={`Actions for Hadith ${hadith.hadithNumber}`}
      className="sm:max-w-[248px]"
    />
  );
};
