import test from 'node:test';
import assert from 'node:assert/strict';
import { base64UrlToBuffer } from '../server/auth/firebaseTokenVerifier.ts';
import {
  decodeFirestoreDocument,
  decodeFirestoreValue,
  summarizeFirestoreRestError,
} from '../server/entitlements/firestoreRestAdapter.ts';

test('base64UrlToBuffer decodes unpadded URL-safe JWT segments accurately', () => {
  const payload = JSON.stringify({ sub: 'user_123', email_verified: true });
  const encoded = Buffer.from(payload, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  assert.equal(base64UrlToBuffer(encoded).toString('utf8'), payload);
});

test('decodeFirestoreValue and decodeFirestoreDocument convert REST wire types recursively', () => {
  assert.equal(decodeFirestoreValue(undefined), null);
  assert.equal(decodeFirestoreValue({ nullValue: null }), null);
  assert.equal(decodeFirestoreValue({ booleanValue: true }), true);
  assert.equal(decodeFirestoreValue({ integerValue: '42' }), 42);
  assert.equal(decodeFirestoreValue({ doubleValue: 3.14 }), 3.14);
  assert.equal(decodeFirestoreValue({ stringValue: 'mushaf' }), 'mushaf');
  assert.equal(decodeFirestoreValue({ timestampValue: '2026-12-22T00:00:00Z' }), '2026-12-22T00:00:00Z');

  const doc = decodeFirestoreDocument({
    fields: {
      theme: { stringValue: 'night' },
      streak: { integerValue: '7' },
      addons: {
        arrayValue: {
          values: [{ stringValue: 'voice_coach' }, { stringValue: 'deep_scholar' }],
        },
      },
      meta: {
        mapValue: {
          fields: {
            active: { booleanValue: true },
            score: { doubleValue: 9.5 },
          },
        },
      },
    },
  });

  assert.deepEqual(doc, {
    theme: 'night',
    streak: 7,
    addons: ['voice_coach', 'deep_scholar'],
    meta: { active: true, score: 9.5 },
  });
});

test('summarizeFirestoreRestError extracts JSON status/message and collapses raw text safely', () => {
  assert.equal(
    summarizeFirestoreRestError(
      403,
      JSON.stringify({ error: { status: 'PERMISSION_DENIED', message: 'Missing  permissions.' } }),
    ),
    'HTTP 403 PERMISSION_DENIED: Missing permissions.',
  );
  assert.equal(summarizeFirestoreRestError(500, '  Bad\n  Gateway  '), 'HTTP 500 Bad Gateway');
  assert.equal(summarizeFirestoreRestError(502, '   '), 'HTTP 502');
});
