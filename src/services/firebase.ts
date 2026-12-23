import { initializeApp } from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  type AppCheck,
} from 'firebase/app-check';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { isNativeCapacitor, isTauriDesktop } from './nativePlatform';
import {
  doc,
  enableNetwork,
  getDocFromServer,
  initializeFirestore,
} from 'firebase/firestore';
import defaultFirebaseConfig from '../../firebase-applet-config.json';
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
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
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
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let firestoreDegraded = false;

export function isInternalAssertionFirestoreError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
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

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    rawMessage.includes('popup-closed-by-user') ||
    rawMessage.includes('12501') ||
    rawMessage.toLowerCase().includes('sign_in_cancelled') ||
    rawMessage.toLowerCase().includes('canceled') ||
    rawMessage.toLowerCase().includes('cancelled')
  ) {
    return {
      cancelled: true,
      code: code || 'auth/popup-closed-by-user',
      title: 'Sign-in cancelled',
      description: '',
    };
  }

  if (
    code === 'auth/missing-id-token' ||
    code === 'auth/native-config-error' ||
    rawMessage.includes('10:') ||
    rawMessage.includes('Developer Error 10') ||
    rawMessage.toLowerCase().includes('developer_error') ||
    rawMessage.toLowerCase().includes('developer error') ||
    rawMessage.toLowerCase().includes('sha-1')
  ) {
    return {
      cancelled: false,
      code: code || 'auth/native-config-error',
      title: 'Android Google Sign-In configuration mismatch',
      description:
        'Developer Error 10: Ensure the Android SHA-1 fingerprint (for both debug and release keystores) is registered in Firebase Console for package com.ibdalabs.nimat.',
    };
  }

  if (
    code === 'auth/no-credentials' ||
    rawMessage.toLowerCase().includes('no matching google account') ||
    rawMessage.toLowerCase().includes('no credential available') ||
    rawMessage.toLowerCase().includes('credential_not_available')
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

export async function signInWithGoogle() {
  ensureAppCheckInitialized();

  // Native Android / iOS: embedded WebViews block OAuth popups, so use native Google Sign-In
  if (isNativeCapacitor()) {
    try {
      // skipNativeAuth: true ensures Credential Manager passes the Google ID token to the
      // Firebase Web/JS SDK directly without failing on uninitialized native FirebaseApp layers.
      const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
      const resObj = result as {
        credential?: { idToken?: string };
        idToken?: string;
      };
      let idToken = resObj.credential?.idToken || resObj.idToken;
      if (!idToken) {
        try {
          const tokenRes = await FirebaseAuthentication.getIdToken();
          idToken = tokenRes.token;
        } catch (tokenErr) {
          console.warn('[Native Google Sign-In getIdToken fallback warning]:', tokenErr);
        }
      }

      if (!idToken) {
        const err = new Error('Native Google Sign-In did not return an ID token. Please verify Google Play Services and project configuration.');
        (err as { code?: string }).code = 'auth/missing-id-token';
        throw err;
      }

      const credential = GoogleAuthProvider.credential(idToken);
      return await signInWithCredential(auth, credential);
    } catch (nativeErr) {
      console.error('[Native Google Sign-In failed]:', nativeErr);
      const errObj = nativeErr as { message?: string; code?: string };
      const rawMsg = errObj?.message || String(nativeErr || '');
      const code = errObj?.code || '';

      if (
        code === 'SIGN_IN_CANCELED' ||
        rawMsg.includes('SIGN_IN_CANCELED') ||
        rawMsg.includes('Cancelled by user') ||
        rawMsg.includes('activity is cancelled') ||
        rawMsg.includes('16:') ||
        rawMsg.toLowerCase().includes('canceled') ||
        rawMsg.toLowerCase().includes('cancelled')
      ) {
        const cancelErr = new Error('Google Sign-In was cancelled.');
        (cancelErr as { code?: string }).code = 'auth/popup-closed-by-user';
        throw cancelErr;
      }

      if (
        rawMsg.includes('10:') ||
        rawMsg.includes('DEVELOPER_ERROR') ||
        rawMsg.includes('ApiException: 10') ||
        rawMsg.toLowerCase().includes('developer error')
      ) {
        const configErr = new Error(
          'Google Sign-In configuration mismatch (Developer Error 10). Ensure your Android debug/release SHA-1 fingerprint is registered in Firebase Console for package com.ibdalabs.nimat.'
        );
        (configErr as { code?: string }).code = 'auth/native-config-error';
        throw configErr;
      }

      if (
        code === 'CREDENTIAL_NOT_AVAILABLE' ||
        rawMsg.includes('CREDENTIAL_NOT_AVAILABLE') ||
        rawMsg.includes('No credential available') ||
        rawMsg.includes('Cannot find a matching credential')
      ) {
        const noCredErr = new Error(
          'No matching Google Account found on this device. Sign in to a Google account in Android device Settings and try again.'
        );
        (noCredErr as { code?: string }).code = 'auth/no-credentials';
        throw noCredErr;
      }

      // Do NOT fall through to web popup or redirect on native Capacitor!
      // In embedded Android WebViews, signInWithPopup is unsupported and forces an external browser window.
      const formattedErr = new Error(
        rawMsg ? `Native Google Sign-In: ${rawMsg}` : 'Native Google Sign-In failed on this device.'
      );
      (formattedErr as { code?: string }).code = code || 'auth/native-signin-failed';
      throw formattedErr;
    }
  }

  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    
    // In Tauri Desktop or Standalone PWAs, login redirect is unsupported in embedded webviews.
    // Throw a clear, actionable error instead of attempting unsupported redirect flows.
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      isTauriDesktop() ||
      isStandalonePwaContext()
    ) {
      const customErr = new Error(
        isTauriDesktop()
          ? 'Google Sign-In popup was blocked or is unsupported in this desktop window. Please ensure your domain is added to Authorized Domains in Firebase Console, or open the app in your standard web browser.'
          : 'Google Sign-In popup was blocked or is unsupported in this standalone app. Please allow popups or use your standard web browser.'
      );
      (customErr as { code?: string }).code = code || 'auth/popup-blocked';
      throw customErr;
    }

    throw err;
  }
}

export async function signOutUser() {
  if (isNativeCapacitor()) {
    await FirebaseAuthentication.signOut().catch(() => {
      // Continue clearing JS auth session even if native sign-out is a no-op
    });
  }
  return firebaseSignOut(auth);
}
