/**
 * Pure, zero-dependency Firebase environment resolver shared by the Vite browser
 * client, Express server, mobile build script, and unit tests.
 *
 * Single-project architecture (`nimat-ai`):
 * - Development (AI Studio default): uses `firebase-applet-config.json`
 *   unchanged (AI Studio dev web app + dev Firestore database).
 * - Production (`nimat-web` on Firebase App Hosting / Android release):
 *   switches cleanly to the production web app ID and `(default)` Standard
 *   database via explicit env vars—failing fast if required production
 *   overrides are incomplete so dev and prod never cross-wire silently.
 * - Cross-project override: still supported cleanly (never mixing keys).
 */

export type FirebaseEnvironmentName = 'development' | 'production';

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
  environment: FirebaseEnvironmentName;
  isOverride: boolean;
}

export interface ResolvedFirebaseClientResult {
  config: FirebaseClientConfig;
  environment: FirebaseEnvironmentName;
  appIdSuffix: string;
  isOverride: boolean;
}

type EnvRecord = Readonly<Record<string, string | undefined>>;

function readTrimmed(env: EnvRecord, key: string): string {
  const val = env[key];
  return typeof val === 'string' ? val.trim() : '';
}

function parseEnvironmentName(raw: string): FirebaseEnvironmentName | '' {
  const normalized = raw.toLowerCase();
  if (normalized === 'production' || normalized === 'prod') return 'production';
  if (normalized === 'development' || normalized === 'dev') return 'development';
  return '';
}

export function formatAppIdSuffix(appId: string): string {
  const trimmed = (appId || '').trim();
  if (!trimmed) return '';
  if (trimmed.length <= 6) return trimmed;
  return `…${trimmed.slice(-6)}`;
}

export function resolveFirebaseClientConfig(
  defaultConfig: FirebaseClientConfig,
  env: EnvRecord,
): ResolvedFirebaseClientResult {
  const defaultProjectId = (defaultConfig.projectId || '').trim();
  const defaultDatabaseId = (defaultConfig.firestoreDatabaseId || '(default)').trim() || '(default)';
  const defaultAppId = (defaultConfig.appId || '').trim();

  const overrideEnv = parseEnvironmentName(readTrimmed(env, 'VITE_FIREBASE_APP_ENV'));
  const overrideProjectId = readTrimmed(env, 'VITE_FIREBASE_PROJECT_ID');
  const overrideAppId = readTrimmed(env, 'VITE_FIREBASE_APP_ID');
  const overrideDatabaseId = readTrimmed(env, 'VITE_FIREBASE_DATABASE_ID');
  const overrideApiKey = readTrimmed(env, 'VITE_FIREBASE_API_KEY');
  const overrideAuthDomain = readTrimmed(env, 'VITE_FIREBASE_AUTH_DOMAIN');
  const overrideStorageBucket = readTrimmed(env, 'VITE_FIREBASE_STORAGE_BUCKET');
  const overrideMessagingSenderId = readTrimmed(env, 'VITE_FIREBASE_MESSAGING_SENDER_ID');
  const overrideDatabaseUrl = readTrimmed(env, 'VITE_FIREBASE_DATABASE_URL');
  const overrideMeasurementId = readTrimmed(env, 'VITE_FIREBASE_MEASUREMENT_ID');
  const overrideRecaptchaSiteKey = readTrimmed(env, 'VITE_FIREBASE_RECAPTCHA_SITE_KEY');
  const overrideRecaptchaProvider = readTrimmed(env, 'VITE_FIREBASE_RECAPTCHA_PROVIDER');

  const isCrossProjectOverride =
    Boolean(overrideProjectId) && overrideProjectId !== defaultProjectId;

  // Case 1: Switching to a completely different Firebase project (never mix dev/prod credentials)
  if (isCrossProjectOverride) {
    const missing: string[] = [];
    if (!overrideApiKey) missing.push('VITE_FIREBASE_API_KEY');
    if (!overrideAuthDomain) missing.push('VITE_FIREBASE_AUTH_DOMAIN');
    if (!overrideAppId) missing.push('VITE_FIREBASE_APP_ID');

    if (missing.length > 0) {
      throw new Error(
        `Incomplete Firebase override for project "${overrideProjectId}". Missing required env vars: ${missing.join(', ')}`,
      );
    }

    const firestoreDatabaseId = overrideDatabaseId || '(default)';
    const config: FirebaseClientConfig = {
      projectId: overrideProjectId,
      apiKey: overrideApiKey,
      authDomain: overrideAuthDomain,
      appId: overrideAppId,
      firestoreDatabaseId,
      ...(overrideStorageBucket ? { storageBucket: overrideStorageBucket } : {}),
      ...(overrideMessagingSenderId ? { messagingSenderId: overrideMessagingSenderId } : {}),
      ...(overrideDatabaseUrl ? { databaseURL: overrideDatabaseUrl } : {}),
      measurementId: overrideMeasurementId,
      recaptchaSiteKey: overrideRecaptchaSiteKey,
      recaptchaProvider: overrideRecaptchaProvider,
    };

    return {
      isOverride: true,
      environment: overrideEnv || 'production',
      appIdSuffix: formatAppIdSuffix(config.appId),
      config,
    };
  }

  // Case 2: Same-project dual-app / dual-DB override (e.g. nimat-web + (default) inside nimat-ai)
  const hasAppIdOverride = Boolean(overrideAppId) && overrideAppId !== defaultAppId;
  const hasDatabaseOverride =
    Boolean(overrideDatabaseId) && overrideDatabaseId !== defaultDatabaseId;
  const targetsProduction = overrideEnv === 'production' || overrideDatabaseId === '(default)';
  const hasSameProjectOverride =
    targetsProduction ||
    hasAppIdOverride ||
    hasDatabaseOverride ||
    Boolean(overrideApiKey) ||
    Boolean(overrideAuthDomain);

  if (hasSameProjectOverride) {
    // Prevent production web/DB builds from silently reusing the AI Studio dev web app ID
    if (targetsProduction && !overrideAppId) {
      throw new Error(
        `Incomplete Firebase production override for project "${defaultProjectId}". Set VITE_FIREBASE_APP_ID (your nimat-web Web App ID) when targeting production or the "(default)" database.`,
      );
    }

    const firestoreDatabaseId =
      overrideDatabaseId || (overrideEnv === 'production' ? '(default)' : defaultDatabaseId);
    const appId = overrideAppId || defaultAppId;
    const environment: FirebaseEnvironmentName =
      overrideEnv || (firestoreDatabaseId === '(default)' ? 'production' : 'development');

    const config: FirebaseClientConfig = {
      ...defaultConfig,
      projectId: defaultProjectId,
      appId,
      apiKey: overrideApiKey || defaultConfig.apiKey,
      authDomain: overrideAuthDomain || defaultConfig.authDomain,
      firestoreDatabaseId,
      ...(overrideStorageBucket ? { storageBucket: overrideStorageBucket } : {}),
      ...(overrideMessagingSenderId ? { messagingSenderId: overrideMessagingSenderId } : {}),
      ...(overrideDatabaseUrl ? { databaseURL: overrideDatabaseUrl } : {}),
      measurementId: overrideMeasurementId || (defaultConfig.measurementId || '').trim(),
      recaptchaSiteKey: overrideRecaptchaSiteKey || (defaultConfig.recaptchaSiteKey || '').trim(),
      recaptchaProvider: overrideRecaptchaProvider || (defaultConfig.recaptchaProvider || '').trim(),
    };

    return {
      isOverride: true,
      environment,
      appIdSuffix: formatAppIdSuffix(config.appId),
      config,
    };
  }

  // Case 3: AI Studio / local development default
  const config: FirebaseClientConfig = {
    ...defaultConfig,
    projectId: defaultProjectId,
    firestoreDatabaseId: defaultDatabaseId,
    measurementId: overrideMeasurementId || (defaultConfig.measurementId || '').trim(),
    recaptchaSiteKey: overrideRecaptchaSiteKey || (defaultConfig.recaptchaSiteKey || '').trim(),
    recaptchaProvider: overrideRecaptchaProvider || (defaultConfig.recaptchaProvider || '').trim(),
  };

  return {
    isOverride: false,
    environment: overrideEnv || (defaultDatabaseId === '(default)' ? 'production' : 'development'),
    appIdSuffix: formatAppIdSuffix(config.appId),
    config,
  };
}

export function resolveFirebaseServerConfig(
  defaultConfig: Pick<FirebaseClientConfig, 'projectId' | 'firestoreDatabaseId'>,
  env: EnvRecord,
): FirebaseServerConfig {
  const fallbackProjectId = (defaultConfig.projectId || '').trim();
  if (!fallbackProjectId) {
    throw new Error('Firebase projectId is missing in firebase-applet-config.json');
  }
  const fallbackDatabaseId =
    (defaultConfig.firestoreDatabaseId || '(default)').trim() || '(default)';

  const envAppEnv = parseEnvironmentName(
    readTrimmed(env, 'FIREBASE_APP_ENV') || readTrimmed(env, 'VITE_FIREBASE_APP_ENV'),
  );
  const envProjectId =
    readTrimmed(env, 'FIREBASE_PROJECT_ID') || readTrimmed(env, 'VITE_FIREBASE_PROJECT_ID');
  const envDatabaseId =
    readTrimmed(env, 'FIREBASE_DATABASE_ID') || readTrimmed(env, 'VITE_FIREBASE_DATABASE_ID');

  const projectId = envProjectId || fallbackProjectId;
  const isCrossProject = Boolean(envProjectId) && envProjectId !== fallbackProjectId;
  const databaseId =
    envDatabaseId ||
    (isCrossProject || envAppEnv === 'production' ? '(default)' : fallbackDatabaseId);

  const isOverride =
    isCrossProject ||
    (Boolean(envDatabaseId) && databaseId !== fallbackDatabaseId) ||
    envAppEnv === 'production';

  const environment: FirebaseEnvironmentName =
    envAppEnv || (databaseId === '(default)' ? 'production' : 'development');

  return {
    projectId,
    databaseId,
    environment,
    isOverride,
  };
}
