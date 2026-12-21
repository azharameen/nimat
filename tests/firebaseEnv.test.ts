import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatAppIdSuffix,
  resolveFirebaseClientConfig,
  resolveFirebaseServerConfig,
  type FirebaseClientConfig,
} from '../src/utils/firebaseEnv.ts';

const DEV_CONFIG: FirebaseClientConfig = {
  projectId: 'nimat-ai',
  appId: '1:678270213339:web:771274e4af578200a740fe',
  apiKey: 'nimat-shared-api-key',
  authDomain: 'nimat-ai.firebaseapp.com',
  firestoreDatabaseId: 'ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438',
  storageBucket: 'nimat-ai.appspot.com',
  messagingSenderId: '678270213339',
  measurementId: '',
  oAuthClientId: '678270213339-oauth.apps.googleusercontent.com',
  recaptchaSiteKey: '',
};

test('firebaseEnv: uses default AI Studio dev app and dev DB when no override is set', () => {
  const result = resolveFirebaseClientConfig(DEV_CONFIG, {});
  assert.equal(result.isOverride, false);
  assert.equal(result.environment, 'development');
  assert.equal(result.appIdSuffix, '…a740fe');
  assert.equal(result.config.projectId, 'nimat-ai');
  assert.equal(
    result.config.firestoreDatabaseId,
    'ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438',
  );
  assert.equal(result.config.appId, '1:678270213339:web:771274e4af578200a740fe');

  const withAnalytics = resolveFirebaseClientConfig(DEV_CONFIG, {
    VITE_FIREBASE_MEASUREMENT_ID: 'G-DEV123',
    VITE_FIREBASE_RECAPTCHA_PROVIDER: 'v3',
  });
  assert.equal(withAnalytics.isOverride, false);
  assert.equal(withAnalytics.config.measurementId, 'G-DEV123');
  assert.equal(withAnalytics.config.recaptchaProvider, 'v3');
});

test('firebaseEnv: switches same-project nimat-ai cleanly to nimat-web and (default) prod DB', () => {
  const result = resolveFirebaseClientConfig(DEV_CONFIG, {
    VITE_FIREBASE_APP_ENV: 'production',
    VITE_FIREBASE_PROJECT_ID: 'nimat-ai',
    VITE_FIREBASE_APP_ID: '1:678270213339:web:prod99999999999999abcd',
    VITE_FIREBASE_DATABASE_ID: '(default)',
  });

  assert.equal(result.isOverride, true);
  assert.equal(result.environment, 'production');
  assert.equal(result.appIdSuffix, '…99abcd');
  assert.equal(result.config.projectId, 'nimat-ai');
  assert.equal(result.config.appId, '1:678270213339:web:prod99999999999999abcd');
  assert.equal(result.config.firestoreDatabaseId, '(default)');
  assert.equal(result.config.apiKey, 'nimat-shared-api-key');
  assert.equal(result.config.authDomain, 'nimat-ai.firebaseapp.com');
});

test('firebaseEnv: rejects explicit production override missing nimat-web VITE_FIREBASE_APP_ID', () => {
  assert.throws(
    () =>
      resolveFirebaseClientConfig(DEV_CONFIG, {
        VITE_FIREBASE_APP_ENV: 'production',
      }),
    /VITE_FIREBASE_APP_ID/,
  );

  // Standalone VITE_FIREBASE_DATABASE_ID=(default) without explicit production mode
  // must not crash dev previews; it switches DB cleanly and flags environment accurately.
  const dbOnly = resolveFirebaseClientConfig(DEV_CONFIG, {
    VITE_FIREBASE_DATABASE_ID: '(default)',
  });
  assert.equal(dbOnly.isOverride, true);
  assert.equal(dbOnly.environment, 'production');
  assert.equal(dbOnly.config.firestoreDatabaseId, '(default)');
  assert.equal(dbOnly.config.appId, DEV_CONFIG.appId);
});

test('firebaseEnv: switches cleanly to cross-project override without leaking dev values', () => {
  const result = resolveFirebaseClientConfig(DEV_CONFIG, {
    VITE_FIREBASE_PROJECT_ID: 'other-firebase-project',
    VITE_FIREBASE_API_KEY: 'other-api-key',
    VITE_FIREBASE_AUTH_DOMAIN: 'other-firebase-project.firebaseapp.com',
    VITE_FIREBASE_APP_ID: '1:222:web:other',
    VITE_FIREBASE_MEASUREMENT_ID: 'G-OTHER999',
  });

  assert.equal(result.isOverride, true);
  assert.equal(result.environment, 'production');
  assert.equal(result.config.projectId, 'other-firebase-project');
  assert.equal(result.config.apiKey, 'other-api-key');
  assert.equal(result.config.authDomain, 'other-firebase-project.firebaseapp.com');
  assert.equal(result.config.appId, '1:222:web:other');
  assert.equal(result.config.firestoreDatabaseId, '(default)');
  assert.equal(result.config.measurementId, 'G-OTHER999');
  assert.equal(result.config.storageBucket, undefined);
  assert.equal(result.config.oAuthClientId, undefined);
});

test('firebaseEnv: rejects partial cross-project client override to prevent mixing keys', () => {
  assert.throws(
    () =>
      resolveFirebaseClientConfig(DEV_CONFIG, {
        VITE_FIREBASE_PROJECT_ID: 'other-firebase-project',
        VITE_FIREBASE_API_KEY: 'other-api-key',
      }),
    /VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_APP_ID/,
  );
});

test('firebaseEnv: server resolver handles dev default, same-project prod DB, and cross-project override', () => {
  const dev = resolveFirebaseServerConfig(DEV_CONFIG, {});
  assert.deepEqual(dev, {
    projectId: 'nimat-ai',
    databaseId: 'ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438',
    environment: 'development',
    isOverride: false,
  });

  const prodSameProject = resolveFirebaseServerConfig(DEV_CONFIG, {
    FIREBASE_APP_ENV: 'production',
    FIREBASE_PROJECT_ID: 'nimat-ai',
  });
  assert.deepEqual(prodSameProject, {
    projectId: 'nimat-ai',
    databaseId: '(default)',
    environment: 'production',
    isOverride: true,
  });

  const prodViaDatabase = resolveFirebaseServerConfig(DEV_CONFIG, {
    FIREBASE_DATABASE_ID: '(default)',
  });
  assert.deepEqual(prodViaDatabase, {
    projectId: 'nimat-ai',
    databaseId: '(default)',
    environment: 'production',
    isOverride: true,
  });

  const crossProject = resolveFirebaseServerConfig(DEV_CONFIG, {
    FIREBASE_PROJECT_ID: 'other-firebase-project',
    FIREBASE_DATABASE_ID: 'custom-prod-db',
    VITE_FIREBASE_PROJECT_ID: 'ignored-when-server-var-set',
  });
  assert.deepEqual(crossProject, {
    projectId: 'other-firebase-project',
    databaseId: 'custom-prod-db',
    environment: 'development',
    isOverride: true,
  });

  assert.equal(formatAppIdSuffix('1:678270213339:web:771274e4af578200a740fe'), '…a740fe');
  assert.equal(formatAppIdSuffix('short'), 'short');
  assert.equal(formatAppIdSuffix(''), '');
});
