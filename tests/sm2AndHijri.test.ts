import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createInitialHifzCard,
  formatNextReviewLabel,
  reviewHifzCard,
} from '../src/services/sm2';
import { clampHijriOffset, getHijriDate, getHijriMonthCalendar } from '../src/services/hijriCalendar';
import {
  buildAttemptPlan,
  DEFAULT_FALLBACK_MODEL,
  DEFAULT_PRIMARY_MODEL,
  extractErrorStatus,
  isRetryableGeminiError,
  resolveThinkingLevelForModel,
  sanitizeGeminiModel,
  summarizeUpstreamError,
} from '../server/ai/geminiHelpers';
import { ThinkingLevel } from '@google/genai';

test('SM-2 scheduler: initial card defaults, intervals, ease bounds, and 10m retry on Again', () => {
  const base = createInitialHifzCard({
    id: 'c1',
    type: 'quran',
    referenceKey: '1:1',
    title: 'Al-Fatihah 1',
    arabic: 'بِسْمِ اللَّهِ',
    translation: 'In the name of Allah',
  });
  assert.equal(base.easeFactor, 2.5);
  assert.equal(base.intervalDays, 0);
  assert.equal(base.repetitions, 0);
  assert.equal(base.masteryPercent, 10);

  // First Good -> 1 day
  const r1 = reviewHifzCard(base, 4);
  assert.equal(r1.repetitions, 1);
  assert.equal(r1.intervalDays, 1);
  assert.ok(r1.masteryPercent > base.masteryPercent);

  // Second Good -> 6 days
  const r2 = reviewHifzCard(r1, 4);
  assert.equal(r2.repetitions, 2);
  assert.equal(r2.intervalDays, 6);

  // Third Easy -> multiplied interval, increased ease factor (clamped <= 5.0)
  const r3 = reviewHifzCard(r2, 5);
  assert.equal(r3.repetitions, 3);
  assert.ok(r3.intervalDays > 6);
  assert.ok(r3.easeFactor >= r2.easeFactor && r3.easeFactor <= 5.0);

  // Again (quality 1) resets repetitions, lowers mastery floor >= 15, schedules ~10m out
  const beforeAgain = Date.now();
  const again = reviewHifzCard(r3, 1);
  assert.equal(again.repetitions, 0);
  assert.equal(again.intervalDays, 1);
  assert.ok(again.masteryPercent >= 15);
  assert.ok(again.easeFactor >= 1.3);
  const deltaMin = (again.nextReviewAt - beforeAgain) / 60_000;
  assert.ok(deltaMin >= 9.5 && deltaMin <= 10.5);
});

test('SM-2 formatNextReviewLabel covers due now, minutes, hours, and days', () => {
  const now = 1_700_000_000_000;
  assert.equal(formatNextReviewLabel(now - 1000, now), 'Due now');
  assert.equal(formatNextReviewLabel(now + 10 * 60_000, now), 'In 10m');
  assert.equal(formatNextReviewLabel(now + 3 * 3_600_000, now), 'In 3h');
  assert.equal(formatNextReviewLabel(now + 5 * 86_400_000, now), 'In 5d');
});

test('Hijri calendar: offset clamping, valid day range, and month grid bounds', () => {
  assert.equal(clampHijriOffset(-10), -2);
  assert.equal(clampHijriOffset(10), 2);
  assert.equal(clampHijriOffset(1.4), 1);

  const sample = new Date('2026-03-15T12:00:00Z');
  const info = getHijriDate(sample, 'Asia/Riyadh', 0);
  assert.ok(info.day >= 1 && info.day <= 30);
  assert.ok(info.month >= 1 && info.month <= 12);
  assert.ok(info.year >= 1440);

  const cal = getHijriMonthCalendar(info.year, info.month, 0);
  assert.ok(cal.days.length === 29 || cal.days.length === 30);
  assert.ok(cal.leadingBlanks >= 0 && cal.leadingBlanks <= 6);
});

test('server/ai/geminiHelpers: sanitizes models, promotes Gemini 4 thinking, and dedupes plans', () => {
  assert.equal(sanitizeGeminiModel('gemini-1.5-flash', DEFAULT_PRIMARY_MODEL), DEFAULT_PRIMARY_MODEL);
  assert.equal(sanitizeGeminiModel('gemini-2.0-pro', DEFAULT_PRIMARY_MODEL), DEFAULT_PRIMARY_MODEL);
  assert.equal(sanitizeGeminiModel('invalid model!', DEFAULT_PRIMARY_MODEL), DEFAULT_PRIMARY_MODEL);
  assert.equal(sanitizeGeminiModel('gemini-3.5-flash-lite', DEFAULT_FALLBACK_MODEL), 'gemini-3.5-flash-lite');

  assert.equal(resolveThinkingLevelForModel('gemini-4-hydrogen', 'MINIMAL'), ThinkingLevel.LOW);
  assert.equal(resolveThinkingLevelForModel('gemini-3.5-flash-lite', undefined), ThinkingLevel.MINIMAL);
  assert.equal(resolveThinkingLevelForModel('gemini-3.5-flash-lite', 'HIGH'), ThinkingLevel.HIGH);

  const plan = buildAttemptPlan('gemini-3.5-flash-lite', 'MINIMAL', 'gemini-4-hydrogen');
  assert.equal(plan[0].model, 'gemini-3.5-flash-lite');
  assert.equal(plan[1].model, 'gemini-4-hydrogen');
  assert.equal(plan[1].thinkingLevel, ThinkingLevel.LOW);
  // Deduplicated keys
  const keys = plan.map((p) => `${p.model}:${p.thinkingLevel ?? 'default'}`);
  assert.equal(new Set(keys).size, keys.length);
});

test('server/ai/geminiHelpers: error status extraction, summarization, and retryability', () => {
  assert.equal(extractErrorStatus({ status: 429 }), 429);
  assert.equal(extractErrorStatus({ code: 503 }), 503);
  assert.equal(extractErrorStatus(new Error('nope')), undefined);

  assert.equal(
    summarizeUpstreamError(
      new Error(JSON.stringify({ error: { code: 503, status: 'UNAVAILABLE', message: 'busy  now' } })),
    ),
    '503 UNAVAILABLE busy now',
  );
  assert.equal(isRetryableGeminiError({ status: 429 }), true);
  assert.equal(isRetryableGeminiError(new Error('REQUEST_TIMEOUT')), true);
  assert.equal(isRetryableGeminiError(new Error('SyntaxError: bad json')), false);
});
