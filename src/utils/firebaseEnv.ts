/**
 * Pure, zero-dependency Firebase environment resolver shared by the Vite browser
 * client, Express server, and unit tests.
 *
 * Strategy:
 * - Development (AI Studio default): when no override env vars are set, use
 *   `firebase-applet-config.json` unchanged so AI Studio's bound dev database
 *   works with zero extra setup.
 * - Production (GitHub Actions / App Hosting / Cloud Run / `.env.production`):
 *   when `VITE_FIREBASE_PROJECT_ID` (client) or `FIREBASE_PROJECT_ID` (server)
 *   is set, switch cleanly to the target project without ever mixing dev and
 *   prod credentials.
 */

export interface FirebaseClientConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  databaseURL?: string;
  measurementId?: string;
  oAuthClientId?: string;
  recaptchaSiteKey?: string;
  recaptchaProvider?: string;
}

export interface FirebaseServerConfig {
  projectId: string;
  databaseId: string;
  isOverride: boolean;
}

export interface ResolvedFirebaseClientResult {
  config: FirebaseClientConfig;
  isOverride: boolean;
}

type EnvRecord = Readonly<Record<string, string | undefined>>;

function readTrimmed(env: EnvRecord, key: string): string {
  const val = env[key];
  return typeof val === 'string' ? val.trim() : '';
}

export function resolveFirebaseClientConfig(
  defaultConfig: FirebaseClientConfig,
  env: EnvRecord,
): ResolvedFirebaseClientResult {
  const overrideProjectId = readTrimmed(env, 'VITE_FIREBASE_PROJECT_ID');
  const overrideMeasurementId = readTrimmed(env, 'VITE_FIREBASE_MEASUREMENT_ID');
  const overrideRecaptchaSiteKey = readTrimmed(env, 'VITE_FIREBASE_RECAPTCHA_SITE_KEY');
  const overrideRecaptchaProvider = readTrimmed(env, 'VITE_FIREBASE_RECAPTCHA_PROVIDER');

  if (!overrideProjectId) {
    return {
      isOverride: false,
      config: {
        ...defaultConfig,
        firestoreDatabaseId: (defaultConfig.firestoreDatabaseId || '(default)').trim() || '(default)',
        measurementId: overrideMeasurementId || (defaultConfig.measurementId || '').trim(),
        recaptchaSiteKey: overrideRecaptchaSiteKey || (defaultConfig.recaptchaSiteKey || '').trim(),
        recaptchaProvider:
          overrideRecaptchaProvider || (defaultConfig.recaptchaProvider || '').trim(),
      },
    };
  }

  const apiKey = readTrimmed(env, 'VITE_FIREBASE_API_KEY');
  const authDomain = readTrimmed(env, 'VITE_FIREBASE_AUTH_DOMAIN');
  const appId = readTrimmed(env, 'VITE_FIREBASE_APP_ID');

  const missing: string[] = [];
  if (!apiKey) missing.push('VITE_FIREBASE_API_KEY');
  if (!authDomain) missing.push('VITE_FIREBASE_AUTH_DOMAIN');
  if (!appId) missing.push('VITE_FIREBASE_APP_ID');

  if (missing.length > 0) {
    throw new Error(
      `Incomplete Firebase override for project "${overrideProjectId}". Missing required env vars: ${missing.join(', ')}`,
    );
  }

  const firestoreDatabaseId = readTrimmed(env, 'VITE_FIREBASE_DATABASE_ID') || '(default)';
  const storageBucket = readTrimmed(env, 'VITE_FIREBASE_STORAGE_BUCKET');
  const messagingSenderId = readTrimmed(env, 'VITE_FIREBASE_MESSAGING_SENDER_ID');
  const databaseURL = readTrimmed(env, 'VITE_FIREBASE_DATABASE_URL');

  const config: FirebaseClientConfig = {
    projectId: overrideProjectId,
    apiKey,
    authDomain,
    appId,
    firestoreDatabaseId,
    ...(storageBucket ? { storageBucket } : {}),
    ...(messagingSenderId ? { messagingSenderId } : {}),
    ...(databaseURL ? { databaseURL } : {}),
    measurementId: overrideMeasurementId,
    recaptchaSiteKey: overrideRecaptchaSiteKey,
    recaptchaProvider: overrideRecaptchaProvider,
  };

  return {
    isOverride: true,
    config,
  };
}

export function resolveFirebaseServerConfig(
  defaultConfig: Pick<FirebaseClientConfig, 'projectId' | 'firestoreDatabaseId'>,
  env: EnvRecord,
): FirebaseServerConfig {
  const envProjectId =
    readTrimmed(env, 'FIREBASE_PROJECT_ID') || readTrimmed(env, 'VITE_FIREBASE_PROJECT_ID');
  const envDatabaseId =
    readTrimmed(env, 'FIREBASE_DATABASE_ID') || readTrimmed(env, 'VITE_FIREBASE_DATABASE_ID');

  if (envProjectId) {
    return {
      projectId: envProjectId,
      databaseId: envDatabaseId || '(default)',
      isOverride: true,
    };
  }

  const fallbackProjectId = (defaultConfig.projectId || '').trim();
  if (!fallbackProjectId) {
    throw new Error('Firebase projectId is missing in firebase-applet-config.json');
  }

  return {
    projectId: fallbackProjectId,
    databaseId: envDatabaseId || (defaultConfig.firestoreDatabaseId || '(default)').trim() || '(default)',
    isOverride: false,
  };
}
