import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_HEALTH_ALERT_PREFS,
  DEFAULT_HEALTH_GOALS,
  createDefaultHealthVault,
  createEmptyDailyRecord,
  sanitizeHealthAlertPrefs,
  sanitizeHealthDailyRecord,
  sanitizeHealthGoals,
  sanitizeHealthVault,
} from '../src/services/localHealthVault';
import {
  computeSittingStreakMinutes,
  evaluateFastingHydrationWindow,
  formatSittingDuration,
  formatSleepDuration,
  isMinuteWithinWakeWindow,
  selectHealthDuaSuggestions,
} from '../src/utils/healthHelpers';

test('sanitizeHealthDailyRecord clamps out-of-range metrics and guards invalid sources', () => {
  const sanitized = sanitizeHealthDailyRecord('2026-04-10', {
    steps: 999_999,
    hydrationMl: -500,
    sleepMinutes: 2000,
    sittingMinutesToday: 1800,
    heartRateBpm: 300,
    activeCaloriesKcal: 50_000,
    source: 'unknown_provider',
    updatedAtMs: 12345,
  });

  assert.equal(sanitized.dateKey, '2026-04-10');
  assert.equal(sanitized.steps, 200_000);
  assert.equal(sanitized.hydrationMl, 0);
  assert.equal(sanitized.sleepMinutes, 1_440);
  assert.equal(sanitized.sittingMinutesToday, 1_440);
  assert.equal(sanitized.heartRateBpm, 240);
  assert.equal(sanitized.activeCaloriesKcal, 20_000);
  assert.equal(sanitized.source, 'none');
  assert.equal(sanitized.updatedAtMs, 12345);

  const nullHr = sanitizeHealthDailyRecord('2026-04-10', { heartRateBpm: '' });
  assert.equal(nullHr.heartRateBpm, null);
});

test('sanitizeHealthGoals and sanitizeHealthAlertPrefs enforce safe bounds and defaults', () => {
  const goals = sanitizeHealthGoals({
    dailySteps: 200,
    dailyWaterMl: 90_000,
    dailySleepHours: 2.1,
    sittingBreakMinutes: 500,
  });
  assert.equal(goals.dailySteps, 1000);
  assert.equal(goals.dailyWaterMl, 6000);
  assert.equal(goals.dailySleepHours, 4);
  assert.equal(goals.sittingBreakMinutes, 180);

  const prefs = sanitizeHealthAlertPrefs({
    hydrationAlertsEnabled: 'invalid',
    hydrationIntervalMinutes: 5,
    pauseHydrationDuringFast: false,
    sittingAlertsEnabled: false,
    sittingAlertThresholdMinutes: 999,
    syncOnOpen: 'yes',
  });
  assert.equal(prefs.hydrationAlertsEnabled, DEFAULT_HEALTH_ALERT_PREFS.hydrationAlertsEnabled);
  assert.equal(prefs.hydrationIntervalMinutes, 30);
  assert.equal(prefs.pauseHydrationDuringFast, false);
  assert.equal(prefs.sittingAlertsEnabled, false);
  assert.equal(prefs.sittingAlertThresholdMinutes, 180);
  assert.equal(prefs.syncOnOpen, DEFAULT_HEALTH_ALERT_PREFS.syncOnOpen);
});

test('sanitizeHealthVault drops invalid date keys and caps rolling storage to 30 days', () => {
  const recordsByDate: Record<string, unknown> = {
    'not-a-date': { steps: 1000 },
  };
  for (let i = 1; i <= 35; i += 1) {
    const day = String(i).padStart(2, '0');
    const month = i <= 30 ? '03' : '04';
    const dayAdjusted = i <= 30 ? day : String(i - 30).padStart(2, '0');
    recordsByDate[`2026-${month}-${dayAdjusted}`] = { steps: i * 100, source: 'manual' };
  }

  const vault = sanitizeHealthVault({
    connectedProvider: 'bad_provider',
    recordsByDate,
  });
  const keys = Object.keys(vault.recordsByDate).sort();
  assert.equal(vault.connectedProvider, 'none');
  assert.equal(keys.includes('not-a-date'), false);
  assert.equal(keys.length, 30);
  assert.equal(keys[0], '2026-03-06');
  assert.equal(keys[29], '2026-04-05');
  assert.equal(vault.sitting.isTracking, false);
  assert.equal(createDefaultHealthVault(1000).sitting.isTracking, false);
});

test('isMinuteWithinWakeWindow supports standard and overnight wake–sleep schedules', () => {
  // Normal 06:30 -> 22:30
  assert.equal(isMinuteWithinWakeWindow(7 * 60, '06:30', '22:30'), true);
  assert.equal(isMinuteWithinWakeWindow(23 * 60, '06:30', '22:30'), false);
  assert.equal(isMinuteWithinWakeWindow(5 * 60, '06:30', '22:30'), false);

  // Overnight 14:00 -> 02:00
  assert.equal(isMinuteWithinWakeWindow(15 * 60, '14:00', '02:00'), true);
  assert.equal(isMinuteWithinWakeWindow(1 * 60, '14:00', '02:00'), true);
  assert.equal(isMinuteWithinWakeWindow(10 * 60, '14:00', '02:00'), false);
});

test('evaluateFastingHydrationWindow pauses water nudges during active fasts and sleep windows', () => {
  const baseMs = Date.UTC(2026, 3, 10, 0, 0, 0);
  const fajrMs = baseMs + 5 * 3_600_000;
  const maghribMs = baseMs + 18 * 3_600_000;

  // Ramadan midday -> paused
  const ramadanMidday = evaluateFastingHydrationWindow({
    nowMs: baseMs + 12 * 3_600_000,
    alerts: DEFAULT_HEALTH_ALERT_PREFS,
    isRamadan: true,
    isTodayFastLogged: false,
    fajrMs,
    maghribMs,
    wakeTime: '05:00',
    sleepTime: '23:00',
    timeZone: 'UTC',
  });
  assert.equal(ramadanMidday.isFastingActiveNow, true);
  assert.equal(ramadanMidday.hydrationAlertsPaused, true);
  assert.equal(ramadanMidday.reason, 'active_fast');
  assert.equal(ramadanMidday.resumeAtMs, maghribMs);

  // User-logged voluntary fast midday -> paused
  const voluntaryFast = evaluateFastingHydrationWindow({
    nowMs: baseMs + 13 * 3_600_000,
    alerts: DEFAULT_HEALTH_ALERT_PREFS,
    isRamadan: false,
    isTodayFastLogged: true,
    fajrMs,
    maghribMs,
    wakeTime: '05:00',
    sleepTime: '23:00',
    timeZone: 'UTC',
  });
  assert.equal(voluntaryFast.hydrationAlertsPaused, true);
  assert.equal(voluntaryFast.reason, 'active_fast');

  // Fasting day after Maghrib before sleep -> allowed
  const afterIftar = evaluateFastingHydrationWindow({
    nowMs: baseMs + 20 * 3_600_000,
    alerts: DEFAULT_HEALTH_ALERT_PREFS,
    isRamadan: true,
    isTodayFastLogged: false,
    fajrMs,
    maghribMs,
    wakeTime: '05:00',
    sleepTime: '23:00',
    timeZone: 'UTC',
  });
  assert.equal(afterIftar.isFastingActiveNow, false);
  assert.equal(afterIftar.hydrationAlertsPaused, false);
  assert.equal(afterIftar.reason, 'allowed');

  // Sleep window -> paused
  const asleep = evaluateFastingHydrationWindow({
    nowMs: baseMs + 23.5 * 3_600_000,
    alerts: DEFAULT_HEALTH_ALERT_PREFS,
    isRamadan: false,
    isTodayFastLogged: false,
    fajrMs,
    maghribMs,
    wakeTime: '06:00',
    sleepTime: '22:30',
    timeZone: 'UTC',
  });
  assert.equal(asleep.hydrationAlertsPaused, true);
  assert.equal(asleep.reason, 'sleep_window');

  // Disabled preference -> paused with disabled reason
  const disabled = evaluateFastingHydrationWindow({
    nowMs: baseMs + 12 * 3_600_000,
    alerts: { ...DEFAULT_HEALTH_ALERT_PREFS, hydrationAlertsEnabled: false },
    isRamadan: false,
    isTodayFastLogged: false,
    fajrMs,
    maghribMs,
    wakeTime: '06:00',
    sleepTime: '22:30',
    timeZone: 'UTC',
  });
  assert.equal(disabled.hydrationAlertsPaused, true);
  assert.equal(disabled.reason, 'disabled');

  // Override pauseHydrationDuringFast=false -> allowed even during fast daylight
  const overrideFast = evaluateFastingHydrationWindow({
    nowMs: baseMs + 12 * 3_600_000,
    alerts: { ...DEFAULT_HEALTH_ALERT_PREFS, pauseHydrationDuringFast: false },
    isRamadan: true,
    isTodayFastLogged: false,
    fajrMs,
    maghribMs,
    wakeTime: '05:00',
    sleepTime: '23:00',
    timeZone: 'UTC',
  });
  assert.equal(overrideFast.isFastingActiveNow, true);
  assert.equal(overrideFast.hydrationAlertsPaused, false);
  assert.equal(overrideFast.reason, 'allowed');
});

test('computeSittingStreakMinutes and duration formatters behave deterministically', () => {
  const anchor = 1_000_000;
  assert.equal(computeSittingStreakMinutes(anchor, anchor + 45 * 60_000, true), 45);
  assert.equal(computeSittingStreakMinutes(anchor, anchor + 45 * 60_000, false), 0);
  assert.equal(computeSittingStreakMinutes(anchor, anchor - 5_000, true), 0);
  assert.equal(computeSittingStreakMinutes(anchor, anchor + 1000 * 60_000, true), 720);

  assert.equal(formatSleepDuration(0), 'Not logged');
  assert.equal(formatSleepDuration(420), '7h');
  assert.equal(formatSleepDuration(450), '7h 30m');
  assert.equal(formatSittingDuration(0), '0m');
  assert.equal(formatSittingDuration(45), '45m');
  assert.equal(formatSittingDuration(60), '1h');
  assert.equal(formatSittingDuration(95), '1h 35m');
});

test('selectHealthDuaSuggestions prioritizes fasting, sitting, sleep, suppresses hydration while fasting, and cites verified sources', () => {
  const baseRecord = createEmptyDailyRecord('2026-04-10', 1000);

  const fastingList = selectHealthDuaSuggestions({
    record: { ...baseRecord, hydrationMl: 0, sleepMinutes: 300 },
    goals: DEFAULT_HEALTH_GOALS,
    sittingStreakMinutes: 75,
    isFastingActiveNow: true,
  });
  assert.ok(fastingList.length >= 2 && fastingList.length <= 3);
  assert.equal(fastingList[0].id, 'health-fasting');
  assert.equal(fastingList.some((s) => s.id === 'health-hydration'), false);
  assert.equal(fastingList.some((s) => s.id === 'health-sitting'), true);
  assert.equal(fastingList.some((s) => s.id === 'health-sleep'), true);

  const calmAndHydrate = selectHealthDuaSuggestions({
    record: { ...baseRecord, hydrationMl: 250, heartRateBpm: 102 },
    goals: DEFAULT_HEALTH_GOALS,
    sittingStreakMinutes: 10,
    isFastingActiveNow: false,
  });
  assert.ok(calmAndHydrate.length >= 2 && calmAndHydrate.length <= 3);
  assert.equal(calmAndHydrate.some((s) => s.id === 'health-hydration'), true);
  assert.equal(calmAndHydrate.some((s) => s.id === 'health-calm'), true);

  for (const item of [...fastingList, ...calmAndHydrate]) {
    assert.ok(item.arabic.length > 0);
    assert.ok(item.source.length > 0);
    assert.ok(item.grade.length > 0);
    assert.ok(item.tasbeeh.targetCount > 0);
    assert.ok(item.tasbeeh.source.length > 0);
  }
});

test('native Android Health Connect SDK, rationale activity, and iOS Xcode plugin registration are wired', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = process.cwd();

  const gradle = fs.readFileSync(path.join(root, 'android/app/build.gradle'), 'utf8');
  assert.ok(gradle.includes("androidx.health.connect:connect-client:1.1.0"));

  const ktPlugin = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/ibdalabs/nimat/NimatHealthBridgePlugin.kt'),
    'utf8',
  );
  assert.ok(ktPlugin.includes('HealthConnectClient'));
  assert.ok(ktPlugin.includes('createRequestPermissionResultContract'));
  assert.ok(ktPlugin.includes('override fun requestPermissions(call: PluginCall)'));
  assert.ok(ktPlugin.includes('ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL'));
  assert.equal(ktPlugin.includes('ActiveCaloriesBurnedRecord.ENERGY_TOTAL'), false);
  assert.ok(ktPlugin.includes('client.aggregate'));
  assert.ok(ktPlugin.includes('client.readRecords'));
  assert.ok(ktPlugin.includes('client.insertRecords'));
  assert.equal(
    fs.existsSync(
      path.join(root, 'android/app/src/main/java/com/ibdalabs/nimat/NimatHealthBridgePlugin.java'),
    ),
    false,
  );

  const manifest = fs.readFileSync(
    path.join(root, 'android/app/src/main/AndroidManifest.xml'),
    'utf8',
  );
  assert.ok(manifest.includes('PermissionsRationaleActivity'));
  assert.ok(manifest.includes('androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE'));
  assert.ok(manifest.includes('android.intent.action.VIEW_PERMISSION_USAGE'));
  assert.ok(manifest.includes('android.intent.category.HEALTH_PERMISSIONS'));

  assert.ok(
    fs.existsSync(
      path.join(root, 'android/app/src/main/java/com/ibdalabs/nimat/PermissionsRationaleActivity.java'),
    ),
  );

  const pbxproj = fs.readFileSync(
    path.join(root, 'ios/App/App.xcodeproj/project.pbxproj'),
    'utf8',
  );
  assert.ok(pbxproj.includes('NimatHealthBridgePlugin.swift in Sources'));
});
