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
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isFirestoreDegraded,
  isInternalAssertionFirestoreError,
  isOfflineOrUnavailableFirestoreError,
  markFirestoreDegraded,
  OperationType,
} from './firebase';
import {
  SUPER_ADMIN_EMAIL,
  VALID_ADDON_IDS,
} from './subscriptionCatalogService';
import { getApiUrl } from '../utils/apiUrl';
import type {
  AddonId,
  AiDailyUsageRecord,
  EntitlementBillingCycle,
  UserAddonGrant,
  UserEntitlementRecord,
} from '../types/app';

const ADMIN_PREVIEW_FREE_STORAGE_KEY = 'noor_al_huda_admin_preview_free_v1';
const VALID_ADDON_SET: ReadonlySet<string> = new Set<string>(VALID_ADDON_IDS);
export const VALID_UID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export function markAddonsRevoked(rawAddons: unknown): UserAddonGrant[] {
  return normalizeUserAddons(rawAddons).map((grant) => ({
    ...grant,
    status: 'revoked',
  }));
}

function normalizeUserAddons(rawAddons: unknown): UserAddonGrant[] {
  if (!Array.isArray(rawAddons)) return [];
  const seen = new Set<AddonId>();
  const out: UserAddonGrant[] = [];
  for (const item of rawAddons) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<UserAddonGrant>;
    if (typeof candidate.addonId !== 'string' || !VALID_ADDON_SET.has(candidate.addonId)) {
      continue;
    }
    const addonId = candidate.addonId as AddonId;
    if (seen.has(addonId)) continue;
    seen.add(addonId);
    const status =
      candidate.status === 'active' ||
      candidate.status === 'revoked' ||
      candidate.status === 'expired'
        ? candidate.status
        : 'active';
    const billingCycle: EntitlementBillingCycle =
      candidate.billingCycle === 'monthly' ||
      candidate.billingCycle === 'annual' ||
      candidate.billingCycle === 'comped'
        ? candidate.billingCycle
        : 'comped';
    const expiresAtNum = Number(candidate.expiresAt);
    out.push({
      addonId,
      status,
      billingCycle,
      expiresAt:
        Number.isFinite(expiresAtNum) && expiresAtNum > 0
          ? Math.round(expiresAtNum)
          : 0,
    });
    if (out.length >= 3) break;
  }
  return out;
}

export function getUtcDateKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getAdminPreviewAsFree(): boolean {
  try {
    return sessionStorage.getItem(ADMIN_PREVIEW_FREE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setAdminPreviewAsFreeStorage(enabled: boolean): void {
  try {
    if (enabled) {
      sessionStorage.setItem(ADMIN_PREVIEW_FREE_STORAGE_KEY, 'true');
    } else {
      sessionStorage.removeItem(ADMIN_PREVIEW_FREE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

export function isVerifiedSuperAdminUser(
  user: { email?: string | null; emailVerified?: boolean } | null | undefined,
): boolean {
  if (!user || user.emailVerified !== true || typeof user.email !== 'string') {
    return false;
  }
  return user.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
}

export async function buildAuthorizedAiHeaders(
  extraHeaders: Record<string, string> = {},
): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...extraHeaders };
  const currentUser = auth.currentUser;
  if (currentUser) {
    const idToken = await currentUser.getIdToken();
    headers.Authorization = `Bearer ${idToken}`;
    if (isVerifiedSuperAdminUser(currentUser) && getAdminPreviewAsFree()) {
      headers['X-Admin-Preview-Mode'] = 'free';
    }
  }
  return headers;
}

export async function notifyServerPolicyRefresh(): Promise<void> {
  try {
    const currentUser = auth.currentUser;
    if (!currentUser || !isVerifiedSuperAdminUser(currentUser)) return;
    const idToken = await currentUser.getIdToken();
    await fetch(getApiUrl('/api/admin/refresh-policy'), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
    });
  } catch (err) {
    console.warn('Policy cache refresh notification failed (server TTL will still expire):', err);
  }
}

function normalizeEntitlementDoc(
  id: string,
  raw: Record<string, unknown>,
): UserEntitlementRecord {
  const tier = raw.tier === 'plus' ? 'plus' : 'free';
  const status =
    raw.status === 'active' || raw.status === 'revoked' || raw.status === 'expired'
      ? raw.status
      : 'revoked';
  const billingCycle: EntitlementBillingCycle =
    raw.billingCycle === 'monthly' || raw.billingCycle === 'annual' || raw.billingCycle === 'comped'
      ? raw.billingCycle
      : 'comped';
  const expiresAtNum = Number(raw.expiresAt);
  const addons = normalizeUserAddons(raw.addons);

  return {
    uid: typeof raw.uid === 'string' && raw.uid.trim() ? raw.uid.trim() : id,
    email: typeof raw.email === 'string' ? raw.email.trim() : undefined,
    displayName: typeof raw.displayName === 'string' ? raw.displayName.trim() : undefined,
    tier,
    status,
    billingCycle,
    expiresAt: Number.isFinite(expiresAtNum) && expiresAtNum > 0 ? expiresAtNum : undefined,
    addons,
    note: typeof raw.note === 'string' ? raw.note.trim() : undefined,
    grantedBy: typeof raw.grantedBy === 'string' ? raw.grantedBy : SUPER_ADMIN_EMAIL,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export async function fetchUserEntitlement(
  uid: string,
): Promise<UserEntitlementRecord | null> {
  if (!uid || !VALID_UID_RE.test(uid) || isFirestoreDegraded()) {
    return null;
  }
  const docPath = `user_entitlements/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'user_entitlements', uid));
    if (snap.exists()) {
      return normalizeEntitlementDoc(snap.id, snap.data() as Record<string, unknown>);
    }
    return null;
  } catch (err) {
    if (isInternalAssertionFirestoreError(err)) {
      markFirestoreDegraded();
    } else if (!isOfflineOrUnavailableFirestoreError(err)) {
      console.warn(`Entitlement fetch warning (${docPath}):`, err);
    }
    return null;
  }
}

export async function fetchTodayAiUsage(
  uid: string,
): Promise<AiDailyUsageRecord> {
  const dateKey = getUtcDateKey();
  const emptyRecord: AiDailyUsageRecord = {
    dateKey,
    recitationCount: 0,
    voiceCount: 0,
    scholarCount: 0,
  };
  if (!uid || !VALID_UID_RE.test(uid) || isFirestoreDegraded()) {
    return emptyRecord;
  }
  const docPath = `users/${uid}/aiUsage/${dateKey}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'aiUsage', dateKey));
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      return {
        dateKey,
        recitationCount: Math.max(0, Math.round(Number(data.recitationCount) || 0)),
        voiceCount: Math.max(0, Math.round(Number(data.voiceCount) || 0)),
        scholarCount: Math.max(0, Math.round(Number(data.scholarCount) || 0)),
      };
    }
    return emptyRecord;
  } catch (err) {
    if (isInternalAssertionFirestoreError(err)) {
      markFirestoreDegraded();
    } else if (!isOfflineOrUnavailableFirestoreError(err)) {
      console.warn(`AI usage fetch warning (${docPath}):`, err);
    }
    return emptyRecord;
  }
}

export function subscribeUserEntitlement(
  uid: string,
  onUpdate: (entitlement: UserEntitlementRecord | null) => void,
): () => void {
  let active = true;
  void fetchUserEntitlement(uid).then((record) => {
    if (active) onUpdate(record);
  });
  return () => {
    active = false;
  };
}

export function subscribeTodayAiUsage(
  uid: string,
  onUpdate: (usage: AiDailyUsageRecord) => void,
): () => void {
  let active = true;
  void fetchTodayAiUsage(uid).then((usage) => {
    if (active) onUpdate(usage);
  });
  return () => {
    active = false;
  };
}

export interface UserEntitlementsPage {
  items: UserEntitlementRecord[];
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function listUserEntitlementsPage(options?: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
}): Promise<UserEntitlementsPage> {
  const safeSize = Math.max(1, Math.min(100, options?.pageSize ?? 25));
  try {
    const colRef = collection(db, 'user_entitlements');
    const q = options?.cursor
      ? query(
          colRef,
          orderBy('updatedAt', 'desc'),
          orderBy(documentId(), 'desc'),
          startAfter(options.cursor),
          limit(safeSize),
        )
      : query(
          colRef,
          orderBy('updatedAt', 'desc'),
          orderBy(documentId(), 'desc'),
          limit(safeSize),
        );
    const snap = await getDocs(q);
    return {
      items: snap.docs.map((d) => normalizeEntitlementDoc(d.id, d.data() as Record<string, unknown>)),
      nextCursor: snap.docs[snap.docs.length - 1] ?? null,
      hasMore: snap.docs.length >= safeSize,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'user_entitlements');
  }
}

export async function listUserEntitlements(maxCount = 25): Promise<UserEntitlementRecord[]> {
  const page = await listUserEntitlementsPage({ pageSize: maxCount });
  return page.items;
}

export interface UpsertUserEntitlementInput {
  uid: string;
  email?: string;
  displayName?: string;
  tier: 'free' | 'plus';
  status: 'active' | 'revoked' | 'expired';
  billingCycle: EntitlementBillingCycle;
  expiresAt?: number;
  addons?: UserAddonGrant[];
  note?: string;
  grantedBy?: string;
  knownExists?: boolean;
}

export async function upsertUserEntitlement(
  input: UpsertUserEntitlementInput,
): Promise<UserEntitlementRecord> {
  const cleanUid = input.uid.trim();
  if (!VALID_UID_RE.test(cleanUid)) {
    throw new Error('Enter a valid Firebase User UID (letters, numbers, hyphens, underscores; max 128 characters).');
  }

  const ref = doc(db, 'user_entitlements', cleanUid);
  const path = `user_entitlements/${cleanUid}`;
  const grantedBy = (input.grantedBy || auth.currentUser?.email || SUPER_ADMIN_EMAIL)
    .trim()
    .slice(0, 120);

  const cleanAddons = normalizeUserAddons(input.addons);

  const payload: Record<string, unknown> = {
    uid: cleanUid,
    tier: input.tier === 'plus' ? 'plus' : 'free',
    status:
      input.status === 'active' || input.status === 'revoked' || input.status === 'expired'
        ? input.status
        : 'active',
    billingCycle:
      input.billingCycle === 'monthly' ||
      input.billingCycle === 'annual' ||
      input.billingCycle === 'comped'
        ? input.billingCycle
        : 'comped',
    addons: cleanAddons,
    grantedBy,
    updatedAt: serverTimestamp(),
  };

  if (input.email && input.email.trim()) {
    payload.email = input.email.trim().slice(0, 160);
  } else {
    payload.email = '';
  }

  if (input.displayName && input.displayName.trim()) {
    payload.displayName = input.displayName.trim().slice(0, 120);
  } else {
    payload.displayName = '';
  }

  if (input.note && input.note.trim()) {
    payload.note = input.note.trim().slice(0, 240);
  } else {
    payload.note = '';
  }

  if (typeof input.expiresAt === 'number' && Number.isFinite(input.expiresAt) && input.expiresAt > 0) {
    payload.expiresAt = Math.round(input.expiresAt);
  } else {
    payload.expiresAt = 0;
  }

  try {
    if (input.knownExists) {
      const updatePayload = { ...payload };
      delete updatePayload.uid;
      try {
        await updateDoc(ref, updatePayload);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('noor:entitlements-updated'));
        }
        return normalizeEntitlementDoc(cleanUid, payload);
      } catch (err) {
        const isNotFound =
          typeof err === 'object' &&
          err !== null &&
          'code' in err &&
          (err as { code?: unknown }).code === 'not-found';
        if (!isNotFound) throw err;
      }
    }

    const existing = await getDoc(ref);
    if (existing.exists()) {
      const updatePayload = { ...payload };
      delete updatePayload.uid;
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('noor:entitlements-updated'));
    }
    return normalizeEntitlementDoc(cleanUid, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function revokeUserEntitlement(uid: string): Promise<void> {
  const cleanUid = uid.trim();
  if (!VALID_UID_RE.test(cleanUid)) {
    throw new Error('Invalid Firebase User UID.');
  }
  const ref = doc(db, 'user_entitlements', cleanUid);
  const path = `user_entitlements/${cleanUid}`;
  try {
    const existing = await getDoc(ref);
    const revokedAddons = existing.exists()
      ? markAddonsRevoked((existing.data() as Record<string, unknown>).addons)
      : [];
    await updateDoc(ref, {
      status: 'revoked',
      tier: 'free',
      addons: revokedAddons,
      grantedBy: auth.currentUser?.email || SUPER_ADMIN_EMAIL,
      updatedAt: serverTimestamp(),
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('noor:entitlements-updated'));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteUserEntitlement(uid: string): Promise<void> {
  const cleanUid = uid.trim();
  if (!VALID_UID_RE.test(cleanUid)) {
    throw new Error('Invalid Firebase User UID.');
  }
  const ref = doc(db, 'user_entitlements', cleanUid);
  const path = `user_entitlements/${cleanUid}`;
  try {
    await deleteDoc(ref);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('noor:entitlements-updated'));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
