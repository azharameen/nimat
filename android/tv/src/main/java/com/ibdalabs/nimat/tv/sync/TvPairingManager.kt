package com.ibdalabs.nimat.tv.sync

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

data class TvPairedScheduleCache(
    val displayTitle: String,
    val displayMode: String,
    val cityName: String,
    val latitude: Double,
    val longitude: Double,
    val timeZone: String?,
    val masjidNotice: String,
    val jumuahTime: String,
    val cachedAtMs: Long,
)

data class TvPairingInitResult(
    val sessionId: String,
    val code: String,
    val pollSecret: String,
    val qrUri: String,
    val expiresAt: Long,
)

class TvPairingManager(context: Context) {

    private val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun getOrCreateTvDeviceId(): String {
        val existing = prefs.getString(KEY_TV_DEVICE_ID, null)
        if (!existing.isNullOrBlank()) return existing
        val created = "tv_and_${java.util.UUID.randomUUID().toString().replace("-", "").take(16)}"
        prefs.edit().putString(KEY_TV_DEVICE_ID, created).apply()
        return created
    }

    fun getChannelToken(): String? = prefs.getString(KEY_CHANNEL_TOKEN, null)

    fun loadCachedSchedule(): TvPairedScheduleCache? {
        val raw = prefs.getString(KEY_CACHED_SCHEDULE, null) ?: return null
        return try {
            val json = JSONObject(raw)
            val cachedAtMs = json.optLong("cachedAtMs", 0L)
            if (System.currentTimeMillis() - cachedAtMs > CACHE_TTL_MS) {
                null
            } else {
                TvPairedScheduleCache(
                    displayTitle = json.optString("displayTitle", "Nimat TV"),
                    displayMode = json.optString("displayMode", "household"),
                    cityName = json.optString("cityName", "Makkah"),
                    latitude = json.optDouble("latitude", 21.4225),
                    longitude = json.optDouble("longitude", 39.8262),
                    timeZone = json.optString("timeZone", "").ifBlank { null },
                    masjidNotice = json.optString("masjidNotice", ""),
                    jumuahTime = json.optString("jumuahTime", ""),
                    cachedAtMs = cachedAtMs,
                )
            }
        } catch (_: Exception) {
            null
        }
    }

    fun unpair() {
        prefs.edit()
            .remove(KEY_CHANNEL_TOKEN)
            .remove(KEY_CACHED_SCHEDULE)
            .apply()
    }

    suspend fun initPairing(apiBaseUrl: String): TvPairingInitResult? = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().apply {
                put("tvDeviceId", getOrCreateTvDeviceId())
                put("tvPlatform", "android_tv")
                put("appVersion", "1.0.0")
            }
            val resp = postJson("$apiBaseUrl/api/tv/pair/init", body) ?: return@withContext null
            TvPairingInitResult(
                sessionId = resp.getString("sessionId"),
                code = resp.getString("code"),
                pollSecret = resp.getString("pollSecret"),
                qrUri = resp.optString("qrUri", ""),
                expiresAt = resp.optLong("expiresAt", System.currentTimeMillis() + 300_000L),
            )
        } catch (_: Exception) {
            null
        }
    }

    suspend fun pollPairing(
        apiBaseUrl: String,
        sessionId: String,
        pollSecret: String,
    ): TvPairedScheduleCache? = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().apply {
                put("sessionId", sessionId)
                put("pollSecret", pollSecret)
            }
            val resp = postJson("$apiBaseUrl/api/tv/pair/poll", body) ?: return@withContext null
            if (resp.optString("status") != "paired") return@withContext null

            val token = resp.optString("tvChannelToken", "")
            val channelId = resp.optString("channelId", "")
            val schedule = resp.optJSONObject("schedule") ?: return@withContext null
            if (token.isBlank()) return@withContext null

            val parsed = parseSchedule(schedule)
            prefs.edit()
                .putString(KEY_CHANNEL_TOKEN, token)
                .putString(KEY_CACHED_SCHEDULE, serializeSchedule(parsed).toString())
                .apply()

            if (channelId.isNotBlank()) {
                val ackBody = JSONObject().apply {
                    put("sessionId", sessionId)
                    put("pollSecret", pollSecret)
                    put("ackChannelId", channelId)
                }
                postJson("$apiBaseUrl/api/tv/pair/poll", ackBody)
            }
            parsed
        } catch (_: Exception) {
            null
        }
    }

    suspend fun refreshSchedule(apiBaseUrl: String): TvPairedScheduleCache? = withContext(Dispatchers.IO) {
        val token = getChannelToken() ?: return@withContext loadCachedSchedule()
        try {
            val conn = (URL("$apiBaseUrl/api/tv/schedule").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 8_000
                readTimeout = 8_000
                setRequestProperty("Authorization", "Bearer $token")
            }
            val code = conn.responseCode
            if (code == 401) {
                unpair()
                return@withContext null
            }
            if (code !in 200..299) {
                return@withContext loadCachedSchedule()
            }
            val text = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
            val json = JSONObject(text)
            val schedule = json.optJSONObject("schedule") ?: return@withContext loadCachedSchedule()
            val parsed = parseSchedule(schedule)
            prefs.edit().putString(KEY_CACHED_SCHEDULE, serializeSchedule(parsed).toString()).apply()
            parsed
        } catch (_: Exception) {
            loadCachedSchedule()
        }
    }

    private fun parseSchedule(schedule: JSONObject): TvPairedScheduleCache {
        val loc = schedule.optJSONObject("location")
        return TvPairedScheduleCache(
            displayTitle = schedule.optString("displayTitle", "Nimat TV"),
            displayMode = schedule.optString("displayMode", "household"),
            cityName = loc?.optString("name", "Makkah") ?: "Makkah",
            latitude = loc?.optDouble("latitude", 21.4225) ?: 21.4225,
            longitude = loc?.optDouble("longitude", 39.8262) ?: 39.8262,
            timeZone = loc?.optString("timeZone", "")?.ifBlank { null },
            masjidNotice = schedule.optString("masjidNotice", ""),
            jumuahTime = schedule.optString("jumuahTime", ""),
            cachedAtMs = System.currentTimeMillis(),
        )
    }

    private fun serializeSchedule(item: TvPairedScheduleCache): JSONObject = JSONObject().apply {
        put("displayTitle", item.displayTitle)
        put("displayMode", item.displayMode)
        put("cityName", item.cityName)
        put("latitude", item.latitude)
        put("longitude", item.longitude)
        put("timeZone", item.timeZone ?: "")
        put("masjidNotice", item.masjidNotice)
        put("jumuahTime", item.jumuahTime)
        put("cachedAtMs", item.cachedAtMs)
    }

    private fun postJson(urlStr: String, body: JSONObject): JSONObject? {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            doOutput = true
            connectTimeout = 8_000
            readTimeout = 8_000
            setRequestProperty("Content-Type", "application/json")
        }
        OutputStreamWriter(conn.outputStream).use { it.write(body.toString()) }
        val code = conn.responseCode
        if (code !in 200..299) return null
        val text = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
        return JSONObject(text)
    }

    companion object {
        private const val PREFS_NAME = "nimat_tv_pairing_v1"
        private const val KEY_TV_DEVICE_ID = "tv_device_id"
        private const val KEY_CHANNEL_TOKEN = "tv_channel_token"
        private const val KEY_CACHED_SCHEDULE = "tv_cached_schedule"
        private const val CACHE_TTL_MS = 30L * 24L * 60L * 60L * 1000L // 30 days
    }
}
