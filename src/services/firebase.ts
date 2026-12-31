import { initializeApp } from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  type AppCheck,
} from 'firebase/app-check';
import {
  deleteUser,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type OAuthCredential,
  type User,
} from 'firebase/auth';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  isNativeCapacitor,
  isTauriDesktop,
  startDesktopGoogleOAuthPkce,
} from './nativePlatform';
import {
  collection,
  deleteDoc,
  doc,
  enableNetwork,
  getDocFromServer,
  getDocs,
  initializeFirestore,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';
import defaultFirebaseConfig from '../../firebase-applet-config.json';
import {
  chunkItems,
  collectDeletableScheduleIds,
  isRecentSignInFresh,
} from '../utils/accountDeletionHelpers';
import {
  resolveFirebaseClientConfig,
  type FirebaseClientConfig,
} from '../utils/firebaseEnv';

const {
  config: resolvedFirebaseConfig,
  environment: activeFirebaseEnvironment,
  appIdSuffix: activeFirebaseAppIdSuffix,
  isOverride: isFirebaseEnvOverride,
} = resolveFirebaseClientConfig(
  defaultFirebaseConfig as FirebaseClientConfig,
  ((typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string | undefined> }).env) ||
    (typeof process !== 'undefined' ? process.env : {})) as Readonly<Record<string, string | undefined>>,
);

export const activeFirebaseConfig = {
  projectId: resolvedFirebaseConfig.projectId,
  firestoreDatabaseId: resolvedFirebaseConfig.firestoreDatabaseId,
  environment: activeFirebaseEnvironment,
  appIdSuffix: activeFirebaseAppIdSuffix,
  isEnvOverride: isFirebaseEnvOverride,
} as const;

export const app = initializeApp(resolvedFirebaseConfig);

export function getMeasurementId(): string {
  return (resolvedFirebaseConfig.measurementId || '').trim();
}

export function getRecaptchaSiteKey(): string {
  return (resolvedFirebaseConfig.recaptchaSiteKey || '').trim();
}

export function getRecaptchaProviderType(): 'enterprise' | 'v3' {
  const chosen = (resolvedFirebaseConfig.recaptchaProvider || '').trim().toLowerCase();
  return chosen === 'v3' ? 'v3' : 'enterprise';
}

export function getVapidKey(): string {
  return ((import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined) ?? '').trim();
}

let sharedAppCheck: AppCheck | null = null;

export function ensureAppCheckInitialized(): AppCheck | null {
  if (sharedAppCheck) return sharedAppCheck;
  if (typeof window === 'undefined') return null;

  const siteKey = getRecaptchaSiteKey();
  if (!siteKey) return null;

  try {
    const providerType = getRecaptchaProviderType();
    const provider =
      providerType === 'v3'
        ? new ReCaptchaV3Provider(siteKey)
        : new ReCaptchaEnterpriseProvider(siteKey);
    sharedAppCheck = initializeAppCheck(app, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });
    return sharedAppCheck;
  } catch (err) {
    console.warn('[App Check Init Warning]:', err instanceof Error ? err.message : err);
    return null;
  }
}

// CRITICAL: Initialize App Check BEFORE Firestore/Auth so SDK instances bind App Check immediately.
// Use default auto-detect long polling (never force long-polling, which stalls/desyncs watch streams in modern proxies & Firestore Enterprise).
ensureAppCheckInitialized();

export const db = initializeFirestore(
  app,
  typeof window !== 'undefined'
    ? { experimentalAutoDetectLongPolling: true, ignoreUndefinedProperties: true }
    : { ignoreUndefinedProperties: true },
  resolvedFirebaseConfig.firestoreDatabaseId,
);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export type FirestoreDiagnostics = Record<string, string | number | boolean | null>;

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
  diagnostics?: FirestoreDiagnostics;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  diagnostics?: FirestoreDiagnostics,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
    ...(diagnostics ? { diagnostics } : {}),
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let firestoreDegraded = false;

export function isInternalAssertionFirestoreError(error: unknown): boolean {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message?: unknown }).message ?? '')
        : String(error ?? '');
  const msg = raw.toLowerCase();
  return (
    msg.includes('internal assertion failed') ||
    msg.includes('unexpected state (id: ca9)') ||
    msg.includes('unexpected state (id: b815)')
  );
}

export function markFirestoreDegraded(): void {
  firestoreDegraded = true;
}

export function isFirestoreDegraded(): boolean {
  return firestoreDegraded;
}

export function isOfflineOrUnavailableFirestoreError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  return (
    code === 'unavailable' ||
    code === 'firestore/unavailable' ||
    msg.includes('the client is offline') ||
    msg.includes('network error') ||
    msg.includes("backend didn't respond") ||
    msg.includes('could not reach cloud firestore')
  );
}

export async function wakeFirestoreNetwork(): Promise<void> {
  if (firestoreDegraded) return;
  try {
    await enableNetwork(db);
  } catch (err) {
    if (isInternalAssertionFirestoreError(err)) {
      markFirestoreDegraded();
    }
    // Non-fatal; Firestore SDK will continue background reconnection
  }
}

async function testConnection() {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (firestoreDegraded) return;
  try {
    // Use public-read system_config/global so offline detection never causes a denied-read error
    await getDocFromServer(doc(db, 'system_config', 'global'));
  } catch (error) {
    if (isInternalAssertionFirestoreError(error)) {
      markFirestoreDegraded();
      console.warn('Firestore encountered an internal sync error; continuing in local offline mode.');
      return;
    }
    if (isOfflineOrUnavailableFirestoreError(error)) {
      console.warn(
        'Cloud Firestore backend could not be reached right now; continuing in local offline mode until connectivity returns.',
      );
    }
  }
}

void testConnection();

export interface AuthErrorSummary {
  cancelled: boolean;
  code: string;
  title: string;
  description: string;
}

export function getDesktopGoogleClientId(): string {
  const envRecord = ((typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env) ||
    (typeof process !== 'undefined' ? process.env : {})) as Readonly<
    Record<string, string | undefined>
  >;
  return (envRecord.VITE_DESKTOP_GOOGLE_CLIENT_ID || '').trim();
}

export function formatFirebaseAuthError(error: unknown): AuthErrorSummary {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message?: unknown }).message ?? '')
        : String(error ?? '');
  const lowerMsg = rawMessage.toLowerCase();

  // Check Credential Manager [16] Account reauth failed BEFORE cancellation matching!
  // Play Services wraps SHA-1 / OAuth client mismatches under code 16 as a cancellation-class error.
  if (
    code === 'auth/reauth-failed' ||
    rawMessage.includes('[16]') ||
    lowerMsg.includes('account reauth failed') ||
    lowerMsg.includes('reauth failed')
  ) {
    return {
      cancelled: false,
      code: code || 'auth/reauth-failed',
      title: 'Android Google Sign-In verification failed',
      description:
        'Play Services returned [16] Account reauth failed. Confirm the APK signing SHA-1 matches the com.ibdalabs.nimat.debug (or com.ibdalabs.nimat) entry and Web Client ID in google-services.json.',
    };
  }

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    code === 'SIGN_IN_CANCELED' ||
    rawMessage.includes('popup-closed-by-user') ||
    rawMessage.includes('12501') ||
    rawMessage.includes('OAUTH_CANCELLED') ||
    lowerMsg.includes('access_denied') ||
    lowerMsg.includes('sign_in_canceled') ||
    lowerMsg.includes('sign_in_cancelled') ||
    lowerMsg.includes('cancelled by user') ||
    lowerMsg.includes('canceled by user') ||
    lowerMsg.includes('activity is cancelled') ||
    lowerMsg.includes('google sign-in was cancelled')
  ) {
    return {
      cancelled: true,
      code: code || 'auth/popup-closed-by-user',
      title: 'Sign-in cancelled',
      description: '',
    };
  }

  if (
    code === 'auth/desktop-config-missing' ||
    rawMessage.includes('OAUTH_CONFIG_MISSING') ||
    rawMessage.includes('OAUTH_CLIENT_SECRET_MISSING') ||
    lowerMsg.includes('client_secret is missing')
  ) {
    const needsSecret =
      rawMessage.includes('OAUTH_CLIENT_SECRET_MISSING') ||
      lowerMsg.includes('client_secret is missing');
    return {
      cancelled: false,
      code: 'auth/desktop-config-missing',
      title: 'Desktop Google Sign-In needs OAuth setup',
      description: needsSecret
        ? 'Google requested client_secret for this Desktop OAuth client. Set NIMAT_DESKTOP_GOOGLE_CLIENT_SECRET at build time or use a PKCE-compatible Desktop App OAuth client.'
        : 'Set VITE_DESKTOP_GOOGLE_CLIENT_ID to your Google Cloud Desktop App OAuth Client ID and rebuild the desktop app.',
    };
  }

  if (code === 'auth/desktop-timeout' || rawMessage.includes('OAUTH_TIMEOUT')) {
    return {
      cancelled: false,
      code: 'auth/desktop-timeout',
      title: 'Browser sign-in timed out',
      description:
        'No callback was received from your browser within 3 minutes. Please try signing in again.',
    };
  }

  if (
    code === 'auth/missing-id-token' ||
    code === 'auth/native-config-error' ||
    rawMessage.includes('10:') ||
    rawMessage.includes('Developer Error 10') ||
    lowerMsg.includes('developer_error') ||
    lowerMsg.includes('developer error') ||
    lowerMsg.includes('sha-1')
  ) {
    return {
      cancelled: false,
      code: code || 'auth/native-config-error',
      title: 'Android Google Sign-In configuration mismatch',
      description:
        'Developer Error 10: Verify the APK signing SHA-1 matches com.ibdalabs.nimat.debug (debug) or com.ibdalabs.nimat (release) and the Web Client ID generated from google-services.json.',
    };
  }

  if (
    code === 'auth/no-credentials' ||
    lowerMsg.includes('no matching google account') ||
    lowerMsg.includes('no credential available') ||
    lowerMsg.includes('credential_not_available')
  ) {
    return {
      cancelled: false,
      code: code || 'auth/no-credentials',
      title: 'Google Account not found',
      description:
        'No matching Google account was found on this device. Sign in to a Google account in device Settings and try again.',
    };
  }

  if (code === 'auth/native-signin-failed') {
    const cleanMsg = rawMessage.replace(/^(Native Google Sign-In:\s*|Error:\s*)/i, '').trim();
    return {
      cancelled: false,
      code,
      title: 'Google Sign-In could not be completed',
      description: cleanMsg
        ? `${cleanMsg}. Your offline library remains saved on this device.`
        : 'Native Google Sign-In failed on this device. Please verify Google Play Services or continue offline.',
    };
  }

  if (
    code === 'auth/firebase-app-check-token-is-invalid' ||
    rawMessage.toLowerCase().includes('app check')
  ) {
    const hasSiteKey = Boolean(getRecaptchaSiteKey());
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return {
      cancelled: false,
      code: code || 'auth/firebase-app-check-token-is-invalid',
      title: 'Sign-in blocked by App Check',
      description: hasSiteKey
        ? `App Check rejected the token on "${host}". Register this reCAPTCHA Enterprise key in Firebase Console → App Check → Apps and allow "${host}" in Google Cloud reCAPTCHA domains.`
        : 'Firebase Authentication has App Check enforced without a reCAPTCHA site key. Register a key in Firebase Console → App Check or unenforce Authentication.',
    };
  }

  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return {
      cancelled: false,
      code,
      title: 'Domain not authorized for sign-in',
      description: `Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`,
    };
  }

  if (code === 'auth/operation-not-allowed') {
    return {
      cancelled: false,
      code,
      title: 'Google Sign-In is disabled',
      description:
        'Enable the Google provider under Firebase Console → Authentication → Sign-in method.',
    };
  }

  if (code === 'auth/popup-blocked') {
    return {
      cancelled: false,
      code,
      title: 'Sign-in popup blocked',
      description: 'Allow popups for this site in your browser settings and try signing in again.',
    };
  }

  if (code === 'auth/network-request-failed') {
    return {
      cancelled: false,
      code,
      title: 'Network error during sign-in',
      description: 'Check your internet connection and try again. Your local data remains saved.',
    };
  }

  if (code === 'auth/internal-error') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    const hasSiteKey = Boolean(getRecaptchaSiteKey());
    return {
      cancelled: false,
      code,
      title: 'Google Sign-In blocked by App Check',
      description: hasSiteKey
        ? `Firebase Auth requires a valid App Check token on "${host}". Add "${host}" to your reCAPTCHA Enterprise allowed domains in Google Cloud Console, or unenforce Authentication in Firebase App Check.`
        : `Firebase Auth has App Check enforced while no reCAPTCHA site key is active on "${host}". Add the site key and allow "${host}", or unenforce Authentication in Firebase App Check.`,
    };
  }

  const cleanFallback = rawMessage.replace(/^(Error:\s*|Native Google Sign-In:\s*)/i, '').trim();
  return {
    cancelled: false,
    code: code || 'auth/unknown',
    title: 'Google Sign-In could not be completed',
    description: cleanFallback
      ? `${cleanFallback}`
      : code
        ? `Firebase Auth returned ${code}. Your offline library remains saved on this device.`
        : 'Please check Firebase Auth settings or continue using offline mode.',
  };
}

export async function diagnoseFirebaseAuthError(error: unknown): Promise<AuthErrorSummary> {
  return formatFirebaseAuthError(error);
}

function isStandalonePwaContext(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
    (window.navigator as { standalone?: boolean }).standalone === true
  );
}

export async function consumeAuthRedirectResult() {
  try {
    return await getRedirectResult(auth);
  } catch (err) {
    console.warn('[Auth Redirect Result Warning]:', err instanceof Error ? err.message : err);
    return null;
  }
}

async function acquireNativeOrDesktopGoogleCredential(): Promise<OAuthCredential | null> {
  if (isNativeCapacitor()) {
    try {
      const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
      const resObj = result as {
        credential?: { idToken?: string };
        idToken?: string;
      };
      const idToken = resObj.credential?.idToken || resObj.idToken;
      if (!idToken) {
        const err = new Error(
          'Native Google Sign-In did not return an ID token. Verify google-services.json includes this package and a Web OAuth client.',
        );
        (err as { code?: string }).code = 'auth/missing-id-token';
        throw err;
      }
      return GoogleAuthProvider.credential(idToken);
    } catch (nativeErr) {
      console.error('[Native Google Sign-In failed]:', nativeErr);
      const errObj =
        typeof nativeErr === 'object' && nativeErr !== null
          ? (nativeErr as { message?: unknown; code?: unknown })
          : null;
      const rawMsg =
        nativeErr instanceof Error
          ? nativeErr.message
          : typeof errObj?.message === 'string'
            ? errObj.message
            : String(nativeErr ?? '');
      const lowerMsg = rawMsg.toLowerCase();
      const code = typeof errObj?.code === 'string' ? errObj.code : '';

      if (
        code === 'auth/reauth-failed' ||
        rawMsg.includes('[16]') ||
        lowerMsg.includes('account reauth failed') ||
        lowerMsg.includes('reauth failed')
      ) {
        const reauthErr = new Error(
          rawMsg ||
            'Play Services returned [16] Account reauth failed. Confirm APK SHA-1 and google-services.json match com.ibdalabs.nimat.debug / com.ibdalabs.nimat.',
        );
        (reauthErr as { code?: string }).code = 'auth/reauth-failed';
        throw reauthErr;
      }

      if (
        code === 'SIGN_IN_CANCELED' ||
        rawMsg.includes('SIGN_IN_CANCELED') ||
        rawMsg.includes('12501') ||
        lowerMsg.includes('cancelled by user') ||
        lowerMsg.includes('canceled by user') ||
        lowerMsg.includes('activity is cancelled')
      ) {
        const cancelErr = new Error('Google Sign-In was cancelled.');
        (cancelErr as { code?: string }).code = 'auth/popup-closed-by-user';
        throw cancelErr;
      }

      if (
        rawMsg.includes('10:') ||
        rawMsg.includes('DEVELOPER_ERROR') ||
        rawMsg.includes('ApiException: 10') ||
        lowerMsg.includes('developer error')
      ) {
        const configErr = new Error(
          'Developer Error 10: Confirm the APK signing SHA-1 matches com.ibdalabs.nimat.debug (debug) or com.ibdalabs.nimat (release) in google-services.json.',
        );
        (configErr as { code?: string }).code = 'auth/native-config-error';
        throw configErr;
      }

      if (
        code === 'CREDENTIAL_NOT_AVAILABLE' ||
        rawMsg.includes('CREDENTIAL_NOT_AVAILABLE') ||
        lowerMsg.includes('no credential available') ||
        lowerMsg.includes('cannot find a matching credential')
      ) {
        const noCredErr = new Error(
          'No matching Google Account found on this device. Sign in to a Google account in Android device Settings and try again.',
        );
        (noCredErr as { code?: string }).code = 'auth/no-credentials';
        throw noCredErr;
      }

      const formattedErr = new Error(
        rawMsg ? `Native Google Sign-In: ${rawMsg}` : 'Native Google Sign-In failed on this device.',
      );
      (formattedErr as { code?: string }).code = code || 'auth/native-signin-failed';
      throw formattedErr;
    }
  }

  if (isTauriDesktop()) {
    const clientId = getDesktopGoogleClientId();
    if (!clientId) {
      const cfgErr = new Error(
        'OAUTH_CONFIG_MISSING: VITE_DESKTOP_GOOGLE_CLIENT_ID is not configured for this desktop build.',
      );
      (cfgErr as { code?: string }).code = 'auth/desktop-config-missing';
      throw cfgErr;
    }

    try {
      const idToken = await startDesktopGoogleOAuthPkce(clientId);
      return GoogleAuthProvider.credential(idToken);
    } catch (desktopErr) {
      console.error('[Desktop Google Sign-In failed]:', desktopErr);
      const errObj =
        typeof desktopErr === 'object' && desktopErr !== null
          ? (desktopErr as { message?: unknown; code?: unknown })
          : null;
      const rawMsg =
        desktopErr instanceof Error
          ? desktopErr.message
          : typeof errObj?.message === 'string'
            ? errObj.message
            : String(desktopErr ?? '');
      const lowerMsg = rawMsg.toLowerCase();

      if (rawMsg.includes('OAUTH_CANCELLED') || lowerMsg.includes('access_denied')) {
        const cancelErr = new Error('Google Sign-In was cancelled.');
        (cancelErr as { code?: string }).code = 'auth/popup-closed-by-user';
        throw cancelErr;
      }

      if (rawMsg.includes('OAUTH_TIMEOUT')) {
        const timeoutErr = new Error(rawMsg);
        (timeoutErr as { code?: string }).code = 'auth/desktop-timeout';
        throw timeoutErr;
      }

      if (
        rawMsg.includes('OAUTH_CONFIG_MISSING') ||
        rawMsg.includes('OAUTH_CLIENT_SECRET_MISSING') ||
        lowerMsg.includes('client_secret is missing')
      ) {
        const cfgErr = new Error(rawMsg);
        (cfgErr as { code?: string }).code = 'auth/desktop-config-missing';
        throw cfgErr;
      }

      const code = typeof errObj?.code === 'string' ? errObj.code : '';
      const formattedErr = new Error(
        rawMsg ? `Desktop Google Sign-In: ${rawMsg}` : 'Desktop Google Sign-In failed.',
      );
      (formattedErr as { code?: string }).code = code || 'auth/native-signin-failed';
      throw formattedErr;
    }
  }

  return null;
}

export async function signInWithGoogle() {
  ensureAppCheckInitialized();

  // Native Android / iOS & Desktop Tauri use OS-appropriate Google credential acquisition
  const nativeOrDesktopCred = await acquireNativeOrDesktopGoogleCredential();
  if (nativeOrDesktopCred) {
    return await signInWithCredential(auth, nativeOrDesktopCred);
  }

  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';

    if (shouldRewriteWebPopupError(code)) {
      const standalone = isStandalonePwaContext();
      const customErr = new Error(
        standalone
          ? 'Google Sign-In popup was blocked or is unsupported in this installed app window. Please allow popups or open Nimat in your standard web browser.'
          : 'Google Sign-In popup was blocked or is unsupported in this browser. Please allow popups and try again.',
      );
      (customErr as { code?: string }).code = code || 'auth/popup-blocked';
      throw customErr;
    }

    throw err;
  }
}

export async function reauthenticateCurrentUserWithGoogle(user: User): Promise<void> {
  ensureAppCheckInitialized();

  const nativeOrDesktopCred = await acquireNativeOrDesktopGoogleCredential();
  if (nativeOrDesktopCred) {
    await reauthenticateWithCredential(user, nativeOrDesktopCred);
    return;
  }

  try {
    await reauthenticateWithPopup(user, googleProvider);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';

    if (shouldRewriteWebPopupError(code)) {
      const standalone = isStandalonePwaContext();
      const customErr = new Error(
        standalone
          ? 'Google verification popup was blocked or is unsupported in this installed app window. Please allow popups or verify in your standard web browser.'
          : 'Google verification popup was blocked. Please allow popups for this site and try again.',
      );
      (customErr as { code?: string }).code = code || 'auth/popup-blocked';
      throw customErr;
    }

    throw err;
  }
}

export function shouldRewriteWebPopupError(code: string): boolean {
  return (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment'
  );
}

export async function signOutUser() {
  if (isNativeCapacitor()) {
    await FirebaseAuthentication.signOut().catch(() => {
      // Continue clearing JS auth session even if native sign-out is a no-op
    });
  }
  return firebaseSignOut(auth);
}

const DELETABLE_USER_SUBCOLLECTIONS = [
  'bookmarks',
  'hifzCards',
  'notes',
  'dhikrStats',
  'errorLogs',
  'pushTokens',
  'devices',
] as const;

export interface DeleteAccountResult {
  ok: boolean;
  cancelled?: boolean;
  requiresRecentLogin?: boolean;
  errorMessage?: string;
}

export interface DeleteAccountOptions {
  forceReauth?: boolean;
}

/**
 * Deletes the signed-in user's single-owner Firestore documents and Firebase Auth account.
 * Verifies recent Google authentication BEFORE deleting any Firestore documents so a
 * cancelled or stale session never leaves cloud data wiped while Auth remains active.
 * Note: `aiUsage` is intentionally retained per firestore.rules (no client delete).
 */
export async function deleteCurrentUserAccountData(
  options?: DeleteAccountOptions,
): Promise<DeleteAccountResult> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return { ok: false, errorMessage: 'No signed-in account found.' };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      errorMessage:
        'You are offline. Connect to the internet before deleting your Firebase account and synced cloud data.',
    };
  }

  // Re-authenticate BEFORE erasing any Firestore data when the sign-in is stale or forced
  const needsPreReauth =
    Boolean(options?.forceReauth) || !isRecentSignInFresh(currentUser.metadata?.lastSignInTime);

  if (needsPreReauth) {
    try {
      await reauthenticateCurrentUserWithGoogle(currentUser);
    } catch (reauthErr) {
      const summary = formatFirebaseAuthError(reauthErr);
      if (summary.cancelled) {
        return {
          ok: false,
          cancelled: true,
          requiresRecentLogin: true,
          errorMessage: 'Verification was cancelled before any account data was deleted.',
        };
      }
      const reauthCode =
        typeof reauthErr === 'object' && reauthErr !== null && 'code' in reauthErr
          ? String((reauthErr as { code?: unknown }).code ?? '')
          : '';
      if (reauthCode === 'auth/user-mismatch') {
        return {
          ok: false,
          requiresRecentLogin: true,
          errorMessage:
            'You selected a different Google account. Please choose the currently signed-in account to confirm deletion.',
        };
      }
      return {
        ok: false,
        requiresRecentLogin: true,
        errorMessage:
          summary.description ||
          summary.title ||
          'Please verify your Google account to confirm permanent deletion.',
      };
    }
  }

  const uid = currentUser.uid;
  try {
    await wakeFirestoreNetwork();

    if (currentUser.emailVerified) {
      const devicesSnap = await getDocs(collection(db, 'users', uid, 'devices'));
      const scheduleIds = collectDeletableScheduleIds(
        devicesSnap.docs.map((entry) => entry.data() as Record<string, unknown>),
      );
      if (scheduleIds.length > 0) {
        await Promise.all(
          scheduleIds.map((scheduleId) =>
            deleteDoc(doc(db, 'shared_schedules', scheduleId)).catch(() => {
              // Shared schedule may already have expired or been deleted
            }),
          ),
        );
      }

      const docRefsToDelete: DocumentReference[] = devicesSnap.docs.map((entry) => entry.ref);
      for (const sub of DELETABLE_USER_SUBCOLLECTIONS) {
        if (sub === 'devices') continue;
        const snap = await getDocs(collection(db, 'users', uid, sub));
        for (const entry of snap.docs) {
          docRefsToDelete.push(entry.ref);
        }
      }
      docRefsToDelete.push(doc(db, 'users', uid));

      for (const chunk of chunkItems(docRefsToDelete)) {
        const batch = writeBatch(db);
        for (const ref of chunk) {
          batch.delete(ref);
        }
        await batch.commit();
      }
    }

    try {
      await deleteUser(currentUser);
    } catch (deleteErr) {
      const deleteCode =
        typeof deleteErr === 'object' && deleteErr !== null && 'code' in deleteErr
          ? String((deleteErr as { code?: unknown }).code ?? '')
          : '';
      if (deleteCode === 'auth/requires-recent-login') {
        try {
          await reauthenticateCurrentUserWithGoogle(currentUser);
          await deleteUser(currentUser);
        } catch (retryErr) {
          const summary = formatFirebaseAuthError(retryErr);
          return {
            ok: false,
            cancelled: summary.cancelled,
            requiresRecentLogin: true,
            errorMessage: summary.cancelled
              ? 'Verification was cancelled. Please verify your Google account once more to finish deleting your login.'
              : summary.description ||
                'For security, please verify your Google account and try deleting again.',
          };
        }
      } else {
        throw deleteErr;
      }
    }

    if (isNativeCapacitor()) {
      await FirebaseAuthentication.signOut().catch(() => {});
    }
    return { ok: true };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    if (code === 'auth/requires-recent-login') {
      return {
        ok: false,
        requiresRecentLogin: true,
        errorMessage:
          'For security, please verify your Google account and try deleting your account again.',
      };
    }
    return {
      ok: false,
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Unable to delete your account right now. Please try again later.',
    };
  }
}
