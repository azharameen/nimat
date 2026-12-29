import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCalendarMonthGrid,
  clampNumber,
  computePopoverPosition,
  formatIsoDate,
  formatTime24,
  formatTimeDisplay,
  from12HourParts,
  getContrastTextColor,
  getDecimalPrecision,
  isIsoDateInRange,
  isValidHexColor,
  normalizeHexColor,
  parseIsoDate,
  parseNumericInput,
  parseTime24,
  stepNumber,
  to12HourParts,
} from '../src/utils/formControls.ts';

test('getDecimalPrecision detects integer, decimal, and scientific steps', () => {
  assert.equal(getDecimalPrecision(1), 0);
  assert.equal(getDecimalPrecision(0.5), 1);
  assert.equal(getDecimalPrecision(0.05), 2);
  assert.equal(getDecimalPrecision(1e-4), 4);
  assert.equal(getDecimalPrecision(0), 0);
});

test('clampNumber and stepNumber respect bounds and avoid float drift', () => {
  assert.equal(clampNumber(15, 0, 10), 10);
  assert.equal(clampNumber(-3, 0, 10), 0);
  assert.equal(clampNumber(5, 0, 10), 5);
  assert.equal(stepNumber(0.1, 2, 0.1, 0, 1), 0.3);
  assert.equal(stepNumber(9, 5, 1, 0, 10), 10);
  assert.equal(stepNumber(1, -5, 1, 0, 10), 0);
});

test('parseNumericInput rejects partial/empty strings and parses valid numbers', () => {
  assert.equal(parseNumericInput(''), null);
  assert.equal(parseNumericInput('   '), null);
  assert.equal(parseNumericInput('-'), null);
  assert.equal(parseNumericInput('.'), null);
  assert.equal(parseNumericInput('-.'), null);
  assert.equal(parseNumericInput('abc'), null);
  assert.equal(parseNumericInput('42.5'), 42.5);
  assert.equal(parseNumericInput(' -7 '), -7);
});

test('ISO date formatting, parsing, and range validation', () => {
  const dt = parseIsoDate('2026-03-15');
  assert.ok(dt);
  assert.equal(formatIsoDate(dt), '2026-03-15');
  assert.equal(parseIsoDate('2026-02-30'), null);
  assert.equal(parseIsoDate('invalid'), null);
  assert.equal(parseIsoDate(null), null);

  assert.equal(isIsoDateInRange('2026-03-15', '2026-03-01', '2026-03-31'), true);
  assert.equal(isIsoDateInRange('2026-02-28', '2026-03-01', '2026-03-31'), false);
  assert.equal(isIsoDateInRange('2026-04-01', '2026-03-01', '2026-03-31'), false);
  assert.equal(isIsoDateInRange('bad-date', '2026-03-01', '2026-03-31'), false);
});

test('buildCalendarMonthGrid always returns 42 cells with today marked', () => {
  const grid = buildCalendarMonthGrid(2026, 2, '2026-03-15'); // March 2026
  assert.equal(grid.length, 42);
  const inMonth = grid.filter((c) => c.inCurrentMonth);
  assert.equal(inMonth.length, 31);
  assert.equal(grid.filter((c) => c.isToday).length, 1);
  assert.equal(grid.find((c) => c.isToday)?.iso, '2026-03-15');
});

test('time parsing, 12h/24h conversion, and display formatting', () => {
  assert.deepEqual(parseTime24('05:45'), { hour: 5, minute: 45 });
  assert.deepEqual(parseTime24('invalid'), { hour: 0, minute: 0 });
  assert.equal(formatTime24(25, 65), '01:05');
  assert.deepEqual(to12HourParts(0), { hour12: 12, period: 'AM' });
  assert.deepEqual(to12HourParts(12), { hour12: 12, period: 'PM' });
  assert.deepEqual(to12HourParts(18), { hour12: 6, period: 'PM' });
  assert.equal(from12HourParts(12, 'AM'), 0);
  assert.equal(from12HourParts(12, 'PM'), 12);
  assert.equal(from12HourParts(7, 'PM'), 19);
  assert.equal(formatTimeDisplay('00:05', '12h'), '12:05 AM');
  assert.equal(formatTimeDisplay('18:30', '12h'), '6:30 PM');
  assert.equal(formatTimeDisplay('18:30', '24h'), '18:30');
});

test('hex color validation, normalization, and contrast text selection', () => {
  assert.equal(isValidHexColor('#0f6'), true);
  assert.equal(isValidHexColor('#1A5E43'), true);
  assert.equal(isValidHexColor('not-a-color'), false);
  assert.equal(normalizeHexColor('abc'), '#AABBCC');
  assert.equal(normalizeHexColor('#1a5e43'), '#1A5E43');
  assert.equal(normalizeHexColor('zzzzzz'), null);
  assert.equal(getContrastTextColor('#FFFFFF'), '#18221D');
  assert.equal(getContrastTextColor('#1A5E43'), '#FFFFFF');
});

test('computePopoverPosition flips upward when bottom space is tight and clamps horizontally', () => {
  const flipped = computePopoverPosition(
    { top: 680, left: 20, right: 220, bottom: 724, width: 200, height: 44 },
    { width: 220, height: 260 },
    { width: 1024, height: 768 },
  );
  assert.equal(flipped.placement, 'top');
  assert.ok(flipped.top >= 12 && flipped.top < 680);

  const clampedRight = computePopoverPosition(
    { top: 100, left: 900, right: 1000, bottom: 144, width: 100, height: 44 },
    { width: 240, height: 200 },
    { width: 1024, height: 768 },
    { align: 'start' },
  );
  assert.equal(clampedRight.placement, 'bottom');
  assert.ok(clampedRight.left + 240 <= 1024 - 12);
});
