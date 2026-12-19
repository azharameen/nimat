import React, { useState } from 'react';
import { Check, DotsSixVertical } from '@phosphor-icons/react';
import { Reorder, useDragControls } from 'motion/react';
import { useApp } from '../context/AppContext';
import type { BookmarkFolder } from '../types/app';
import { BottomSheet, Button } from './ui';

const SortableFolderAssignRow: React.FC<{
  folder: BookmarkFolder;
  assigned: boolean;
  canReorder: boolean;
  onAssign: () => void;
}> = ({ folder, assigned, canReorder, onAssign }) => {
  const dragControls = useDragControls();

  return (
    <Reorder.Item
      value={folder}
      dragListener={false}
      dragControls={dragControls}
      as="div"
      className={`w-full min-h-[44px] rounded-[var(--ds-radius-control)] border flex items-center justify-between gap-1 text-xs font-medium transition-colors ${
        assigned
          ? 'bg-accent/10 border-accent/40 text-accent'
          : 'bg-surface border-hairline hover:border-accent/40 text-ink'
      }`}
    >
      <button
        type="button"
        onClick={onAssign}
        className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 text-left flex items-center justify-between gap-2"
      >
        <span className="truncate">{folder.name}</span>
        {assigned && <Check className="w-4 h-4 shrink-0" weight="bold" />}
      </button>

      {canReorder && (
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            dragControls.start(e);
          }}
          aria-label={`Drag to reorder folder ${folder.name}`}
          title="Drag to reorder"
          className="shrink-0 w-10 min-h-[44px] flex items-center justify-center text-ink-muted hover:text-ink touch-none select-none cursor-grab active:cursor-grabbing border-l border-hairline"
        >
          <DotsSixVertical className="w-4 h-4" weight="bold" />
        </button>
      )}
    </Reorder.Item>
  );
};

export const BookmarkFolderSheet: React.FC<{
  bookmarkId: string | null;
  onClose: () => void;
  subtitle?: string;
}> = ({ bookmarkId, onClose, subtitle = 'Organize your saved bookmarks into collections' }) => {
  const {
    state,
    assignBookmarkToFolder,
    createBookmarkFolder,
    reorderBookmarkFolders,
    showToast,
  } = useApp();
  const [newFolderDraft, setNewFolderDraft] = useState('');

  const folders = state.preferences.bookmarkFolders;
  const isUnassigned =
    bookmarkId !== null && !folders.some((f) => f.bookmarkIds.includes(bookmarkId));

  return (
    <BottomSheet
      open={Boolean(bookmarkId)}
      onClose={onClose}
      desktopVariant="dialog"
      title="Assign to Folder"
      subtitle={subtitle}
      footer={
        bookmarkId ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const created = createBookmarkFolder(newFolderDraft);
              if (created) {
                assignBookmarkToFolder(bookmarkId, created.id);
                setNewFolderDraft('');
                onClose();
              }
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={newFolderDraft}
              onChange={(e) => setNewFolderDraft(e.target.value)}
              placeholder="New folder (e.g. Duas, Patience, Hadith)…"
              maxLength={48}
              className="flex-1 min-h-[44px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-3 text-xs text-ink focus:outline-none focus:border-accent"
            />
            <Button type="submit" variant="primary" size="md" disabled={!newFolderDraft.trim()}>
              Create
            </Button>
          </form>
        ) : undefined
      }
    >
      {bookmarkId && (
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              assignBookmarkToFolder(bookmarkId, null);
              onClose();
              showToast('Saved in All Bookmarks');
            }}
            className={`w-full min-h-[44px] px-3.5 py-2 rounded-[var(--ds-radius-control)] border text-left flex items-center justify-between text-xs font-medium transition-colors ${
              isUnassigned
                ? 'bg-accent/10 border-accent/40 text-accent'
                : 'bg-surface border-hairline hover:border-accent/40 text-ink'
            }`}
          >
            <span>All Bookmarks (No folder)</span>
            {isUnassigned && <Check className="w-4 h-4" weight="bold" />}
          </button>

          {folders.length > 0 && (
            <Reorder.Group
              axis="y"
              values={folders}
              onReorder={(next) => reorderBookmarkFolders(next.map((f) => f.id))}
              as="div"
              className="space-y-1.5"
            >
              {folders.map((folder) => {
                const assigned = folder.bookmarkIds.includes(bookmarkId);
                return (
                  <SortableFolderAssignRow
                    key={folder.id}
                    folder={folder}
                    assigned={assigned}
                    canReorder={folders.length > 1}
                    onAssign={() => {
                      assignBookmarkToFolder(bookmarkId, folder.id);
                      onClose();
                      showToast(`Filed in "${folder.name}"`);
                    }}
                  />
                );
              })}
            </Reorder.Group>
          )}
        </div>
      )}
    </BottomSheet>
  );
};
