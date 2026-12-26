package com.ibdalabs.nimat

import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.aggregate.AggregateMetric
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.HydrationRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.health.connect.client.units.Volume
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.roundToInt

/**
 * Full native Android Health Connect bridge using androidx.health.connect:connect-client:1.1.0.
 * Handles SDK availability checks, in-app permission contracts, per-metric permission reporting,
 * today's steps/hydration/sleep/heart-rate/active-calories reads, hydration writes, and settings.
 * All health data stays strictly local on device — zero cloud uploads.
 */
@CapacitorPlugin(name = "NimatHealthBridge")
class NimatHealthBridgePlugin : Plugin() {
    companion object {
        private const val TAG = "NimatHealthBridge"
        private const val HEALTH_CONNECT_PACKAGE = "com.google.android.apps.healthdata"

        private val PERM_READ_STEPS = HealthPermission.getReadPermission(StepsRecord::class)
        private val PERM_READ_HYDRATION = HealthPermission.getReadPermission(HydrationRecord::class)
        private val PERM_WRITE_HYDRATION = HealthPermission.getWritePermission(HydrationRecord::class)
        private val PERM_READ_SLEEP = HealthPermission.getReadPermission(SleepSessionRecord::class)
        private val PERM_READ_HEART_RATE = HealthPermission.getReadPermission(HeartRateRecord::class)
        private val PERM_READ_ACTIVE_CALORIES =
            HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class)

        private val ALL_PERMISSIONS: Set<String> = setOf(
            PERM_READ_STEPS,
            PERM_READ_HYDRATION,
            PERM_WRITE_HYDRATION,
            PERM_READ_SLEEP,
            PERM_READ_HEART_RATE,
            PERM_READ_ACTIVE_CALORIES,
        )

        private val AWAKE_SLEEP_STAGES: Set<Int> = setOf(
            SleepSessionRecord.STAGE_TYPE_AWAKE,
            SleepSessionRecord.STAGE_TYPE_OUT_OF_BED,
            SleepSessionRecord.STAGE_TYPE_AWAKE_IN_BED,
        )
    }

    private val pluginJob = SupervisorJob()
    private val ioScope = CoroutineScope(pluginJob + Dispatchers.IO)
    private val mainHandler = Handler(Looper.getMainLooper())

    private var permissionLauncher: ActivityResultLauncher<Set<String>>? = null
    private var pendingPermissionCall: PluginCall? = null

    override fun load() {
        super.load()
        try {
            val hostActivity = activity ?: return
            permissionLauncher = hostActivity.registerForActivityResult(
                PermissionController.createRequestPermissionResultContract()
            ) { grantedPermissions ->
                handlePermissionsResult(grantedPermissions)
            }
        } catch (e: Exception) {
            Log.w(TAG, "Unable to register Health Connect permission launcher", e)
        }
    }

    override fun handleOnDestroy() {
        pendingPermissionCall?.let {
            it.resolve(buildUnavailableResult("Health permission request interrupted."))
        }
        pendingPermissionCall = null
        pluginJob.cancel()
        super.handleOnDestroy()
    }

    private fun getSdkStatusSafe(): Int {
        return try {
            HealthConnectClient.getSdkStatus(context, HEALTH_CONNECT_PACKAGE)
        } catch (e: Exception) {
            Log.w(TAG, "Health Connect SDK status check failed", e)
            HealthConnectClient.SDK_UNAVAILABLE
        }
    }

    private fun getClientOrNull(): HealthConnectClient? {
        return if (getSdkStatusSafe() == HealthConnectClient.SDK_AVAILABLE) {
            try {
                HealthConnectClient.getOrCreate(context)
            } catch (e: Exception) {
                Log.w(TAG, "Failed to create HealthConnectClient", e)
                null
            }
        } else {
            null
        }
    }

    private fun buildPermissionsMap(granted: Set<String>?, fallback: String): JSObject {
        val perms = JSObject()
        fun stateFor(perm: String): String {
            if (granted == null) return fallback
            return if (granted.contains(perm)) "granted" else fallback
        }
        perms.put("steps", stateFor(PERM_READ_STEPS))
        perms.put("hydration", stateFor(PERM_READ_HYDRATION))
        perms.put("sleep", stateFor(PERM_READ_SLEEP))
        perms.put("sitting", "granted")
        perms.put("heartRate", stateFor(PERM_READ_HEART_RATE))
        perms.put("activeCalories", stateFor(PERM_READ_ACTIVE_CALORIES))
        return perms
    }

    private fun buildUnavailableResult(reason: String): JSObject {
        val result = JSObject()
        result.put("available", false)
        result.put("connected", false)
        result.put("unavailableReason", reason)
        result.put("permissions", buildPermissionsMap(null, "unavailable"))
        return result
    }

    private fun unavailableMessageForStatus(status: Int): String {
        return if (status == HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
            "Health Connect needs an install or update from the Play Store to connect your health records."
        } else {
            "Health Connect is unavailable on this Android device. You can still log locally."
        }
    }

    private fun hasAnyReadGrant(granted: Set<String>): Boolean {
        return granted.contains(PERM_READ_STEPS) ||
            granted.contains(PERM_READ_HYDRATION) ||
            granted.contains(PERM_READ_SLEEP) ||
            granted.contains(PERM_READ_HEART_RATE) ||
            granted.contains(PERM_READ_ACTIVE_CALORIES)
    }

    private fun resolveCapabilities(
        call: PluginCall,
        granted: Set<String>,
        fallbackMissing: String,
    ) {
        val result = JSObject()
        result.put("available", true)
        result.put("connected", hasAnyReadGrant(granted))
        result.put("permissions", buildPermissionsMap(granted, fallbackMissing))
        call.resolve(result)
    }

    private fun handlePermissionsResult(granted: Set<String>) {
        val call = pendingPermissionCall ?: return
        pendingPermissionCall = null
        mainHandler.post {
            resolveCapabilities(call, granted, "denied")
        }
    }

    @PluginMethod
    fun getCapabilities(call: PluginCall) {
        val status = getSdkStatusSafe()
        if (status != HealthConnectClient.SDK_AVAILABLE) {
            call.resolve(buildUnavailableResult(unavailableMessageForStatus(status)))
            return
        }
        val client = getClientOrNull() ?: run {
            call.resolve(buildUnavailableResult(unavailableMessageForStatus(status)))
            return
        }
        ioScope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                mainHandler.post {
                    resolveCapabilities(call, granted, "not_determined")
                }
            } catch (e: Exception) {
                Log.w(TAG, "Failed to query Health Connect granted permissions", e)
                mainHandler.post {
                    val result = JSObject()
                    result.put("available", true)
                    result.put("connected", false)
                    result.put("permissions", buildPermissionsMap(null, "not_determined"))
                    call.resolve(result)
                }
            }
        }
    }

    @PluginMethod
    override fun requestPermissions(call: PluginCall) {
        val status = getSdkStatusSafe()
        if (status == HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
            openPlayStoreForHealthConnect()
            call.resolve(buildUnavailableResult(unavailableMessageForStatus(status)))
            return
        }
        if (status != HealthConnectClient.SDK_AVAILABLE) {
            call.resolve(buildUnavailableResult(unavailableMessageForStatus(status)))
            return
        }

        val launcher = permissionLauncher
        if (launcher == null) {
            openHealthSettingsInternal()
            val result = JSObject()
            result.put("available", true)
            result.put("connected", false)
            result.put("permissions", buildPermissionsMap(null, "not_determined"))
            call.resolve(result)
            return
        }

        mainHandler.post {
            try {
                pendingPermissionCall?.resolve(
                    buildUnavailableResult("Replaced by a newer permission request.")
                )
                pendingPermissionCall = call
                launcher.launch(ALL_PERMISSIONS)
            } catch (e: Exception) {
                Log.w(TAG, "Launching Health Connect permission contract failed", e)
                pendingPermissionCall = null
                openHealthSettingsInternal()
                val result = JSObject()
                result.put("available", true)
                result.put("connected", false)
                result.put("permissions", buildPermissionsMap(null, "not_determined"))
                call.resolve(result)
            }
        }
    }

    @PluginMethod
    fun readTodaySnapshot(call: PluginCall) {
        val client = getClientOrNull() ?: run {
            call.resolve(JSObject())
            return
        }

        val dateKey = call.getString("dateKey")
        val zone = ZoneId.systemDefault()
        val parsedDate = try {
            if (!dateKey.isNullOrBlank()) LocalDate.parse(dateKey) else LocalDate.now(zone)
        } catch (_: Exception) {
            LocalDate.now(zone)
        }

        val startOfDay = parsedDate.atStartOfDay(zone).toInstant()
        val endOfDay = parsedDate.plusDays(1).atStartOfDay(zone).toInstant()
        val now = Instant.now()
        val windowEnd = if (now.isBefore(endOfDay)) now else endOfDay
        if (!windowEnd.isAfter(startOfDay)) {
            call.resolve(JSObject())
            return
        }

        ioScope.launch {
            val snapshot = JSObject()
            try {
                val granted = client.permissionController.getGrantedPermissions()
                val todayFilter = TimeRangeFilter.between(startOfDay, windowEnd)

                // 1. Steps & Active Calories via Health Connect aggregate
                val aggregateMetrics = buildSet<AggregateMetric<*>> {
                    if (granted.contains(PERM_READ_STEPS)) add(StepsRecord.COUNT_TOTAL)
                    if (granted.contains(PERM_READ_ACTIVE_CALORIES)) {
                        add(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL)
                    }
                }
                if (aggregateMetrics.isNotEmpty()) {
                    try {
                        val agg = client.aggregate(
                            AggregateRequest(metrics = aggregateMetrics, timeRangeFilter = todayFilter)
                        )
                        if (granted.contains(PERM_READ_STEPS)) {
                            agg[StepsRecord.COUNT_TOTAL]?.let { steps ->
                                snapshot.put("steps", steps.toInt())
                            }
                        }
                        if (granted.contains(PERM_READ_ACTIVE_CALORIES)) {
                            agg[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.let { energy ->
                                snapshot.put("activeCaloriesKcal", energy.inKilocalories.roundToInt())
                            }
                        }
                    } catch (e: Exception) {
                        Log.w(TAG, "Health Connect aggregate read failed", e)
                    }
                }

                // 2. Hydration sum (mL)
                if (granted.contains(PERM_READ_HYDRATION)) {
                    try {
                        val res = client.readRecords(
                            ReadRecordsRequest(
                                recordType = HydrationRecord::class,
                                timeRangeFilter = todayFilter,
                            )
                        )
                        var totalMl = 0.0
                        for (record in res.records) {
                            totalMl += record.volume.inMilliliters
                        }
                        if (totalMl > 0.0) {
                            snapshot.put("hydrationMl", totalMl.roundToInt())
                        }
                    } catch (e: Exception) {
                        Log.w(TAG, "Health Connect hydration read failed", e)
                    }
                }

                // 3. Most recent heart rate sample today
                if (granted.contains(PERM_READ_HEART_RATE)) {
                    try {
                        val res = client.readRecords(
                            ReadRecordsRequest(
                                recordType = HeartRateRecord::class,
                                timeRangeFilter = todayFilter,
                            )
                        )
                        var latestTime: Instant? = null
                        var latestBpm: Long? = null
                        for (record in res.records) {
                            for (sample in record.samples) {
                                if (latestTime == null || sample.time.isAfter(latestTime)) {
                                    latestTime = sample.time
                                    latestBpm = sample.beatsPerMinute
                                }
                            }
                        }
                        latestBpm?.let { snapshot.put("heartRateBpm", it.toInt()) }
                    } catch (e: Exception) {
                        Log.w(TAG, "Health Connect heart rate read failed", e)
                    }
                }

                // 4. Sleep duration over last 18 hours ending at windowEnd
                if (granted.contains(PERM_READ_SLEEP)) {
                    try {
                        val sleepStart = windowEnd.minus(Duration.ofHours(18))
                        val res = client.readRecords(
                            ReadRecordsRequest(
                                recordType = SleepSessionRecord::class,
                                timeRangeFilter = TimeRangeFilter.between(sleepStart, windowEnd),
                            )
                        )
                        var totalMinutes = 0L
                        for (session in res.records) {
                            if (session.stages.isNotEmpty()) {
                                for (stage in session.stages) {
                                    if (!AWAKE_SLEEP_STAGES.contains(stage.stage)) {
                                        totalMinutes += Duration.between(
                                            stage.startTime,
                                            stage.endTime,
                                        ).toMinutes().coerceAtLeast(0L)
                                    }
                                }
                            } else {
                                totalMinutes += Duration.between(
                                    session.startTime,
                                    session.endTime,
                                ).toMinutes().coerceAtLeast(0L)
                            }
                        }
                        if (totalMinutes > 0L) {
                            snapshot.put("sleepMinutes", totalMinutes.toInt())
                        }
                    } catch (e: Exception) {
                        Log.w(TAG, "Health Connect sleep read failed", e)
                    }
                }
            } catch (e: Exception) {
                Log.w(TAG, "Health Connect snapshot read failed", e)
            }

            mainHandler.post {
                call.resolve(snapshot)
            }
        }
    }

    @PluginMethod
    fun writeHydration(call: PluginCall) {
        val amountMl = call.getDouble("amountMl") ?: 0.0
        val client = getClientOrNull()
        if (client == null || amountMl <= 0.0) {
            val res = JSObject()
            res.put("written", false)
            call.resolve(res)
            return
        }

        ioScope.launch {
            var written = false
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (granted.contains(PERM_WRITE_HYDRATION)) {
                    val now = Instant.now()
                    val start = now.minusSeconds(1)
                    val offset = ZoneId.systemDefault().rules.getOffset(now)
                    val record = HydrationRecord(
                        startTime = start,
                        startZoneOffset = offset,
                        endTime = now,
                        endZoneOffset = offset,
                        volume = Volume.liters(amountMl / 1000.0),
                        metadata = Metadata.manualEntry(),
                    )
                    client.insertRecords(listOf(record))
                    written = true
                }
            } catch (e: Exception) {
                Log.w(TAG, "Health Connect hydration write failed", e)
            }

            mainHandler.post {
                val res = JSObject()
                res.put("written", written)
                call.resolve(res)
            }
        }
    }

    private fun openPlayStoreForHealthConnect(): Boolean {
        return try {
            val marketIntent = Intent(
                Intent.ACTION_VIEW,
                Uri.parse("market://details?id=$HEALTH_CONNECT_PACKAGE"),
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(marketIntent)
            true
        } catch (_: Exception) {
            try {
                val webIntent = Intent(
                    Intent.ACTION_VIEW,
                    Uri.parse("https://play.google.com/store/apps/details?id=$HEALTH_CONNECT_PACKAGE"),
                ).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(webIntent)
                true
            } catch (_: Exception) {
                false
            }
        }
    }

    private fun openHealthSettingsInternal(): Boolean {
        return try {
            val intent = Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            true
        } catch (_: Exception) {
            openPlayStoreForHealthConnect()
        }
    }

    @PluginMethod
    fun openHealthSettings(call: PluginCall) {
        val result = JSObject()
        result.put("opened", openHealthSettingsInternal())
        call.resolve(result)
    }
}
