import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  chunkItems,
  collectDeletableScheduleIds,
  FIRESTORE_DELETE_BATCH_LIMIT,
  isAccountDeletionIntentUrl,
  isRecentSignInFresh,
  RECENT_LOGIN_MAX_AGE_MS,
} from '../src/utils/accountDeletionHelpers';
import { buildUrlForAppTab, resolveLegacyRoute } from '../src/utils/navigationRoutes';

test('isRecentSignInFresh enforces 4-minute threshold before destructive cloud deletion', () => {
  const now = Date.UTC(2026, 11, 30, 12, 0, 0);
  assert.equal(isRecentSignInFresh(new Date(now - 60_000).toISOString(), now), true);
  assert.equal(
    isRecentSignInFresh(new Date(now - RECENT_LOGIN_MAX_AGE_MS).toISOString(), now),
    false,
  );
  assert.equal(isRecentSignInFresh(new Date(now - 10 * 60_000).toISOString(), now), false);
  assert.equal(isRecentSignInFresh(new Date(now + 10_000).toISOString(), now), false);
  assert.equal(isRecentSignInFresh('', now), false);
  assert.equal(isRecentSignInFresh(null, now), false);
  assert.equal(isRecentSignInFresh('not-a-date', now), false);
});

test('collectDeletableScheduleIds extracts unique safe Firestore IDs from linked devices', () => {
  const ids = collectDeletableScheduleIds([
    { scheduleId: 'sched_1' },
    { scheduleId: ' sched_2 ' },
    { scheduleId: 'sched_1' },
    { scheduleId: 'bad/id' },
    { scheduleId: '' },
    { scheduleId: 123 },
    {},
  ]);
  assert.deepEqual(ids, ['sched_1', 'sched_2']);
});

test('chunkItems splits large document lists safely within Firestore batch limits', () => {
  assert.deepEqual(chunkItems([]), []);
  const items = Array.from({ length: FIRESTORE_DELETE_BATCH_LIMIT + 15 }, (_, i) => i);
  const chunks = chunkItems(items);
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].length, FIRESTORE_DELETE_BATCH_LIMIT);
  assert.equal(chunks[1].length, 15);
});

test('account-deletion URL intent parses both ?action=delete-account and ?tab=delete-account and cleans URL', () => {
  assert.equal(isAccountDeletionIntentUrl('?tab=settings&action=delete-account'), true);
  assert.equal(isAccountDeletionIntentUrl('?tab=delete-account'), true);
  assert.equal(isAccountDeletionIntentUrl('?tab=settings'), false);

  const resolved = resolveLegacyRoute('delete-account');
  assert.equal(resolved?.tab, 'settings');
  assert.equal(resolved?.pillar, 'settings');

  const cleanedUrl = buildUrlForAppTab(
    '/',
    '?tab=settings&action=delete-account',
    '',
    'settings',
  );
  assert.equal(cleanedUrl, '/?tab=settings');
});
