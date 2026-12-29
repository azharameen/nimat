import React, { useCallback } from 'react';
import { auth } from '../services/firebase';
import { logAppEvent } from '../services/firebaseTelemetry';
import { triggerNativeHaptic } from '../services/nativePlatform';
import { createInitialHifzCard, reviewHifzCard, type ReviewQuality } from '../services/sm2';
import {
  deleteBookmarkCloud,
  deleteHifzCardCloud,
  deleteNoteCloud,
  toSafeFirestoreId,
  upsertBookmarkCloud,
  upsertHifzCardCloud,
  upsertNoteCloud,
} from '../services/syncRepository';
import type {
  BookmarkFolder,
  BookmarkItem,
  LocalAppState,
  PinnedVerse,
  ReflectionNote,
  UserPreferences,
} from '../types/app';
import type { ShowToastOptions } from './ToastContext';

interface UseAppStudyLibrarySliceOptions {
  state: LocalAppState;
  stateRef: React.MutableRefObject<LocalAppState>;
  setState: React.Dispatch<React.SetStateAction<LocalAppState>>;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  runCloudMutation: (fn: () => Promise<void>) => void;
  showToast: (toast: string | ShowToastOptions) => void;
}

export function useAppStudyLibrarySlice({
  state,
  stateRef,
  setState,
  updatePreferences,
  runCloudMutation,
  showToast,
}: UseAppStudyLibrarySliceOptions) {
  const isBookmarked = useCallback(
    (referenceKey: string) =>
      state.bookmarks.some((b) => b.referenceKey === referenceKey),
    [state.bookmarks],
  );

  const toggleBookmark = useCallback(
    (item: Omit<BookmarkItem, 'createdAt'>) => {
      const safeId = toSafeFirestoreId(item.id);
      const prev = stateRef.current;
      const exists = prev.bookmarks.find(
        (b) => b.id === safeId || b.referenceKey === item.referenceKey,
      );

      if (exists) {
        void triggerNativeHaptic('light');
        const removedSnapshot = exists;
        const nextState: LocalAppState = {
          ...prev,
          bookmarks: prev.bookmarks.filter((b) => b.id !== exists.id),
          updatedAt: Date.now(),
        };
        stateRef.current = nextState;
        setState(nextState);
        showToast({
          title: 'Removed bookmark',
          description: removedSnapshot.title,
          variant: 'warning',
          action: {
            label: 'Undo',
            onClick: () => {
              const cur = stateRef.current;
              if (cur.bookmarks.some((b) => b.id === removedSnapshot.id)) return;
              const restored: LocalAppState = {
                ...cur,
                bookmarks: [removedSnapshot, ...cur.bookmarks],
                updatedAt: Date.now(),
              };
              stateRef.current = restored;
              setState(restored);
              const uidRestore = auth.currentUser?.uid;
              if (uidRestore) {
                runCloudMutation(() => upsertBookmarkCloud(uidRestore, removedSnapshot));
              }
            },
          },
        });
        const uid = auth.currentUser?.uid;
        if (uid) {
          runCloudMutation(() => deleteBookmarkCloud(uid, exists.id));
        }
      } else {
        void triggerNativeHaptic('light');
        const created: BookmarkItem = { ...item, id: safeId, createdAt: Date.now() };
        const nextState: LocalAppState = {
          ...prev,
          bookmarks: [created, ...prev.bookmarks],
          updatedAt: Date.now(),
        };
        stateRef.current = nextState;
        setState(nextState);
        showToast({
          title: 'Saved to bookmarks',
          description: item.title,
          variant: 'success',
        });
        const uid = auth.currentUser?.uid;
        if (uid) {
          runCloudMutation(() => upsertBookmarkCloud(uid, created));
        }
      }
    },
    [runCloudMutation, setState, showToast, stateRef],
  );

  const isVersePinned = useCallback(
    (verseKey: string) => state.preferences.pinnedVerses.some((p) => p.verseKey === verseKey),
    [state.preferences.pinnedVerses],
  );

  const togglePinVerse = useCallback(
    (verse: Omit<PinnedVerse, 'pinnedAt'>) => {
      const current = stateRef.current.preferences.pinnedVerses;
      const exists = current.some((p) => p.verseKey === verse.verseKey);
      if (exists) {
        void triggerNativeHaptic('light');
        updatePreferences({
          pinnedVerses: current.filter((p) => p.verseKey !== verse.verseKey),
        });
        showToast(`Unpinned ${verse.surahName} (${verse.verseKey})`);
      } else {
        if (current.length >= 12) {
          showToast({
            title: 'Pin tray full (12 verses max)',
            description: 'Remove an older pinned verse before pinning another.',
            variant: 'warning',
          });
          return;
        }
        void triggerNativeHaptic('light');
        const pinned: PinnedVerse = { ...verse, pinnedAt: Date.now() };
        updatePreferences({ pinnedVerses: [pinned, ...current] });
        showToast({
          title: `Pinned ${verse.surahName} (${verse.verseKey})`,
          description: 'Open Pinned tray to compare verses side by side.',
          variant: 'success',
        });
      }
    },
    [showToast, stateRef, updatePreferences],
  );

  const clearPinnedVerses = useCallback(() => {
    updatePreferences({ pinnedVerses: [] });
    showToast('Cleared pinned verses');
  }, [showToast, updatePreferences]);

  const createBookmarkFolder = useCallback(
    (rawName: string): BookmarkFolder | null => {
      const name = rawName.trim().slice(0, 48);
      if (!name) return null;
      const current = stateRef.current.preferences.bookmarkFolders;
      if (current.length >= 16) {
        showToast({
          title: 'Folder limit reached (16 folders)',
          variant: 'warning',
        });
        return null;
      }
      const existing = current.find((f) => f.name.toLowerCase() === name.toLowerCase());
      if (existing) return existing;
      const folder: BookmarkFolder = {
        id: toSafeFirestoreId(`fld_${Date.now()}_${name.toLowerCase()}`).slice(0, 48),
        name,
        bookmarkIds: [],
      };
      updatePreferences({ bookmarkFolders: [...current, folder] });
      showToast({ title: `Created folder "${name}"`, variant: 'success' });
      return folder;
    },
    [showToast, stateRef, updatePreferences],
  );

  const renameBookmarkFolder = useCallback(
    (folderId: string, rawName: string) => {
      const name = rawName.trim().slice(0, 48);
      if (!name) return;
      const current = stateRef.current.preferences.bookmarkFolders;
      updatePreferences({
        bookmarkFolders: current.map((f) => (f.id === folderId ? { ...f, name } : f)),
      });
    },
    [stateRef, updatePreferences],
  );

  const deleteBookmarkFolder = useCallback(
    (folderId: string) => {
      const current = stateRef.current.preferences.bookmarkFolders;
      const target = current.find((f) => f.id === folderId);
      updatePreferences({
        bookmarkFolders: current.filter((f) => f.id !== folderId),
      });
      if (target) {
        showToast(`Removed folder "${target.name}" (bookmarks kept in All)`);
      }
    },
    [showToast, stateRef, updatePreferences],
  );

  const assignBookmarkToFolder = useCallback(
    (bookmarkId: string, folderId: string | null) => {
      const current = stateRef.current.preferences.bookmarkFolders;
      const next = current.map((f) => {
        const cleaned = f.bookmarkIds.filter((id) => id !== bookmarkId);
        if (folderId && f.id === folderId) {
          return { ...f, bookmarkIds: [bookmarkId, ...cleaned].slice(0, 200) };
        }
        return { ...f, bookmarkIds: cleaned };
      });
      updatePreferences({ bookmarkFolders: next });
    },
    [stateRef, updatePreferences],
  );

  const reorderBookmarkFolders = useCallback(
    (orderedFolderIds: string[]) => {
      const current = stateRef.current.preferences.bookmarkFolders;
      if (current.length <= 1) return;
      const byId = new Map(current.map((f) => [f.id, f]));
      const next: BookmarkFolder[] = [];
      for (const id of orderedFolderIds) {
        const folder = byId.get(id);
        if (folder) {
          next.push(folder);
          byId.delete(id);
        }
      }
      for (const leftover of byId.values()) {
        next.push(leftover);
      }
      updatePreferences({ bookmarkFolders: next });
    },
    [stateRef, updatePreferences],
  );

  const addToHifz = useCallback(
    (item: {
      id: string;
      type: 'quran' | 'hadith';
      referenceKey: string;
      title: string;
      arabic: string;
      textTajweed?: string;
      translation: string;
      audioUrl?: string;
      surahNumber?: number;
      ayahNumber?: number;
    }) => {
      const safeId = toSafeFirestoreId(item.id);
      const prev = stateRef.current;
      const already = prev.hifzCards.some(
        (c) => c.id === safeId || c.referenceKey === item.referenceKey,
      );
      if (already) {
        showToast(`${item.title} is already in Hifz Studio`);
        return;
      }
      const card = createInitialHifzCard({ ...item, id: safeId });
      const nextState: LocalAppState = {
        ...prev,
        hifzCards: [card, ...prev.hifzCards],
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      showToast(`Added ${item.title} to Hifz Studio`);
      const uid = auth.currentUser?.uid;
      if (uid) {
        runCloudMutation(() => upsertHifzCardCloud(uid, card));
      }
    },
    [runCloudMutation, setState, showToast, stateRef],
  );

  const rateHifzCard = useCallback(
    (cardId: string, quality: ReviewQuality) => {
      const prev = stateRef.current;
      const target = prev.hifzCards.find((c) => c.id === cardId);
      if (!target) return;

      const updatedCard = reviewHifzCard(target, quality);
      const nextCards = prev.hifzCards.map((c) => (c.id === cardId ? updatedCard : c));
      const nextState: LocalAppState = {
        ...prev,
        hifzCards: nextCards,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      logAppEvent('hifz_card_reviewed', { quality });

      const uid = auth.currentUser?.uid;
      if (uid) {
        runCloudMutation(() => upsertHifzCardCloud(uid, updatedCard));
      }
    },
    [runCloudMutation, setState, stateRef],
  );

  const removeHifzCard = useCallback(
    (cardId: string) => {
      const prev = stateRef.current;
      const removed = prev.hifzCards.find((c) => c.id === cardId);
      const nextState: LocalAppState = {
        ...prev,
        hifzCards: prev.hifzCards.filter((c) => c.id !== cardId),
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      showToast({
        title: 'Removed from Hifz Studio',
        description: removed?.title,
        variant: 'warning',
        action: removed
          ? {
              label: 'Undo',
              onClick: () => {
                const cur = stateRef.current;
                if (cur.hifzCards.some((c) => c.id === removed.id)) return;
                const restored: LocalAppState = {
                  ...cur,
                  hifzCards: [removed, ...cur.hifzCards],
                  updatedAt: Date.now(),
                };
                stateRef.current = restored;
                setState(restored);
                const uidRestore = auth.currentUser?.uid;
                if (uidRestore) {
                  runCloudMutation(() => upsertHifzCardCloud(uidRestore, removed));
                }
              },
            }
          : undefined,
      });
      const uid = auth.currentUser?.uid;
      if (uid) {
        runCloudMutation(() => deleteHifzCardCloud(uid, cardId));
      }
    },
    [runCloudMutation, setState, showToast, stateRef],
  );

  const saveReflectionNote = useCallback(
    (referenceKey: string, title: string, content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const safeId = toSafeFirestoreId(`note_${referenceKey}`);
      const now = Date.now();
      const prev = stateRef.current;
      const existing = prev.notes.find((n) => n.id === safeId);
      const mergedNote: ReflectionNote = {
        id: safeId,
        referenceKey,
        title,
        content: trimmed.slice(0, 4000),
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };
      const nextState: LocalAppState = {
        ...prev,
        notes: [mergedNote, ...prev.notes.filter((n) => n.id !== safeId)],
        updatedAt: now,
      };
      stateRef.current = nextState;
      setState(nextState);
      showToast({
        title: 'Reflection note saved',
        description: title,
        variant: 'success',
      });
      const uid = auth.currentUser?.uid;
      if (uid) {
        runCloudMutation(() => upsertNoteCloud(uid, mergedNote));
      }
    },
    [runCloudMutation, setState, showToast, stateRef],
  );

  const removeReflectionNote = useCallback(
    (noteId: string) => {
      const prev = stateRef.current;
      const removed = prev.notes.find((n) => n.id === noteId);
      const nextState: LocalAppState = {
        ...prev,
        notes: prev.notes.filter((n) => n.id !== noteId),
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      showToast({
        title: 'Reflection note deleted',
        description: removed?.title,
        variant: 'warning',
        action: removed
          ? {
              label: 'Undo',
              onClick: () => {
                const cur = stateRef.current;
                if (cur.notes.some((n) => n.id === removed.id)) return;
                const restored: LocalAppState = {
                  ...cur,
                  notes: [removed, ...cur.notes],
                  updatedAt: Date.now(),
                };
                stateRef.current = restored;
                setState(restored);
                const uidRestore = auth.currentUser?.uid;
                if (uidRestore) {
                  runCloudMutation(() => upsertNoteCloud(uidRestore, removed));
                }
              },
            }
          : undefined,
      });
      const uid = auth.currentUser?.uid;
      if (uid) {
        runCloudMutation(() => deleteNoteCloud(uid, noteId));
      }
    },
    [runCloudMutation, setState, showToast, stateRef],
  );

  return {
    isBookmarked,
    toggleBookmark,
    isVersePinned,
    togglePinVerse,
    clearPinnedVerses,
    createBookmarkFolder,
    renameBookmarkFolder,
    deleteBookmarkFolder,
    assignBookmarkToFolder,
    reorderBookmarkFolders,
    addToHifz,
    rateHifzCard,
    removeHifzCard,
    saveReflectionNote,
    removeReflectionNote,
  };
}
