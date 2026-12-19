import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveFirebaseClientConfig,
  resolveFirebaseServerConfig,
  type FirebaseClientConfig,
} from '../src/utils/firebaseEnv.ts';

const DEV_CONFIG: FirebaseClientConfig = {
  projectId: 'dev-project-id',
  appId: '1:111:web:dev',
  apiKey: 'dev-api-key',
  authDomain: 'dev-project-id.firebaseapp.com',
  firestoreDatabaseId: 'ai-studio-dev-db',
  storageBucket: 'dev-project-id.firebasestorage.app',
  messagingSenderId: '111',
  measurementId: '',
  oAuthClientId: 'dev-oauth.apps.googleusercontent.com',
  recaptchaSiteKey: '',
};

test('firebaseEnv: uses default dev config when no project override is set', () => {
  const result = resolveFirebaseClientConfig(DEV_CONFIG, {});
  assert.equal(result.isOverride, false);
  assert.equal(result.config.projectId, 'dev-project-id');
  assert.equal(result.config.firestoreDatabaseId, 'ai-studio-dev-db');
  assert.equal(result.config.apiKey, 'dev-api-key');

  const withAnalytics = resolveFirebaseClientConfig(DEV_CONFIG, {
    VITE_FIREBASE_MEASUREMENT_ID: 'G-DEV123',
    VITE_FIREBASE_RECAPTCHA_PROVIDER: 'v3',
  });
  assert.equal(withAnalytics.isOverride, false);
  assert.equal(withAnalytics.config.measurementId, 'G-DEV123');
  assert.equal(withAnalytics.config.recaptchaProvider, 'v3');
});

test('firebaseEnv: switches cleanly to prod override without leaking dev values', () => {
  const result = resolveFirebaseClientConfig(DEV_CONFIG, {
    VITE_FIREBASE_PROJECT_ID: 'nimat-ai',
    VITE_FIREBASE_API_KEY: 'prod-api-key',
    VITE_FIREBASE_AUTH_DOMAIN: 'nimat-ai.firebaseapp.com',
    VITE_FIREBASE_APP_ID: '1:222:web:prod',
    VITE_FIREBASE_MEASUREMENT_ID: 'G-PROD999',
  });

  assert.equal(result.isOverride, true);
  assert.equal(result.config.projectId, 'nimat-ai');
  assert.equal(result.config.apiKey, 'prod-api-key');
  assert.equal(result.config.authDomain, 'nimat-ai.firebaseapp.com');
  assert.equal(result.config.appId, '1:222:web:prod');
  assert.equal(result.config.firestoreDatabaseId, '(default)');
  assert.equal(result.config.measurementId, 'G-PROD999');
  assert.equal(result.config.storageBucket, undefined);
  assert.equal(result.config.oAuthClientId, undefined);
});

test('firebaseEnv: rejects partial client override to prevent mixing dev and prod keys', () => {
  assert.throws(
    () =>
      resolveFirebaseClientConfig(DEV_CONFIG, {
        VITE_FIREBASE_PROJECT_ID: 'nimat-ai',
        VITE_FIREBASE_API_KEY: 'prod-api-key',
      }),
    /VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_APP_ID/,
  );
});

test('firebaseEnv: server resolver defaults to dev DB, overrides safely to (default), and respects explicit DB ID', () => {
  const dev = resolveFirebaseServerConfig(DEV_CONFIG, {});
  assert.deepEqual(dev, {
    projectId: 'dev-project-id',
    databaseId: 'ai-studio-dev-db',
    isOverride: false,
  });

  const prodViaVite = resolveFirebaseServerConfig(DEV_CONFIG, {
    VITE_FIREBASE_PROJECT_ID: 'nimat-ai',
  });
  assert.deepEqual(prodViaVite, {
    projectId: 'nimat-ai',
    databaseId: '(default)',
    isOverride: true,
  });

  const prodExplicit = resolveFirebaseServerConfig(DEV_CONFIG, {
    FIREBASE_PROJECT_ID: 'nimat-ai',
    FIREBASE_DATABASE_ID: 'custom-prod-db',
    VITE_FIREBASE_PROJECT_ID: 'ignored-when-server-var-set',
  });
  assert.deepEqual(prodExplicit, {
    projectId: 'nimat-ai',
    databaseId: 'custom-prod-db',
    isOverride: true,
  });
});
