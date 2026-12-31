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
  deleteField,
  doc,
  documentId,
  FieldPath,
  getDoc,
  getDocFromServer,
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
  type DocumentReference,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  buildUserProfileWriteDiagnostics,
  DEFAULT_QADA_COUNTS,
  evaluateTokenEmailClaimMatch,
  findStaleUserDocKeys,
  isFirestoreTimestampLike,
  preserveExistingTrialWindow,
  sanitizeFastingLog,
  sanitizeHijriOffsetDays,
  sanitizeJumuahCheck,
  sanitizeQadaCounts,
  sanitizeReadingProgressForSync,
  sanitizeUserPreferencesForSync,
  toSafeFirestoreId,
  type TokenEmailClaimEvaluation,
  type UserProfileWriteStage,
} from '../utils/syncStateSanitizers';
import { foldDeviceBucketsToLimit } from '../utils/syncConflictMerge';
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
  type FirestoreDiagnostics,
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

function getFirestoreErrorCode(error: unknown): string {
  if (typeof error !== 'object' || error === null || !('code' in error)) return '';
  return String((error as { code?: unknown }).code ?? '');
}

function isPermissionDeniedFirestoreError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const code = getFirestoreErrorCode(error);
  const msg = 'message' in error ? String((error as { message?: unknown }).message ?? '') : '';
  return code === 'permission-denied' || msg.includes('Missing or insufficient permissions');
}

async function inspectAuthTokenClaims(forceRefresh: boolean): Promise<TokenEmailClaimEvaluation> {
  const currentUser = auth.currentUser;
  if (!currentUser || typeof currentUser.getIdTokenResult !== 'function') {
    return evaluateTokenEmailClaimMatch(currentUser?.email, null);
  }
  try {
    const result = await currentUser.getIdTokenResult(forceRefresh);
    return evaluateTokenEmailClaimMatch(
      currentUser.email,
      result?.claims as Readonly<Record<string, unknown>> | undefined,
    );
  } catch {
    return evaluateTokenEmailClaimMatch(currentUser.email, null);
  }
}


function buildStaleKeyDeletionsFromSet(
  rawDoc: Record<string, unknown> | undefined | null,
  allowedKeys: ReadonlySet<string>,
): Record<string, ReturnType<typeof deleteField>> {
  const deletions: Record<string, ReturnType<typeof deleteField>> = {};
  if (!rawDoc || typeof rawDoc !== 'object') return deletions;
  for (const key of Object.keys(rawDoc)) {
    if (!allowedKeys.has(key)) {
      deletions[key] = deleteField();
    }
  }
  return deletions;
}

const HIFZ_DOC_ALLOWED_KEYS: ReadonlySet<string> = new Set([
  'id',
  'ownerId',
  'type',
  'referenceKey',
  'title',
  'arabic',
  'translation',
  'audioUrl',
  'easeFactor',
  'intervalDays',
  'repetitions',
  'nextReviewAt',
  'masteryPercent',
  'lastReviewedAt',
  'createdAt',
  'updatedAt',
]);

const NOTE_DOC_ALLOWED_KEYS: ReadonlySet<string> = new Set([
  'id',
  'ownerId',
  'referenceKey',
  'title',
  'content',
  'createdAt',
  'updatedAt',
]);

function buildHifzSelfHealUpdatePayload(
  uid: string,
  cardId: string,
  updateFields: Record<string, unknown>,
  rawExisting?: Record<string, unknown> | null,
): Record<string, unknown> {
  const stale = buildStaleKeyDeletionsFromSet(rawExisting, HIFZ_DOC_ALLOWED_KEYS);
  return {
    ...stale,
    ...(rawExisting && rawExisting.id !== cardId ? { id: cardId } : {}),
    ...(rawExisting && rawExisting.ownerId !== uid ? { ownerId: uid } : {}),
    ...(rawExisting && !isFirestoreTimestampLike(rawExisting.createdAt)
      ? { createdAt: serverTimestamp() }
      : {}),
    ...updateFields,
    updatedAt: serverTimestamp(),
  };
}

function buildNoteSelfHealUpdatePayload(
  uid: string,
  noteId: string,
  updateFields: Record<string, unknown>,
  rawExisting?: Record<string, unknown> | null,
): Record<string, unknown> {
  const stale = buildStaleKeyDeletionsFromSet(rawExisting, NOTE_DOC_ALLOWED_KEYS);
  return {
    ...stale,
    ...(rawExisting && rawExisting.id !== noteId ? { id: noteId } : {}),
    ...(rawExisting && rawExisting.ownerId !== uid ? { ownerId: uid } : {}),
    ...(rawExisting && !isFirestoreTimestampLike(rawExisting.createdAt)
      ? { createdAt: serverTimestamp() }
      : {}),
    ...updateFields,
    updatedAt: serverTimestamp(),
  };
}

const SPECIAL_FIRESTORE_KEY_CHARS = /[.\[\]*`~/]/;

function buildSafeUserUpdateArgs(
  staleKeys: string[],
  updateFields: Record<string, unknown>,
): [string | FieldPath, unknown, ...unknown[]] | null {
  if (!staleKeys.some((key) => SPECIAL_FIRESTORE_KEY_CHARS.test(key))) {
    return null;
  }
  const pairs: unknown[] = [];
  for (const staleKey of staleKeys) {
    pairs.push(new FieldPath(staleKey), deleteField());
  }
  for (const [key, value] of Object.entries(updateFields)) {
    pairs.push(new FieldPath(key), value);
  }
  if (pairs.length < 2) return null;
  const [firstField, firstValue, ...rest] = pairs;
  return [firstField as FieldPath, firstValue, ...rest];
}

function buildUserSelfHealUpdatePayload(
  uid: string,
  rawExisting: Record<string, unknown> | undefined | null,
  profileFields: Record<string, unknown>,
): {
  staleKeys: string[];
  objectPayload: Record<string, unknown>;
  variadicArgs: [string | FieldPath, unknown, ...unknown[]] | null;
} {
  const staleKeys = findStaleUserDocKeys(rawExisting);
  const nonStaleFields: Record<string, unknown> = {
    ...(rawExisting?.uid === uid ? {} : { uid }),
    ...(isFirestoreTimestampLike(rawExisting?.createdAt) ? {} : { createdAt: serverTimestamp() }),
    ...profileFields,
    updatedAt: serverTimestamp(),
  };
  const variadicArgs = buildSafeUserUpdateArgs(staleKeys, nonStaleFields);
  const staleDeletions: Record<string, ReturnType<typeof deleteField>> = {};
  if (!variadicArgs) {
    for (const key of staleKeys) {
      staleDeletions[key] = deleteField();
    }
  }
  return {
    staleKeys,
    objectPayload: {
      ...staleDeletions,
      ...nonStaleFields,
    },
    variadicArgs,
  };
}

function applyUserDocUpdate(
  userRef: DocumentReference<DocumentData, DocumentData>,
  plan: ReturnType<typeof buildUserSelfHealUpdatePayload>,
): Promise<void> {
  if (plan.variadicArgs) {
    return updateDoc(userRef, ...plan.variadicArgs);
  }
  return updateDoc(userRef, plan.objectPayload);
}

function applyUserBatchUpdate(
  batch: ReturnType<typeof writeBatch>,
  userRef: DocumentReference<DocumentData, DocumentData>,
  plan: ReturnType<typeof buildUserSelfHealUpdatePayload>,
): void {
  if (plan.variadicArgs) {
    batch.update(userRef, ...plan.variadicArgs);
    return;
  }
  batch.update(userRef, plan.objectPayload);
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
  options?: { omitEmail?: boolean },
): {
  cleanPreferences: UserPreferences;
  cleanProgress: ReadingProgress;
  profileFields: Record<string, unknown>;
  signature: string;
} {
  const currentUser = auth.currentUser;
  const cleanPreferences = sanitizeUserPreferencesForSync(preferences);
  const cleanProgress = sanitizeReadingProgressForSync(progress);

  const profileFields: Record<string, unknown> = {
    displayName: clampStr(currentUser?.displayName || 'Seeker', 120),
    photoURL: clampStr(currentUser?.photoURL || '', 500),
    preferences: cleanPreferences,
    progress: cleanProgress,
  };
  if (currentUser?.email && !options?.omitEmail) {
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
    type: bookmark.type === 'hadith' ? 'hadith' : 'quran',
    referenceKey: clampStr(bookmark.referenceKey, 64) || safeId,
    title: clampStr(bookmark.title, 180) || 'Saved Bookmark',
    arabicSnippet: clampStr(bookmark.arabicSnippet, 2000),
    englishSnippet: clampStr(bookmark.englishSnippet, 2000),
    createdAt: serverTimestamp(),
  };
  if (typeof bookmark.surahNumber === 'number' && Number.isFinite(bookmark.surahNumber)) {
    payload.surahNumber = bookmark.surahNumber;
  }
  if (typeof bookmark.ayahNumber === 'number' && Number.isFinite(bookmark.ayahNumber)) {
    payload.ayahNumber = bookmark.ayahNumber;
  }
  if (bookmark.bookId) payload.bookId = clampStr(bookmark.bookId, 64);
  return payload;
}

function buildHifzUpdateFields(card: HifzCard): Record<string, unknown> {
  const rawEase = Number(card.easeFactor);
  const easeFactor = Number.isFinite(rawEase) ? Math.max(1.0, Math.min(10.0, rawEase)) : 2.5;
  const rawInterval = Number(card.intervalDays);
  const intervalDays = Number.isFinite(rawInterval)
    ? Math.max(0, Math.min(36500, Math.round(rawInterval)))
    : 0;
  const rawReps = Number(card.repetitions);
  const repetitions = Number.isFinite(rawReps)
    ? Math.max(0, Math.min(10000, Math.round(rawReps)))
    : 0;
  const rawNext = Number(card.nextReviewAt);
  const nextReviewAt = Number.isFinite(rawNext) ? Math.max(0, Math.round(rawNext)) : Date.now();
  return {
    type: card.type === 'hadith' ? 'hadith' : 'quran',
    referenceKey: clampStr(card.referenceKey, 64) || '1:1',
    title: clampStr(card.title, 180) || 'Hifz Card',
    arabic: clampStr(card.arabic, 4000) || '﷽',
    translation: clampStr(card.translation, 4000),
    audioUrl: clampStr(card.audioUrl ?? '', 500),
    easeFactor,
    intervalDays,
    repetitions,
    nextReviewAt,
    masteryPercent: Math.max(0, Math.min(100, Math.round(Number(card.masteryPercent) || 0))),
    ...(typeof card.lastReviewedAt === 'number' && Number.isFinite(card.lastReviewedAt)
      ? { lastReviewedAt: Math.max(0, Math.round(card.lastReviewedAt)) }
      : {}),
  };
}

function buildNoteUpdateFields(note: ReflectionNote): Record<string, unknown> {
  return {
    referenceKey: clampStr(note.referenceKey, 64) || 'note',
    title: clampStr(note.title, 180) || 'Reflection',
    content: clampStr(note.content, 4000) || ' ',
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
  const safeDeviceBuckets = stat.countsByDeviceAndPreset
    ? foldDeviceBucketsToLimit(stat.countsByDeviceAndPreset, getOrCreateCurrentDeviceId())
    : undefined;
  const safeEpochs: Record<string, number> = {};
  if (stat.resetEpochs && typeof stat.resetEpochs === 'object') {
    for (const [k, v] of Object.entries(stat.resetEpochs).slice(0, 8)) {
      const num = Number(v);
      if (Number.isFinite(num) && num >= 0) {
        safeEpochs[k.slice(0, 64)] = Math.round(num);
      }
    }
  }
  return {
    dateKey: stat.dateKey,
    ownerId: uid,
    totalCount: Math.min(1_000_000, Math.max(0, Math.round(stat.totalCount || 0))),
    countsByPreset: safeCounts,
    completedAdhkarIds: Array.from(new Set(stat.completedAdhkarIds)).slice(0, 100),
    ...(safeDeviceBuckets && Object.keys(safeDeviceBuckets).length > 0
      ? { countsByDeviceAndPreset: safeDeviceBuckets }
      : {}),
    ...(Object.keys(safeEpochs).length > 0 ? { resetEpochs: safeEpochs } : {}),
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

async function getDocFromServerWithOfflineFallback(
  docRef: DocumentReference<DocumentData, DocumentData>,
) {
  try {
    return await getDocFromServer(docRef);
  } catch (err) {
    if (isOfflineOrUnavailableFirestoreError(err)) {
      return await getDoc(docRef);
    }
    throw err;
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

  let writeStage: UserProfileWriteStage = 'sync_update_fast';
  let idTokenRefreshed = false;
  let tokenEval: TokenEmailClaimEvaluation = evaluateTokenEmailClaimMatch(auth.currentUser?.email, null);
  let lastDocExisted = knownProfileCreatedUids.has(uid);
  let lastExistingData: Record<string, unknown> | undefined;
  let lastStaleKeys: string[] = [];
  let lastProfileFields: Record<string, unknown> = profileFields;

  const attemptServerAlignedWrite = async (omitEmail: boolean): Promise<void> => {
    const snap = await getDocFromServerWithOfflineFallback(userRef);
    lastDocExisted = snap.exists();
    if (!snap.exists()) {
      lastExistingData = undefined;
      lastStaleKeys = [];
      writeStage = 'sync_create';
      const createData = buildCleanProfileData(preferences, progress, { omitEmail });
      lastProfileFields = createData.profileFields;
      await setDoc(userRef, {
        uid,
        ...createData.profileFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      knownProfileCreatedUids.add(uid);
      lastSyncedProfileSigByUid.set(uid, createData.signature);
      return;
    }

    const existingData = snap.data() as Record<string, unknown> | undefined;
    lastExistingData = existingData;
    const repairedPreferences = preserveExistingTrialWindow(existingData, preferences);
    const repaired = buildCleanProfileData(repairedPreferences, progress, { omitEmail });
    lastProfileFields = repaired.profileFields;
    const updatePlan = buildUserSelfHealUpdatePayload(uid, existingData, repaired.profileFields);
    lastStaleKeys = updatePlan.staleKeys;
    writeStage = 'sync_update_heal';
    await applyUserDocUpdate(userRef, updatePlan);
    knownProfileCreatedUids.add(uid);
    lastSyncedProfileSigByUid.set(uid, repaired.signature);
  };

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
        if (!isNotFoundFirestoreError(err) && !isPermissionDeniedFirestoreError(err)) {
          throw err;
        }
        knownProfileCreatedUids.delete(uid);
      }
    }

    try {
      await attemptServerAlignedWrite(false);
      return;
    } catch (firstErr) {
      if (!isPermissionDeniedFirestoreError(firstErr)) {
        throw firstErr;
      }
      idTokenRefreshed = true;
      tokenEval = await inspectAuthTokenClaims(true);
      await attemptServerAlignedWrite(tokenEval.shouldOmitEmailOnWrite);
    }
  } catch (error) {
    if (isInternalAssertionFirestoreError(error)) {
      markFirestoreDegraded();
      throw new Error('Cloud sync paused while reconnecting. Saved on this device.');
    }
    if (isOfflineOrUnavailableFirestoreError(error)) {
      throw new Error('Cloud sync paused while offline. Saved on this device.');
    }
    const diagnostics: FirestoreDiagnostics | undefined = isPermissionDeniedFirestoreError(error)
      ? buildUserProfileWriteDiagnostics({
          stage: writeStage,
          uid,
          errorCode: getFirestoreErrorCode(error),
          idTokenRefreshed,
          tokenEval,
          currentUserEmail: auth.currentUser?.email,
          rawExisting: lastExistingData,
          docExisted: lastDocExisted,
          staleKeys: lastStaleKeys,
          profileFields: lastProfileFields,
        })
      : undefined;
    handleFirestoreError(error, OperationType.WRITE, path, diagnostics);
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
        if (!isNotFoundFirestoreError(err) && !isPermissionDeniedFirestoreError(err)) throw err;
        knownIds.delete(safeId);
      }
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
      await updateDoc(
        ref,
        buildHifzSelfHealUpdatePayload(
          uid,
          safeId,
          updateFields,
          existing.data() as Record<string, unknown> | undefined,
        ),
      );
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
        if (!isNotFoundFirestoreError(err) && !isPermissionDeniedFirestoreError(err)) throw err;
        knownIds.delete(safeId);
      }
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
      await updateDoc(
        ref,
        buildNoteSelfHealUpdatePayload(
          uid,
          safeId,
          updateFields,
          existing.data() as Record<string, unknown> | undefined,
        ),
      );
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
    await setDoc(doc(db, 'users', uid, 'dhikrStats', dateKey), buildDhikrDocPayload(uid, stat));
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
    getDocFromServerWithOfflineFallback(doc(db, 'users', uid)),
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
  let activeOp: OperationType = OperationType.GET;
  let activePath = userPath;
  let activeDiagnostics: FirestoreDiagnostics | undefined;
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

    const rawExistingProfile = profileSnap.exists()
      ? (profileSnap.data() as Record<string, unknown>)
      : null;
    const cloudProfile = rawExistingProfile as {
      preferences?: Partial<UserPreferences>;
      progress?: Partial<ReadingProgress>;
    } | null;

    const mergedPreferencesRaw = mergePreferencesWithCloud(
      localState.preferences,
      cloudProfile?.preferences,
    );
    const mergedPreferences = rawExistingProfile
      ? preserveExistingTrialWindow(rawExistingProfile, mergedPreferencesRaw)
      : mergedPreferencesRaw;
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

    // Build chunked tagged write operations for profile + missing local guest items
    interface TaggedBatchOp {
      path: string;
      applyBatch: (batch: ReturnType<typeof writeBatch>) => void;
      applySingle: () => Promise<void>;
    }
    const taggedOps: TaggedBatchOp[] = [];
    const userRef = doc(db, 'users', uid);
    const { profileFields, signature } = buildCleanProfileData(mergedPreferences, mergedProgress);

    let profileNeedsWrite = !profileSnap.exists();
    let updatePlan: ReturnType<typeof buildUserSelfHealUpdatePayload> | null = null;
    if (rawExistingProfile) {
      const existingMissingUid = rawExistingProfile.uid !== uid;
      const existingMissingCreatedAt = !isFirestoreTimestampLike(rawExistingProfile.createdAt);
      updatePlan = buildUserSelfHealUpdatePayload(uid, rawExistingProfile, profileFields);
      const existingSig = JSON.stringify({
        displayName: String(rawExistingProfile.displayName ?? ''),
        photoURL: String(rawExistingProfile.photoURL ?? ''),
        preferences: rawExistingProfile.preferences ?? {},
        progress: rawExistingProfile.progress ?? {},
        ...(rawExistingProfile.email ? { email: String(rawExistingProfile.email) } : {}),
      });
      profileNeedsWrite =
        existingMissingUid ||
        existingMissingCreatedAt ||
        updatePlan.staleKeys.length > 0 ||
        existingSig !== signature;
    }

    if (profileNeedsWrite) {
      if (!profileSnap.exists()) {
        const createPayload = {
          uid,
          ...profileFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        taggedOps.push({
          path: userPath,
          applyBatch: (batch) => batch.set(userRef, createPayload),
          applySingle: () => setDoc(userRef, createPayload),
        });
      } else if (updatePlan) {
        const resolvedPlan = updatePlan;
        taggedOps.push({
          path: userPath,
          applyBatch: (batch) => applyUserBatchUpdate(batch, userRef, resolvedPlan),
          applySingle: () => applyUserDocUpdate(userRef, resolvedPlan),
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
      const payload = buildBookmarkPayload(uid, b.id, b);
      const docPath = `users/${uid}/bookmarks/${b.id}`;
      taggedOps.push({
        path: docPath,
        applyBatch: (batch) => batch.set(ref, payload),
        applySingle: () => setDoc(ref, payload),
      });
    }

    const hifzRawById = new Map<string, Record<string, unknown>>();
    for (const d of hifzSnap.docs) {
      hifzRawById.set(d.id, d.data() as Record<string, unknown>);
    }

    for (const c of hifzMap.values()) {
      const isExistingCloud = cloudHifzIds.has(c.id);
      if (isExistingCloud && !hifzWriteBackIds.has(c.id)) continue;
      const ref = doc(db, 'users', uid, 'hifzCards', c.id);
      let existsOnCloud = isExistingCloud;
      let existingRaw = hifzRawById.get(c.id);
      if (!isExistingCloud && hifzHasMore) {
        const snap = await getDoc(ref);
        existsOnCloud = snap.exists();
        if (existsOnCloud) {
          existingRaw = snap.data() as Record<string, unknown>;
        }
      }
      cloudHifzIds.add(c.id);
      const updateFields = buildHifzUpdateFields(c);
      const docPath = `users/${uid}/hifzCards/${c.id}`;
      if (existsOnCloud) {
        const updatePayload = buildHifzSelfHealUpdatePayload(uid, c.id, updateFields, existingRaw);
        taggedOps.push({
          path: docPath,
          applyBatch: (batch) => batch.update(ref, updatePayload),
          applySingle: () => updateDoc(ref, updatePayload),
        });
      } else {
        const createPayload = {
          id: c.id,
          ownerId: uid,
          ...updateFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        taggedOps.push({
          path: docPath,
          applyBatch: (batch) => batch.set(ref, createPayload),
          applySingle: () => setDoc(ref, createPayload),
        });
      }
    }

    const noteRawById = new Map<string, Record<string, unknown>>();
    for (const d of notesSnap.docs) {
      noteRawById.set(d.id, d.data() as Record<string, unknown>);
    }

    for (const n of noteMap.values()) {
      const isExistingCloud = cloudNoteIds.has(n.id);
      if (isExistingCloud && !noteWriteBackIds.has(n.id)) continue;
      const ref = doc(db, 'users', uid, 'notes', n.id);
      let existsOnCloud = isExistingCloud;
      let existingRaw = noteRawById.get(n.id);
      if (!isExistingCloud && notesHasMore) {
        const snap = await getDoc(ref);
        existsOnCloud = snap.exists();
        if (existsOnCloud) {
          existingRaw = snap.data() as Record<string, unknown>;
        }
      }
      cloudNoteIds.add(n.id);
      const updateFields = buildNoteUpdateFields(n);
      const docPath = `users/${uid}/notes/${n.id}`;
      if (existsOnCloud) {
        const updatePayload = buildNoteSelfHealUpdatePayload(uid, n.id, updateFields, existingRaw);
        taggedOps.push({
          path: docPath,
          applyBatch: (batch) => batch.update(ref, updatePayload),
          applySingle: () => updateDoc(ref, updatePayload),
        });
      } else {
        const createPayload = {
          id: n.id,
          ownerId: uid,
          ...updateFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        taggedOps.push({
          path: docPath,
          applyBatch: (batch) => batch.set(ref, createPayload),
          applySingle: () => setDoc(ref, createPayload),
        });
      }
    }

    // Multi-day offline write-back for all non-empty dirty dhikrByDate keys in the sync window
    for (const [dk, dayStat] of Object.entries(prunedDhikr)) {
      const cloudDay = cloudDhikrByKey.get(dk);
      if (!cloudDay && dayStat.totalCount === 0 && dayStat.completedAdhkarIds.length === 0) {
        continue;
      }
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
        const payload = buildDhikrDocPayload(uid, dayStat);
        const docPath = `users/${uid}/dhikrStats/${dk}`;
        taggedOps.push({
          path: docPath,
          applyBatch: (batch) => batch.set(dhikrRef, payload),
          applySingle: () => setDoc(dhikrRef, payload),
        });
      }
    }

    const retryUserProfileWriteWithTokenRefresh = async (
      initialStage: UserProfileWriteStage,
    ): Promise<void> => {
      const tokenEval = await inspectAuthTokenClaims(true);
      const freshSnap = await getDocFromServerWithOfflineFallback(userRef);
      const freshDocExisted = freshSnap.exists();
      let freshExisting: Record<string, unknown> | undefined;
      let freshStaleKeys: string[] = [];
      let freshFields: Record<string, unknown> = {};
      let stage: UserProfileWriteStage = initialStage;

      try {
        if (!freshDocExisted) {
          stage = 'merge_create';
          const createData = buildCleanProfileData(mergedPreferences, mergedProgress, {
            omitEmail: tokenEval.shouldOmitEmailOnWrite,
          });
          freshFields = createData.profileFields;
          await setDoc(userRef, {
            uid,
            ...createData.profileFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return;
        }
        freshExisting = freshSnap.data() as Record<string, unknown> | undefined;
        const freshPrefs = preserveExistingTrialWindow(freshExisting, mergedPreferences);
        const freshClean = buildCleanProfileData(freshPrefs, mergedProgress, {
          omitEmail: tokenEval.shouldOmitEmailOnWrite,
        });
        freshFields = freshClean.profileFields;
        const freshPlan = buildUserSelfHealUpdatePayload(uid, freshExisting, freshClean.profileFields);
        freshStaleKeys = freshPlan.staleKeys;
        stage = 'merge_update_single';
        await applyUserDocUpdate(userRef, freshPlan);
      } catch (retryErr) {
        if (isPermissionDeniedFirestoreError(retryErr)) {
          activeDiagnostics = buildUserProfileWriteDiagnostics({
            stage,
            uid,
            errorCode: getFirestoreErrorCode(retryErr),
            idTokenRefreshed: true,
            tokenEval,
            currentUserEmail: auth.currentUser?.email,
            rawExisting: freshExisting,
            docExisted: freshDocExisted,
            staleKeys: freshStaleKeys,
            profileFields: freshFields,
          });
        }
        throw retryErr;
      }
    };

    activeOp = OperationType.WRITE;
    if (taggedOps.length > 0) {
      try {
        await commitBatchedMutations(taggedOps.map((op) => op.applyBatch));
      } catch (batchErr) {
        if (
          isInternalAssertionFirestoreError(batchErr) ||
          isOfflineOrUnavailableFirestoreError(batchErr)
        ) {
          throw batchErr;
        }
        if (taggedOps.length === 1) {
          activePath = taggedOps[0].path;
          if (activePath === userPath && isPermissionDeniedFirestoreError(batchErr)) {
            await retryUserProfileWriteWithTokenRefresh('merge_batch_single');
          } else {
            throw batchErr;
          }
        } else {
          // Isolate exact failing path when a multi-doc batch is rejected (e.g., stale subcollection doc)
          let firstFailure: { path: string; error: unknown } | null = null;
          for (const op of taggedOps) {
            try {
              await op.applySingle();
            } catch (singleErr) {
              if (
                isInternalAssertionFirestoreError(singleErr) ||
                isOfflineOrUnavailableFirestoreError(singleErr)
              ) {
                throw singleErr;
              }
              if (op.path === userPath && isPermissionDeniedFirestoreError(singleErr)) {
                try {
                  await retryUserProfileWriteWithTokenRefresh('merge_update_single');
                  continue;
                } catch (userRetryErr) {
                  if (!firstFailure) {
                    firstFailure = { path: op.path, error: userRetryErr };
                  }
                  continue;
                }
              }
              if (!firstFailure) {
                firstFailure = { path: op.path, error: singleErr };
              }
            }
          }
          if (firstFailure) {
            activePath = firstFailure.path;
            throw firstFailure.error;
          }
        }
      }
    }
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
    handleFirestoreError(error, activeOp, activePath, activeDiagnostics);
  }
}


