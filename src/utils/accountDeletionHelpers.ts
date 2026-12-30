export const RECENT_LOGIN_MAX_AGE_MS = 4 * 60 * 1000;
export const FIRESTORE_DELETE_BATCH_LIMIT = 400;

const PENDING_DELETE_ACCOUNT_INTENT_KEY = 'nimat_pending_delete_account_intent_v1';
const SAFE_FIRESTORE_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

/**
 * Returns true only when Firebase Auth's `lastSignInTime` parses to a valid timestamp
 * comfortably inside the 5-minute recent-login threshold (default 4 minutes),
 * so account deletion can re-authenticate BEFORE erasing any Firestore documents.
 */
export function isRecentSignInFresh(
  lastSignInTime: string | undefined | null,
  nowMs: number = Date.now(),
): boolean {
  if (typeof lastSignInTime !== 'string' || !lastSignInTime.trim()) {
    return false;
  }
  const signedInAtMs = Date.parse(lastSignInTime);
  if (!Number.isFinite(signedInAtMs) || !Number.isFinite(nowMs)) {
    return false;
  }
  const ageMs = nowMs - signedInAtMs;
  return ageMs >= 0 && ageMs < RECENT_LOGIN_MAX_AGE_MS;
}

/**
 * Extracts unique, rule-valid shared TV schedule IDs referenced by the user's
 * linked devices so owned `shared_schedules/{scheduleId}` docs are also removed.
 */
export function collectDeletableScheduleIds(
  deviceDocs: ReadonlyArray<Record<string, unknown>>,
): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const docData of deviceDocs) {
    if (!docData || typeof docData !== 'object') continue;
    const rawId = docData.scheduleId;
    if (typeof rawId !== 'string') continue;
    const trimmed = rawId.trim();
    if (!SAFE_FIRESTORE_DOC_ID_RE.test(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    ids.push(trimmed);
  }
  return ids;
}

/**
 * Splits items into bounded chunks (<= 400) for safe Firestore `writeBatch` deletion.
 */
export function chunkItems<T>(
  items: readonly T[],
  maxChunkSize: number = FIRESTORE_DELETE_BATCH_LIMIT,
): T[][] {
  if (items.length === 0) return [];
  const safeSize = Math.max(1, Math.min(500, Math.floor(maxChunkSize) || FIRESTORE_DELETE_BATCH_LIMIT));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}

/**
 * Detects whether a URL query string targets the account-deletion flow
 * (`?action=delete-account` or `?tab=delete-account`).
 */
export function isAccountDeletionIntentUrl(search: string): boolean {
  if (!search) return false;
  try {
    const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
    const action = (params.get('action') ?? '').trim().toLowerCase();
    const tab = (params.get('tab') ?? '').trim().toLowerCase();
    return action === 'delete-account' || action === 'delete_account' || tab === 'delete-account' || tab === 'delete_account';
  } catch {
    return false;
  }
}

export function setPendingDeleteAccountIntent(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PENDING_DELETE_ACCOUNT_INTENT_KEY, '1');
  } catch {
    // Ignore storage restrictions
  }
}

export function consumePendingDeleteAccountIntent(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const flag = window.sessionStorage.getItem(PENDING_DELETE_ACCOUNT_INTENT_KEY);
    if (flag !== '1') return false;
    window.sessionStorage.removeItem(PENDING_DELETE_ACCOUNT_INTENT_KEY);
    return true;
  } catch {
    return false;
  }
}
