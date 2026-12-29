package com.ibdalabs.nimat.wear.sync

import android.content.Context
import android.util.Log
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.wearable.DataClient
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataItem
import com.google.android.gms.wearable.DataMap
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.MessageClient
import com.google.android.gms.wearable.MessageEvent
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin

data class WearPrayerEntry(
    val name: String,
    val time: String,
    val isNext: Boolean = false,
)

data class WearPrayerState(
    val cityName: String = "Makkah",
    val prayers: List<WearPrayerEntry> = DEFAULT_MAKKAH_PRAYERS,
    val nextPrayerName: String = "Dhuhr",
    val nextPrayerTime: String = "12:20",
    val qiblaBearingDegrees: Double = 0.0,
    val isSyncedFromPhone: Boolean = false,
    val lastSyncedEpochMs: Long = 0L,
)

private val DEFAULT_MAKKAH_PRAYERS = listOf(
    WearPrayerEntry(name = "Fajr", time = "04:45"),
    WearPrayerEntry(name = "Dhuhr", time = "12:20", isNext = true),
    WearPrayerEntry(name = "Asr", time = "15:42"),
    WearPrayerEntry(name = "Maghrib", time = "18:35"),
    WearPrayerEntry(name = "Isha", time = "20:05"),
)

class WearDataSyncManager(context: Context) {

    private val appContext: Context = context.applicationContext
    private val dataClient: DataClient = Wearable.getDataClient(appContext)
    private val messageClient: MessageClient = Wearable.getMessageClient(appContext)

    private val _prayerState = MutableStateFlow(WearPrayerState())
    val prayerState: StateFlow<WearPrayerState> = _prayerState.asStateFlow()

    private var isListening = false

    private val dataChangedListener = DataClient.OnDataChangedListener { dataEvents: DataEventBuffer ->
        try {
            for (event in dataEvents) {
                if (event.type == DataEvent.TYPE_CHANGED) {
                    handleDataItem(event.dataItem)
                }
            }
        } finally {
            dataEvents.release()
        }
    }

    private val messageReceivedListener = MessageClient.OnMessageReceivedListener { event: MessageEvent ->
        when (event.path) {
            PATH_PRAYER_SCHEDULE, PATH_QIBLA -> refreshExistingDataItems()
        }
    }

    fun startListening() {
        if (isListening) return
        isListening = true
        try {
            dataClient.addListener(dataChangedListener)
                .addOnFailureListener { e -> logWearError("Failed to register DataClient listener", e) }
            messageClient.addListener(messageReceivedListener)
                .addOnFailureListener { e -> logWearError("Failed to register MessageClient listener", e) }
            refreshExistingDataItems()
        } catch (e: ApiException) {
            logWearError("Wearable API unavailable while starting listeners", e)
        } catch (e: Exception) {
            logWearError("Unexpected error starting WearDataSyncManager", e)
        }
    }

    fun stopListening() {
        if (!isListening) return
        isListening = false
        try {
            dataClient.removeListener(dataChangedListener)
            messageClient.removeListener(messageReceivedListener)
        } catch (e: ApiException) {
            logWearError("Wearable API unavailable while stopping listeners", e)
        } catch (e: Exception) {
            logWearError("Unexpected error stopping WearDataSyncManager", e)
        }
    }

    fun sendTasbeehUpdate(
        phraseId: String,
        count: Int,
        delta: Int = 1,
        resetEpoch: Int = 0,
        dailyPhraseCounts: Map<String, Int>? = null,
    ) {
        if (phraseId.isBlank() || count < 0) return
        try {
            val request = PutDataMapRequest.create(PATH_TASBEEH).apply {
                dataMap.putString(KEY_PHRASE_ID, phraseId)
                dataMap.putInt(KEY_COUNT, count)
                dataMap.putInt(KEY_DELTA, delta.coerceAtLeast(0))
                dataMap.putInt(KEY_RESET_EPOCH, resetEpoch.coerceAtLeast(0))
                if (!dailyPhraseCounts.isNullOrEmpty()) {
                    val jsonBody = dailyPhraseCounts.entries.joinToString(
                        prefix = "{",
                        postfix = "}",
                        separator = ",",
                    ) { (k, v) -> "\"$k\":${v.coerceAtLeast(0)}" }
                    dataMap.putString(KEY_DAILY_PHRASE_COUNTS_JSON, jsonBody)
                }
                dataMap.putLong(KEY_TIMESTAMP, System.currentTimeMillis())
            }.asPutDataRequest().setUrgent()

            dataClient.putDataItem(request)
                .addOnFailureListener { e -> logWearError("Failed to send tasbeeh update", e) }
        } catch (e: ApiException) {
            logWearError("Watch unpaired or DataClient unavailable for tasbeeh update", e)
        } catch (e: Exception) {
            logWearError("Unexpected error sending tasbeeh update", e)
        }
    }

    private fun refreshExistingDataItems() {
        try {
            dataClient.dataItems
                .addOnSuccessListener { buffer ->
                    try {
                        for (item in buffer) {
                            handleDataItem(item)
                        }
                    } finally {
                        buffer.release()
                    }
                }
                .addOnFailureListener { e -> logWearError("Failed to fetch existing DataItems", e) }
        } catch (e: ApiException) {
            logWearError("Wearable API unavailable while refreshing DataItems", e)
        } catch (e: Exception) {
            logWearError("Unexpected error refreshing DataItems", e)
        }
    }

    private fun handleDataItem(item: DataItem) {
        val path = item.uri.path ?: return
        val dataMap = try {
            DataMapItem.fromDataItem(item).dataMap
        } catch (e: Exception) {
            logWearError("Invalid DataMap for path $path", e)
            return
        }

        when (path) {
            PATH_PRAYER_SCHEDULE -> applyPrayerSchedule(dataMap)
            PATH_QIBLA -> applyQiblaUpdate(dataMap)
        }
    }

    private fun applyPrayerSchedule(dataMap: DataMap) {
        _prayerState.update { current ->
            val city = dataMap.getString(KEY_CITY_NAME)?.takeIf { it.isNotBlank() }
                ?: dataMap.getString(KEY_CITY)?.takeIf { it.isNotBlank() }
                ?: current.cityName

            val existingByName = current.prayers.associateBy { it.name.lowercase() }
            val nextNameRaw = dataMap.getString(KEY_NEXT_PRAYER_NAME)?.takeIf { it.isNotBlank() }
                ?: dataMap.getString(KEY_NEXT_PRAYER)?.takeIf { it.isNotBlank() }
                ?: current.nextPrayerName

            val updatedPrayers = listOf("Fajr", "Dhuhr", "Asr", "Maghrib", "Isha").map { name ->
                val key = name.lowercase()
                val time = dataMap.getString(key)?.takeIf { it.isNotBlank() }
                    ?: existingByName[key]?.time
                    ?: "--:--"
                WearPrayerEntry(
                    name = name,
                    time = time,
                    isNext = name.equals(nextNameRaw, ignoreCase = true),
                )
            }

            val resolvedNext = updatedPrayers.firstOrNull { it.isNext } ?: updatedPrayers.first()
            val nextTime = dataMap.getString(KEY_NEXT_PRAYER_TIME)?.takeIf { it.isNotBlank() }
                ?: resolvedNext.time
            val timestamp = dataMap.getLong(KEY_TIMESTAMP, System.currentTimeMillis())

            current.copy(
                cityName = city,
                prayers = updatedPrayers,
                nextPrayerName = resolvedNext.name,
                nextPrayerTime = nextTime,
                isSyncedFromPhone = true,
                lastSyncedEpochMs = timestamp,
            )
        }
    }

    private fun applyQiblaUpdate(dataMap: DataMap) {
        _prayerState.update { current ->
            val bearing = extractBearing(dataMap) ?: current.qiblaBearingDegrees
            val city = dataMap.getString(KEY_CITY_NAME)?.takeIf { it.isNotBlank() }
                ?: dataMap.getString(KEY_CITY)?.takeIf { it.isNotBlank() }
                ?: current.cityName
            val timestamp = dataMap.getLong(KEY_TIMESTAMP, System.currentTimeMillis())

            current.copy(
                cityName = city,
                qiblaBearingDegrees = bearing,
                isSyncedFromPhone = true,
                lastSyncedEpochMs = timestamp,
            )
        }
    }

    private fun extractBearing(dataMap: DataMap): Double? {
        if (dataMap.containsKey(KEY_BEARING)) {
            val value = dataMap.getDouble(KEY_BEARING, Double.NaN)
            if (value.isFinite()) return ((value % 360.0) + 360.0) % 360.0
        }
        if (dataMap.containsKey(KEY_QIBLA_BEARING)) {
            val value = dataMap.getDouble(KEY_QIBLA_BEARING, Double.NaN)
            if (value.isFinite()) return ((value % 360.0) + 360.0) % 360.0
        }
        if (dataMap.containsKey(KEY_LAT) && dataMap.containsKey(KEY_LON)) {
            val lat = dataMap.getDouble(KEY_LAT, Double.NaN)
            val lon = dataMap.getDouble(KEY_LON, Double.NaN)
            if (lat.isFinite() && lon.isFinite()) {
                return computeMakkahBearing(lat, lon)
            }
        }
        return null
    }

    private fun logWearError(message: String, throwable: Throwable) {
        if (throwable is ApiException) {
            Log.d(TAG, "$message (statusCode=${throwable.statusCode})")
        } else {
            Log.w(TAG, message, throwable)
        }
    }

    companion object {
        private const val TAG = "WearDataSyncManager"

        const val PATH_PRAYER_SCHEDULE = "/nimat/prayer-schedule"
        const val PATH_QIBLA = "/nimat/qibla"
        const val PATH_TASBEEH = "/nimat/tasbeeh"

        private const val KEY_CITY_NAME = "cityName"
        private const val KEY_CITY = "city"
        private const val KEY_NEXT_PRAYER_NAME = "nextPrayerName"
        private const val KEY_NEXT_PRAYER = "nextPrayer"
        private const val KEY_NEXT_PRAYER_TIME = "nextPrayerTime"
        private const val KEY_BEARING = "bearing"
        private const val KEY_QIBLA_BEARING = "qiblaBearing"
        private const val KEY_LAT = "lat"
        private const val KEY_LON = "lon"
        private const val KEY_PHRASE_ID = "phraseId"
        private const val KEY_COUNT = "count"
        private const val KEY_DELTA = "delta"
        private const val KEY_RESET_EPOCH = "resetEpoch"
        private const val KEY_DAILY_PHRASE_COUNTS_JSON = "dailyPhraseCountsJson"
        private const val KEY_TIMESTAMP = "timestamp"

        const val KAABA_LAT = 21.4225
        const val KAABA_LON = 39.8262

        fun computeMakkahBearing(lat: Double, lon: Double): Double {
            if (!lat.isFinite() || !lon.isFinite()) return 0.0
            val lat1 = Math.toRadians(lat)
            val lon1 = Math.toRadians(lon)
            val lat2 = Math.toRadians(KAABA_LAT)
            val lon2 = Math.toRadians(KAABA_LON)
            val dLon = lon2 - lon1

            val y = sin(dLon) * cos(lat2)
            val x = cos(lat1) * sin(lat2) - sin(lat1) * cos(lat2) * cos(dLon)
            if (x == 0.0 && y == 0.0) return 0.0

            val bearingDeg = Math.toDegrees(atan2(y, x))
            return (bearingDeg + 360.0) % 360.0
        }
    }
}
