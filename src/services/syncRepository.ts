import {
  mergeBookmarksMap,
  mergeDhikrByDateWithCloud,
  mergeHifzCardsMap,
  mergePreferencesWithCloud,
  mergeProgressWithCloud,
  mergeReflectionNotesMap,
} from '../utils/syncMergeHelpers';
import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { GLOBAL_CITIES } from '../data/islamicKnowledge';
import { DEFAULT_THEME_ID } from '../data/themes';
import {
  DEFAULT_QADA_COUNTS,
  sanitizeBillingCycle,
  sanitizeBookmarkFolders,
  sanitizeDailySalahLogs,
  sanitizeFardDutiesAlerts,
  sanitizeFastingLog,
  sanitizeGraceDates,
  sanitizeHijriOffsetDays,
  sanitizeJumuahCheck,
  sanitizeLayout,
  sanitizeLocation,
  sanitizeMembershipStatus,
  sanitizeMembershipTier,
  sanitizePerPrayerAlerts,
  sanitizePersonalProfile,
  sanitizePinnedVerses,
  sanitizePrayerSoundMode,
  sanitizeQadaCounts,
  sanitizeRecitationLanguage,
  sanitizeRecitationMistakeLog,
  sanitizeRecitationPace,
  sanitizeRecitationVoice,
  sanitizeReminderCategories,
  sanitizeTheme,
  sanitizeTimestampMs,
  sanitizeTranslationIds,
  toSafeFirestoreId,
} from '../utils/syncStateSanitizers';
import {
  MAX_CUSTOM_ISLAMIC_EVENTS,
  MAX_DISABLED_EVENT_REMINDERS,
  mergeCustomIslamicEvents,
  sanitizeCustomIslamicEvents,
  sanitizeDisabledEventReminders,
} from '../utils/islamicEventSanitizers';
import {
  BOOKMARKS_PAGE_SIZE,
  createDefaultState,
  DHIKR_INITIAL_DAYS,
  DHIKR_MAX_LOCAL_DAYS,
  getTodayDateKey,
  HIFZ_PAGE_SIZE,
  loadLocalState,
  NOTES_PAGE_SIZE,
  pruneDhikrByDate,
  saveLocalState,
} from './localStateStorage';
import {
  buildLocalCurrentDeviceRecord,
  deleteLinkedDeviceCloud,
  detectCurrentPlatformTier,
  getOrCreateCurrentDeviceId,
  getStoredCurrentDeviceName,
  listLinkedDevicesCloud,
  setStoredCurrentDeviceName,
  upsertLinkedDeviceCloud,
} from './linkedDevicesSync';

export {
  BOOKMARKS_PAGE_SIZE,
  buildLocalCurrentDeviceRecord,
  createDefaultState,
  DEFAULT_QADA_COUNTS,
  deleteLinkedDeviceCloud,
  detectCurrentPlatformTier,
  DHIKR_INITIAL_DAYS,
  DHIKR_MAX_LOCAL_DAYS,
  getOrCreateCurrentDeviceId,
  getStoredCurrentDeviceName,
  getTodayDateKey,
  HIFZ_PAGE_SIZE,
  listLinkedDevicesCloud,
  loadLocalState,
  MAX_CUSTOM_ISLAMIC_EVENTS,
  MAX_DISABLED_EVENT_REMINDERS,
  mergeCustomIslamicEvents,
  NOTES_PAGE_SIZE,
  pruneDhikrByDate,
  sanitizeCustomIslamicEvents,
  sanitizeDisabledEventReminders,
  sanitizeFastingLog,
  sanitizeHijriOffsetDays,
  sanitizeJumuahCheck,
  sanitizeQadaCounts,
  saveLocalState,
  setStoredCurrentDeviceName,
  toSafeFirestoreId,
  upsertLinkedDeviceCloud,
};
import type {
  BookmarkItem,
  DailyDhikrStat,
  HifzCard,
  LocalAppState,
  ReadingProgress,
  ReflectionNote,
  UserPreferences,
} from '../types/app';


import {
  auth,
  db,
  handleFirestoreError,
  isFirestoreDegraded,
  isInternalAssertionFirestoreError,
  isOfflineOrUnavailableFirestoreError,
  markFirestoreDegraded,
  OperationType,
  wakeFirestoreNetwork,
} from './firebase';

// Sanitize payloads strictly to firebase-blueprint.json boundaries before writing
function clampStr(val: string | undefined | null, max: number): string {
  return (val ?? '').toString().trim().slice(0, max);
}

const MAX_BATCH_OPS = 400;

export interface CloudPaginationState {
  bookmarksHasMore: boolean;
  hifzHasMore: boolean;
  notesHasMore: boolean;
  dhikr30Loaded: boolean;
}

const knownProfileCreatedUids = new Set<string>();
const lastSyncedProfileSigByUid = new Map<string, string>();

const knownCloudBookmarkIdsByUid = new Map<string, Set<string>>();
const bookmarksExhaustedByUid = new Map<string, boolean>();
const bookmarksCursorByUid = new Map<string, QueryDocumentSnapshot<DocumentData> | null>();

const knownCloudHifzIdsByUid = new Map<string, Set<string>>();
const hifzExhaustedByUid = new Map<string, boolean>();
const hifzCursorByUid = new Map<string, QueryDocumentSnapshot<DocumentData> | null>();

const knownCloudNoteIdsByUid = new Map<string, Set<string>>();
const notesExhaustedByUid = new Map<string, boolean>();
const notesCursorByUid = new Map<string, QueryDocumentSnapshot<DocumentData> | null>();

const dhikr30LoadedUids = new Set<string>();

function getOrCreateIdSet(map: Map<string, Set<string>>, uid: string): Set<string> {
  let set = map.get(uid);
  if (!set) {
    set = new Set<string>();
    map.set(uid, set);
  }
  return set;
}

function isNotFoundFirestoreError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'not-found'
  );
}

export function resetSyncRepositoryCache(uid?: string): void {
  if (!uid) {
    knownProfileCreatedUids.clear();
    lastSyncedProfileSigByUid.clear();
    knownCloudBookmarkIdsByUid.clear();
    bookmarksExhaustedByUid.clear();
    bookmarksCursorByUid.clear();
    knownCloudHifzIdsByUid.clear();
    hifzExhaustedByUid.clear();
    hifzCursorByUid.clear();
    knownCloudNoteIdsByUid.clear();
    notesExhaustedByUid.clear();
    notesCursorByUid.clear();
    dhikr30LoadedUids.clear();
    return;
  }
  knownProfileCreatedUids.delete(uid);
  lastSyncedProfileSigByUid.delete(uid);
  knownCloudBookmarkIdsByUid.delete(uid);
  bookmarksExhaustedByUid.delete(uid);
  bookmarksCursorByUid.delete(uid);
  knownCloudHifzIdsByUid.delete(uid);
  hifzExhaustedByUid.delete(uid);
  hifzCursorByUid.delete(uid);
  knownCloudNoteIdsByUid.delete(uid);
  notesExhaustedByUid.delete(uid);
  notesCursorByUid.delete(uid);
  dhikr30LoadedUids.delete(uid);
}

export function getCloudPaginationState(uid: string | null | undefined): CloudPaginationState {
  if (!uid) {
    return {
      bookmarksHasMore: false,
      hifzHasMore: false,
      notesHasMore: false,
      dhikr30Loaded: false,
    };
  }
  return {
    bookmarksHasMore:
      bookmarksExhaustedByUid.get(uid) === false && Boolean(bookmarksCursorByUid.get(uid)),
    hifzHasMore: hifzExhaustedByUid.get(uid) === false && Boolean(hifzCursorByUid.get(uid)),
    notesHasMore: notesExhaustedByUid.get(uid) === false && Boolean(notesCursorByUid.get(uid)),
    dhikr30Loaded: dhikr30LoadedUids.has(uid),
  };
}

function buildCleanProfileData(
  preferences: UserPreferences,
  progress: ReadingProgress,
): {
  cleanPreferences: UserPreferences;
  cleanProgress: ReadingProgress;
  profileFields: Record<string, unknown>;
  signature: string;
} {
  const currentUser = auth.currentUser;
  const prefsWithoutLegacy = { ...(preferences as unknown as Record<string, unknown>) };
  delete prefsWithoutLegacy.dailyVerseGoal;

  const cleanPreferences: UserPreferences = {
    ...(prefsWithoutLegacy as unknown as UserPreferences),
    theme: sanitizeTheme(preferences.theme, DEFAULT_THEME_ID),
    layout: sanitizeLayout(preferences.layout, 'verseByVerse'),
    translationIds: sanitizeTranslationIds(preferences.translationIds),
    bookmarkFolders: sanitizeBookmarkFolders(preferences.bookmarkFolders),
    pinnedVerses: sanitizePinnedVerses(preferences.pinnedVerses),
    telemetryOptOut: Boolean(preferences.telemetryOptOut),
    notificationsEnabled: Boolean(preferences.notificationsEnabled),
    prayerReminderMinutes:
      preferences.prayerReminderMinutes === 0 || preferences.prayerReminderMinutes === 15
        ? preferences.prayerReminderMinutes
        : 10,
    hifzReminderEnabled: preferences.hifzReminderEnabled !== false,
    membershipTier: sanitizeMembershipTier(preferences.membershipTier, 'free'),
    membershipStatus: sanitizeMembershipStatus(
      preferences.membershipStatus,
      sanitizeMembershipTier(preferences.membershipTier, 'free'),
    ),
    membershipBillingCycle: sanitizeBillingCycle(preferences.membershipBillingCycle, 'annual'),
    membershipTrialStartedAt: sanitizeTimestampMs(preferences.membershipTrialStartedAt, 0),
    membershipTrialEndsAt: sanitizeTimestampMs(preferences.membershipTrialEndsAt, 0),
    recitationVoiceEnabled: preferences.recitationVoiceEnabled !== false,
    recitationCaptionsEnabled: preferences.recitationCaptionsEnabled !== false,
    recitationVoiceName: sanitizeRecitationVoice(preferences.recitationVoiceName, 'Kore'),
    recitationFeedbackLanguage: sanitizeRecitationLanguage(
      preferences.recitationFeedbackLanguage,
      'english',
    ),
    recitationPace: sanitizeRecitationPace(preferences.recitationPace, 'tadwir'),
    prayerSoundMode: sanitizePrayerSoundMode(
      preferences.prayerSoundMode,
      preferences.prayerChimeEnabled,
      'chime',
    ),
    prayerChimeEnabled: Boolean(preferences.prayerChimeEnabled),
    fardDndBypassEnabled: Boolean(preferences.fardDndBypassEnabled),
    fardSilentVibrateOnly: preferences.fardSilentVibrateOnly !== false,
    perPrayerAlerts: sanitizePerPrayerAlerts(preferences.perPrayerAlerts),
    fardDutiesAlerts: sanitizeFardDutiesAlerts(preferences.fardDutiesAlerts),
    reminderCategories: sanitizeReminderCategories(preferences.reminderCategories),
    masjidQuietEnabled: Boolean(preferences.masjidQuietEnabled),
    masjidAutoSilenceDevice: Boolean(preferences.masjidAutoSilenceDevice),
    hapticsEnabled: preferences.hapticsEnabled !== false,
    mercifulConsistencyEnabled: preferences.mercifulConsistencyEnabled !== false,
    hijriOffsetDays: sanitizeHijriOffsetDays(preferences.hijriOffsetDays),
    autoNightMode: Boolean(preferences.autoNightMode),
    elderComfort: Boolean(preferences.elderComfort),
    customIslamicEvents: sanitizeCustomIslamicEvents(preferences.customIslamicEvents),
    disabledEventReminders: sanitizeDisabledEventReminders(preferences.disabledEventReminders),
    location: sanitizeLocation(preferences.location, GLOBAL_CITIES[0]),
    locationConfirmed: Boolean(preferences.locationConfirmed),
    personalProfile: sanitizePersonalProfile(preferences.personalProfile),
  };

  const cleanJumuah = sanitizeJumuahCheck(progress.jumuahCheck);
  const cleanProgress: ReadingProgress = {
    ...progress,
    todayPagesRead: Math.max(0, Math.round(progress.todayPagesRead || 0)),
    todayMinutesRead: Math.max(0, Math.round(progress.todayMinutesRead || 0)),
    completedJuz: Array.from(new Set(progress.completedJuz)).slice(0, 30),
    masteredNameIds: Array.from(new Set(progress.masteredNameIds)).slice(0, 99),
    recentReadDates: progress.recentReadDates.slice(-14),
    aiRecitationCount: Math.max(0, Math.round(progress.aiRecitationCount || 0)),
    lastAiRecitationDate: clampStr(progress.lastAiRecitationDate, 16),
    aiScholarCount: Math.max(0, Math.round(progress.aiScholarCount || 0)),
    lastAiScholarDate: clampStr(progress.lastAiScholarDate, 16),
    aiRecitationVoiceCount: Math.max(0, Math.round(progress.aiRecitationVoiceCount || 0)),
    lastAiRecitationVoiceDate: clampStr(progress.lastAiRecitationVoiceDate, 16),
    dailySalahLogs: sanitizeDailySalahLogs(progress.dailySalahLogs),
    recitationMistakeLog: sanitizeRecitationMistakeLog(progress.recitationMistakeLog),
    graceDates: sanitizeGraceDates(progress.graceDates),
    totalHasanatEstimate: Math.max(0, Math.round(progress.totalHasanatEstimate || 0)),
    fastingLog: sanitizeFastingLog(progress.fastingLog),
    qadaCounts: sanitizeQadaCounts(progress.qadaCounts),
    ...(cleanJumuah ? { jumuahCheck: cleanJumuah } : {}),
  };
  if (!cleanJumuah) {
    delete cleanProgress.jumuahCheck;
  }

  const profileFields: Record<string, unknown> = {
    displayName: clampStr(currentUser?.displayName || 'Seeker', 120),
    photoURL: clampStr(currentUser?.photoURL || '', 500),
    preferences: cleanPreferences,
    progress: cleanProgress,
  };
  if (currentUser?.email) {
    profileFields.email = clampStr(currentUser.email, 200);
  }

  return {
    cleanPreferences,
    cleanProgress,
    profileFields,
    signature: JSON.stringify(profileFields),
  };
}

function buildBookmarkPayload(uid: string, safeId: string, bookmark: BookmarkItem): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: safeId,
    ownerId: uid,
    type: bookmark.type,
    referenceKey: clampStr(bookmark.referenceKey, 64),
    title: clampStr(bookmark.title, 180),
    arabicSnippet: clampStr(bookmark.arabicSnippet, 2000),
    englishSnippet: clampStr(bookmark.englishSnippet, 2000),
    createdAt: serverTimestamp(),
  };
  if (typeof bookmark.surahNumber === 'number') payload.surahNumber = bookmark.surahNumber;
  if (typeof bookmark.ayahNumber === 'number') payload.ayahNumber = bookmark.ayahNumber;
  if (bookmark.bookId) payload.bookId = clampStr(bookmark.bookId, 64);
  return payload;
}

function buildHifzUpdateFields(card: HifzCard): Record<string, unknown> {
  return {
    type: card.type,
    referenceKey: clampStr(card.referenceKey, 64),
    title: clampStr(card.title, 180),
    arabic: clampStr(card.arabic, 4000),
    translation: clampStr(card.translation, 4000),
    audioUrl: clampStr(card.audioUrl ?? '', 500),
    easeFactor: Number(card.easeFactor) || 2.5,
    intervalDays: Number(card.intervalDays) || 0,
    repetitions: Number(card.repetitions) || 0,
    nextReviewAt: Number(card.nextReviewAt) || Date.now(),
    masteryPercent: Math.max(0, Math.min(100, Math.round(card.masteryPercent || 0))),
    ...(typeof card.lastReviewedAt === 'number' && Number.isFinite(card.lastReviewedAt)
      ? { lastReviewedAt: Math.max(0, Math.round(card.lastReviewedAt)) }
      : {}),
  };
}

function buildNoteUpdateFields(note: ReflectionNote): Record<string, unknown> {
  return {
    referenceKey: clampStr(note.referenceKey, 64),
    title: clampStr(note.title, 180),
    content: clampStr(note.content, 4000),
  };
}

function buildDhikrDocPayload(uid: string, stat: DailyDhikrStat): Record<string, unknown> {
  const safeCounts: Record<string, number> = {};
  for (const [k, v] of Object.entries(stat.countsByPreset ?? {}).slice(0, 30)) {
    const num = Number(v);
    if (Number.isFinite(num) && num >= 0) {
      safeCounts[k.slice(0, 64)] = Math.min(1_000_000, Math.round(num));
    }
  }
  return {
    dateKey: stat.dateKey,
    ownerId: uid,
    totalCount: Math.min(1_000_000, Math.max(0, Math.round(stat.totalCount || 0))),
    countsByPreset: safeCounts,
    completedAdhkarIds: Array.from(new Set(stat.completedAdhkarIds)).slice(0, 100),
    ...(stat.countsByDeviceAndPreset
      ? { countsByDeviceAndPreset: stat.countsByDeviceAndPreset }
      : {}),
    ...(stat.resetEpochs ? { resetEpochs: stat.resetEpochs } : {}),
    updatedAt: serverTimestamp(),
  };
}

async function commitBatchedMutations(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>,
): Promise<void> {
  if (ops.length === 0) return;
  for (let i = 0; i < ops.length; i += MAX_BATCH_OPS) {
    const chunk = ops.slice(i, i + MAX_BATCH_OPS);
    const batch = writeBatch(db);
    for (const apply of chunk) {
      apply(batch);
    }
    await batch.commit();
  }
}

export async function syncProfileToCloud(
  uid: string,
  preferences: UserPreferences,
  progress: ReadingProgress,
): Promise<void> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const { profileFields, signature } = buildCleanProfileData(preferences, progress);

  if (knownProfileCreatedUids.has(uid) && lastSyncedProfileSigByUid.get(uid) === signature) {
    return;
  }

  if (isFirestoreDegraded()) {
    throw new Error('Cloud sync paused while reconnecting. Saved on this device.');
  }
  try {
    if (knownProfileCreatedUids.has(uid)) {
      try {
        await updateDoc(userRef, {
          ...profileFields,
          updatedAt: serverTimestamp(),
        });
        lastSyncedProfileSigByUid.set(uid, signature);
        return;
      } catch (err) {
        if (!isNotFoundFirestoreError(err)) throw err;
        knownProfileCreatedUids.delete(uid);
      }
    }

    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        ...profileFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        ...profileFields,
        updatedAt: serverTimestamp(),
      });
    }
    knownProfileCreatedUids.add(uid);
    lastSyncedProfileSigByUid.set(uid, signature);
  } catch (error) {
    if (isInternalAssertionFirestoreError(error)) {
      markFirestoreDegraded();
      throw new Error('Cloud sync paused while reconnecting. Saved on this device.');
    }
    if (isOfflineOrUnavailableFirestoreError(error)) {
      throw new Error('Cloud sync paused while offline. Saved on this device.');
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertBookmarkCloud(uid: string, bookmark: BookmarkItem): Promise<void> {
  const safeId = toSafeFirestoreId(bookmark.id);
  const path = `users/${uid}/bookmarks/${safeId}`;
  const ref = doc(db, 'users', uid, 'bookmarks', safeId);
  const knownIds = getOrCreateIdSet(knownCloudBookmarkIdsByUid, uid);
  if (knownIds.has(safeId)) return;

  try {
    if (bookmarksExhaustedByUid.get(uid) !== true) {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        knownIds.add(safeId);
        return;
      }
    }
    await setDoc(ref, buildBookmarkPayload(uid, safeId, bookmark));
    knownIds.add(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBookmarkCloud(uid: string, bookmarkId: string): Promise<void> {
  const safeId = toSafeFirestoreId(bookmarkId);
  const path = `users/${uid}/bookmarks/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bookmarks', safeId));
    knownCloudBookmarkIdsByUid.get(uid)?.delete(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertHifzCardCloud(uid: string, card: HifzCard): Promise<void> {
  const safeId = toSafeFirestoreId(card.id);
  const path = `users/${uid}/hifzCards/${safeId}`;
  const ref = doc(db, 'users', uid, 'hifzCards', safeId);
  const knownIds = getOrCreateIdSet(knownCloudHifzIdsByUid, uid);
  const updateFields = buildHifzUpdateFields(card);

  try {
    if (knownIds.has(safeId)) {
      try {
        await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
        return;
      } catch (err) {
        if (!isNotFoundFirestoreError(err)) throw err;
        knownIds.delete(safeId);
      }
    }

    if (hifzExhaustedByUid.get(uid) === true) {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        ...updateFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      knownIds.add(safeId);
      return;
    }

    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        ...updateFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
    }
    knownIds.add(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteHifzCardCloud(uid: string, cardId: string): Promise<void> {
  const safeId = toSafeFirestoreId(cardId);
  const path = `users/${uid}/hifzCards/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'hifzCards', safeId));
    knownCloudHifzIdsByUid.get(uid)?.delete(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertNoteCloud(uid: string, note: ReflectionNote): Promise<void> {
  const safeId = toSafeFirestoreId(note.id);
  const path = `users/${uid}/notes/${safeId}`;
  const ref = doc(db, 'users', uid, 'notes', safeId);
  const knownIds = getOrCreateIdSet(knownCloudNoteIdsByUid, uid);
  const updateFields = buildNoteUpdateFields(note);

  try {
    if (knownIds.has(safeId)) {
      try {
        await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
        return;
      } catch (err) {
        if (!isNotFoundFirestoreError(err)) throw err;
        knownIds.delete(safeId);
      }
    }

    if (notesExhaustedByUid.get(uid) === true) {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        ...updateFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      knownIds.add(safeId);
      return;
    }

    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        ...updateFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
    }
    knownIds.add(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteNoteCloud(uid: string, noteId: string): Promise<void> {
  const safeId = toSafeFirestoreId(noteId);
  const path = `users/${uid}/notes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', safeId));
    knownCloudNoteIdsByUid.get(uid)?.delete(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertDhikrStatCloud(uid: string, stat: DailyDhikrStat): Promise<void> {
  const dateKey = stat.dateKey;
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateKey)) return;
  const path = `users/${uid}/dhikrStats/${dateKey}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'dhikrStats', dateKey),
      buildDhikrDocPayload(uid, stat),
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function mapBookmarkDoc(docSnap: QueryDocumentSnapshot<DocumentData>): BookmarkItem {
  const d = docSnap.data();
  return {
    id: docSnap.id,
    type: d.type === 'hadith' ? 'hadith' : 'quran',
    referenceKey: String(d.referenceKey ?? ''),
    title: String(d.title ?? ''),
    arabicSnippet: String(d.arabicSnippet ?? ''),
    englishSnippet: String(d.englishSnippet ?? ''),
    surahNumber: typeof d.surahNumber === 'number' ? d.surahNumber : undefined,
    ayahNumber: typeof d.ayahNumber === 'number' ? d.ayahNumber : undefined,
    bookId: typeof d.bookId === 'string' ? d.bookId : undefined,
    createdAt: d.createdAt?.toMillis?.() ?? Date.now(),
  };
}

function mapHifzDoc(docSnap: QueryDocumentSnapshot<DocumentData>, localCard?: HifzCard): HifzCard {
  const d = docSnap.data();
  const refKey = String(d.referenceKey ?? '');
  const keyParts = refKey.match(/^(\d{1,3}):(\d{1,3})$/);
  return {
    id: docSnap.id,
    type: d.type === 'hadith' ? 'hadith' : 'quran',
    referenceKey: refKey,
    title: String(d.title ?? ''),
    arabic: String(d.arabic ?? ''),
    textTajweed: localCard?.textTajweed,
    translation: String(d.translation ?? ''),
    audioUrl: d.audioUrl ? String(d.audioUrl) : undefined,
    surahNumber: keyParts ? Number(keyParts[1]) : localCard?.surahNumber,
    ayahNumber: keyParts ? Number(keyParts[2]) : localCard?.ayahNumber,
    easeFactor: Number(d.easeFactor ?? 2.5),
    intervalDays: Number(d.intervalDays ?? 0),
    repetitions: Number(d.repetitions ?? 0),
    nextReviewAt: Number(d.nextReviewAt ?? Date.now()),
    masteryPercent: Number(d.masteryPercent ?? 10),
    ...(typeof d.lastReviewedAt === 'number' && Number.isFinite(d.lastReviewedAt)
      ? { lastReviewedAt: d.lastReviewedAt }
      : {}),
    createdAt: d.createdAt?.toMillis?.() ?? Date.now(),
  };
}

function mapNoteDoc(docSnap: QueryDocumentSnapshot<DocumentData>): ReflectionNote {
  const d = docSnap.data();
  return {
    id: docSnap.id,
    referenceKey: String(d.referenceKey ?? ''),
    title: String(d.title ?? ''),
    content: String(d.content ?? ''),
    createdAt: d.createdAt?.toMillis?.() ?? Date.now(),
    updatedAt: d.updatedAt?.toMillis?.() ?? Date.now(),
  };
}

function mapDhikrDoc(docSnap: QueryDocumentSnapshot<DocumentData>): DailyDhikrStat {
  const d = docSnap.data();
  const dk = String(d.dateKey ?? docSnap.id);
  return {
    dateKey: dk,
    totalCount: Math.min(1_000_000, Math.max(0, Math.round(Number(d.totalCount ?? 0)))),
    countsByPreset: { ...((d.countsByPreset as Record<string, number>) ?? {}) },
    completedAdhkarIds: Array.isArray(d.completedAdhkarIds)
      ? (d.completedAdhkarIds as string[])
      : [],
    ...(d.countsByDeviceAndPreset && typeof d.countsByDeviceAndPreset === 'object'
      ? {
          countsByDeviceAndPreset: d.countsByDeviceAndPreset as Record<
            string,
            Record<string, number>
          >,
        }
      : {}),
    ...(d.resetEpochs && typeof d.resetEpochs === 'object'
      ? { resetEpochs: d.resetEpochs as Record<string, number> }
      : {}),
  };
}

export async function loadMoreBookmarksCloud(
  uid: string,
): Promise<{ items: BookmarkItem[]; hasMore: boolean }> {
  const cursor = bookmarksCursorByUid.get(uid);
  if (!cursor || bookmarksExhaustedByUid.get(uid) === true) {
    return { items: [], hasMore: false };
  }
  const path = `users/${uid}/bookmarks`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'bookmarks'),
        orderBy('createdAt', 'desc'),
        orderBy(documentId(), 'desc'),
        startAfter(cursor),
        limit(BOOKMARKS_PAGE_SIZE),
      ),
    );
    const knownIds = getOrCreateIdSet(knownCloudBookmarkIdsByUid, uid);
    const items = snap.docs.map((docSnap) => {
      knownIds.add(docSnap.id);
      return mapBookmarkDoc(docSnap);
    });
    const hasMore = snap.docs.length >= BOOKMARKS_PAGE_SIZE;
    bookmarksExhaustedByUid.set(uid, !hasMore);
    bookmarksCursorByUid.set(uid, snap.docs[snap.docs.length - 1] ?? null);
    return { items, hasMore };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadMoreHifzCardsCloud(
  uid: string,
): Promise<{ items: HifzCard[]; hasMore: boolean }> {
  const cursor = hifzCursorByUid.get(uid);
  if (!cursor || hifzExhaustedByUid.get(uid) === true) {
    return { items: [], hasMore: false };
  }
  const path = `users/${uid}/hifzCards`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'hifzCards'),
        orderBy('nextReviewAt', 'asc'),
        orderBy(documentId(), 'asc'),
        startAfter(cursor),
        limit(HIFZ_PAGE_SIZE),
      ),
    );
    const knownIds = getOrCreateIdSet(knownCloudHifzIdsByUid, uid);
    const items = snap.docs.map((docSnap) => {
      knownIds.add(docSnap.id);
      return mapHifzDoc(docSnap);
    });
    const hasMore = snap.docs.length >= HIFZ_PAGE_SIZE;
    hifzExhaustedByUid.set(uid, !hasMore);
    hifzCursorByUid.set(uid, snap.docs[snap.docs.length - 1] ?? null);
    return { items, hasMore };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadMoreNotesCloud(
  uid: string,
): Promise<{ items: ReflectionNote[]; hasMore: boolean }> {
  const cursor = notesCursorByUid.get(uid);
  if (!cursor || notesExhaustedByUid.get(uid) === true) {
    return { items: [], hasMore: false };
  }
  const path = `users/${uid}/notes`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'notes'),
        orderBy('updatedAt', 'desc'),
        orderBy(documentId(), 'desc'),
        startAfter(cursor),
        limit(NOTES_PAGE_SIZE),
      ),
    );
    const knownIds = getOrCreateIdSet(knownCloudNoteIdsByUid, uid);
    const items = snap.docs.map((docSnap) => {
      knownIds.add(docSnap.id);
      return mapNoteDoc(docSnap);
    });
    const hasMore = snap.docs.length >= NOTES_PAGE_SIZE;
    notesExhaustedByUid.set(uid, !hasMore);
    notesCursorByUid.set(uid, snap.docs[snap.docs.length - 1] ?? null);
    return { items, hasMore };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadDhikrStatsWindowCloud(
  uid: string,
  days = 30,
): Promise<Record<string, DailyDhikrStat>> {
  if (dhikr30LoadedUids.has(uid)) return {};
  const path = `users/${uid}/dhikrStats`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'dhikrStats'),
        orderBy('dateKey', 'desc'),
        orderBy(documentId(), 'desc'),
        limit(Math.max(DHIKR_INITIAL_DAYS, Math.min(DHIKR_MAX_LOCAL_DAYS, days))),
      ),
    );
    const out: Record<string, DailyDhikrStat> = {};
    snap.forEach((docSnap) => {
      const mapped = mapDhikrDoc(docSnap);
      out[mapped.dateKey] = mapped;
    });
    dhikr30LoadedUids.add(uid);
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

async function fetchInitialCloudSnapshots(uid: string) {
  return Promise.all([
    getDoc(doc(db, 'users', uid)),
    getDocs(
      query(
        collection(db, 'users', uid, 'bookmarks'),
        orderBy('createdAt', 'desc'),
        orderBy(documentId(), 'desc'),
        limit(BOOKMARKS_PAGE_SIZE),
      ),
    ),
    getDocs(
      query(
        collection(db, 'users', uid, 'hifzCards'),
        orderBy('nextReviewAt', 'asc'),
        orderBy(documentId(), 'asc'),
        limit(HIFZ_PAGE_SIZE),
      ),
    ),
    getDocs(
      query(
        collection(db, 'users', uid, 'notes'),
        orderBy('updatedAt', 'desc'),
        orderBy(documentId(), 'desc'),
        limit(NOTES_PAGE_SIZE),
      ),
    ),
    getDocs(
      query(
        collection(db, 'users', uid, 'dhikrStats'),
        orderBy('dateKey', 'desc'),
        orderBy(documentId(), 'desc'),
        limit(DHIKR_INITIAL_DAYS),
      ),
    ),
  ]);
}

// Deterministic Guest-to-Cloud Merge when a user signs in
export async function loadAndMergeCloudState(
  uid: string,
  localState: LocalAppState,
): Promise<LocalAppState> {
  const userPath = `users/${uid}`;
  if (isFirestoreDegraded()) {
    throw new Error('Cloud sync paused while reconnecting. Using local library on this device.');
  }
  try {
    let snapshots: Awaited<ReturnType<typeof fetchInitialCloudSnapshots>>;
    try {
      snapshots = await fetchInitialCloudSnapshots(uid);
    } catch (firstErr) {
      if (isInternalAssertionFirestoreError(firstErr)) {
        markFirestoreDegraded();
        throw firstErr;
      }
      const browserOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (browserOnline && isOfflineOrUnavailableFirestoreError(firstErr)) {
        await wakeFirestoreNetwork();
        await new Promise((resolve) => setTimeout(resolve, 600));
        snapshots = await fetchInitialCloudSnapshots(uid);
      } else {
        throw firstErr;
      }
    }

    const [profileSnap, bookmarksSnap, hifzSnap, notesSnap, dhikrSnap] = snapshots;

    if (profileSnap.exists()) {
      knownProfileCreatedUids.add(uid);
    } else {
      knownProfileCreatedUids.delete(uid);
    }

    const bookmarksHasMore = bookmarksSnap.docs.length >= BOOKMARKS_PAGE_SIZE;
    bookmarksExhaustedByUid.set(uid, !bookmarksHasMore);
    bookmarksCursorByUid.set(uid, bookmarksSnap.docs[bookmarksSnap.docs.length - 1] ?? null);

    const hifzHasMore = hifzSnap.docs.length >= HIFZ_PAGE_SIZE;
    hifzExhaustedByUid.set(uid, !hifzHasMore);
    hifzCursorByUid.set(uid, hifzSnap.docs[hifzSnap.docs.length - 1] ?? null);

    const notesHasMore = notesSnap.docs.length >= NOTES_PAGE_SIZE;
    notesExhaustedByUid.set(uid, !notesHasMore);
    notesCursorByUid.set(uid, notesSnap.docs[notesSnap.docs.length - 1] ?? null);

    if (dhikrSnap.docs.length < DHIKR_INITIAL_DAYS) {
      dhikr30LoadedUids.add(uid);
    } else {
      dhikr30LoadedUids.delete(uid);
    }

    const cloudProfile = profileSnap.exists()
      ? (profileSnap.data() as {
          preferences?: Partial<UserPreferences>;
          progress?: Partial<ReadingProgress>;
        })
      : null;

    const mergedPreferences = mergePreferencesWithCloud(
      localState.preferences,
      cloudProfile?.preferences,
    );
    const mergedProgress = mergeProgressWithCloud(
      localState.progress,
      cloudProfile?.progress,
      getTodayDateKey(),
    );

    // Merge bookmarks by safe ID
    const { bookmarkMap, cloudIds: incomingBookmarkIds } = mergeBookmarksMap(
      localState.bookmarks,
      bookmarksSnap.docs.map((docSnap) => mapBookmarkDoc(docSnap)),
    );
    const cloudBookmarkIds = getOrCreateIdSet(knownCloudBookmarkIdsByUid, uid);
    cloudBookmarkIds.clear();
    for (const id of incomingBookmarkIds) cloudBookmarkIds.add(id);

    // Merge Hifz cards with deterministic (lastReviewedAt, repetitions) dominance
    const {
      hifzMap,
      cloudIds: incomingHifzIds,
      writeBackIds: hifzWriteBackIds,
    } = mergeHifzCardsMap(
      localState.hifzCards,
      hifzSnap.docs.map((docSnap) => ({
        id: docSnap.id,
        resolveCloudCard: (localCard) => mapHifzDoc(docSnap, localCard),
      })),
    );
    const cloudHifzIds = getOrCreateIdSet(knownCloudHifzIdsByUid, uid);
    cloudHifzIds.clear();
    for (const id of incomingHifzIds) cloudHifzIds.add(id);

    // Merge reflection notes with deterministic updatedAt LWW
    const {
      noteMap,
      cloudIds: incomingNoteIds,
      writeBackIds: noteWriteBackIds,
    } = mergeReflectionNotesMap(
      localState.notes,
      notesSnap.docs.map((docSnap) => mapNoteDoc(docSnap)),
    );
    const cloudNoteIds = getOrCreateIdSet(knownCloudNoteIdsByUid, uid);
    cloudNoteIds.clear();
    for (const id of incomingNoteIds) cloudNoteIds.add(id);

    // Merge Dhikr stats via per-device Pn/G-Counter with 8-bucket legacy folding
    const currentDeviceId = getOrCreateCurrentDeviceId();
    const { mergedDhikr, cloudDhikrByKey } = mergeDhikrByDateWithCloud(
      localState.dhikrByDate,
      dhikrSnap.docs.map((docSnap) => mapDhikrDoc(docSnap)),
      currentDeviceId,
    );

    const prunedDhikr = pruneDhikrByDate(mergedDhikr, DHIKR_MAX_LOCAL_DAYS);

    // Build chunked writeBatch operations for profile + missing local guest items
    const batchOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    const userRef = doc(db, 'users', uid);
    const { profileFields, signature } = buildCleanProfileData(mergedPreferences, mergedProgress);

    let profileNeedsWrite = !profileSnap.exists();
    if (profileSnap.exists()) {
      const rawExisting = profileSnap.data() as Record<string, unknown>;
      const existingSig = JSON.stringify({
        displayName: String(rawExisting.displayName ?? ''),
        photoURL: String(rawExisting.photoURL ?? ''),
        preferences: rawExisting.preferences ?? {},
        progress: rawExisting.progress ?? {},
        ...(rawExisting.email ? { email: String(rawExisting.email) } : {}),
      });
      profileNeedsWrite = existingSig !== signature;
    }

    if (profileNeedsWrite) {
      if (!profileSnap.exists()) {
        batchOps.push((batch) => {
          batch.set(userRef, {
            uid,
            ...profileFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      } else {
        batchOps.push((batch) => {
          batch.update(userRef, {
            ...profileFields,
            updatedAt: serverTimestamp(),
          });
        });
      }
    }

    for (const b of bookmarkMap.values()) {
      if (cloudBookmarkIds.has(b.id)) continue;
      const ref = doc(db, 'users', uid, 'bookmarks', b.id);
      if (bookmarksHasMore) {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          cloudBookmarkIds.add(b.id);
          bookmarkMap.set(b.id, mapBookmarkDoc(snap as QueryDocumentSnapshot<DocumentData>));
          continue;
        }
      }
      cloudBookmarkIds.add(b.id);
      batchOps.push((batch) => {
        batch.set(ref, buildBookmarkPayload(uid, b.id, b));
      });
    }

    for (const c of hifzMap.values()) {
      const isExistingCloud = cloudHifzIds.has(c.id);
      if (isExistingCloud && !hifzWriteBackIds.has(c.id)) continue;
      const ref = doc(db, 'users', uid, 'hifzCards', c.id);
      let existsOnCloud = isExistingCloud;
      if (!isExistingCloud && hifzHasMore) {
        const snap = await getDoc(ref);
        existsOnCloud = snap.exists();
      }
      cloudHifzIds.add(c.id);
      const updateFields = buildHifzUpdateFields(c);
      if (existsOnCloud) {
        batchOps.push((batch) => {
          batch.update(ref, { ...updateFields, updatedAt: serverTimestamp() });
        });
      } else {
        batchOps.push((batch) => {
          batch.set(ref, {
            id: c.id,
            ownerId: uid,
            ...updateFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      }
    }

    for (const n of noteMap.values()) {
      const isExistingCloud = cloudNoteIds.has(n.id);
      if (isExistingCloud && !noteWriteBackIds.has(n.id)) continue;
      const ref = doc(db, 'users', uid, 'notes', n.id);
      let existsOnCloud = isExistingCloud;
      if (!isExistingCloud && notesHasMore) {
        const snap = await getDoc(ref);
        existsOnCloud = snap.exists();
      }
      cloudNoteIds.add(n.id);
      const updateFields = buildNoteUpdateFields(n);
      if (existsOnCloud) {
        batchOps.push((batch) => {
          batch.update(ref, { ...updateFields, updatedAt: serverTimestamp() });
        });
      } else {
        batchOps.push((batch) => {
          batch.set(ref, {
            id: n.id,
            ownerId: uid,
            ...updateFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      }
    }

    // Multi-day offline write-back for all dirty dhikrByDate keys in the sync window
    for (const [dk, dayStat] of Object.entries(prunedDhikr)) {
      const cloudDay = cloudDhikrByKey.get(dk);
      const needsDhikrSync =
        !cloudDay ||
        JSON.stringify({
          totalCount: cloudDay.totalCount,
          countsByPreset: cloudDay.countsByPreset,
          completedAdhkarIds: cloudDay.completedAdhkarIds,
          countsByDeviceAndPreset: cloudDay.countsByDeviceAndPreset ?? null,
        }) !==
          JSON.stringify({
            totalCount: dayStat.totalCount,
            countsByPreset: dayStat.countsByPreset,
            completedAdhkarIds: dayStat.completedAdhkarIds,
            countsByDeviceAndPreset: dayStat.countsByDeviceAndPreset ?? null,
          });
      if (needsDhikrSync) {
        const dhikrRef = doc(db, 'users', uid, 'dhikrStats', dk);
        batchOps.push((batch) => {
          batch.set(dhikrRef, buildDhikrDocPayload(uid, dayStat), { merge: true });
        });
      }
    }

    await commitBatchedMutations(batchOps);
    knownProfileCreatedUids.add(uid);
    lastSyncedProfileSigByUid.set(uid, signature);

    const merged: LocalAppState = {
      preferences: mergedPreferences,
      progress: mergedProgress,
      bookmarks: Array.from(bookmarkMap.values()).sort((a, b) => b.createdAt - a.createdAt),
      hifzCards: Array.from(hifzMap.values()).sort((a, b) => a.nextReviewAt - b.nextReviewAt),
      notes: Array.from(noteMap.values()).sort((a, b) => b.updatedAt - a.updatedAt),
      dhikrByDate: prunedDhikr,
      updatedAt: Date.now(),
    };

    saveLocalState(merged);
    return merged;
  } catch (error) {
    if (isInternalAssertionFirestoreError(error)) {
      markFirestoreDegraded();
      throw new Error('Cloud sync paused while reconnecting. Using local library on this device.');
    }
    if (isOfflineOrUnavailableFirestoreError(error)) {
      throw new Error('Cloud sync paused while unreachable. Using local library on this device.');
    }
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

