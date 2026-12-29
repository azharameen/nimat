package com.ibdalabs.nimat.tv.prayer

import java.time.Duration
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.asin
import kotlin.math.atan
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.tan

/**
 * Curated global city preset for offline Android TV prayer time calculation.
 */
data class TvCityPreset(
    val name: String,
    val country: String,
    val lat: Double,
    val lon: Double,
    val timeZoneId: String
) {
    val zoneId: ZoneId
        get() = ZoneId.of(timeZoneId)
}

/**
 * Single prayer or solar event slot in a daily schedule.
 */
data class PrayerSlot(
    val name: String,
    val arabicName: String,
    val time: LocalTime,
    val formattedTime: String,
    val isFard: Boolean = true
)

/**
 * Full daily astronomical prayer schedule for a city and date.
 */
data class DailyPrayerSchedule(
    val city: TvCityPreset,
    val date: LocalDate,
    val fajr: LocalTime,
    val sunrise: LocalTime,
    val dhuhr: LocalTime,
    val asr: LocalTime,
    val maghrib: LocalTime,
    val isha: LocalTime,
    val fajrFormatted: String,
    val sunriseFormatted: String,
    val dhuhrFormatted: String,
    val asrFormatted: String,
    val maghribFormatted: String,
    val ishaFormatted: String
) {
    val fardPrayers: List<PrayerSlot>
        get() = listOf(
            PrayerSlot("Fajr", "الفجر", fajr, fajrFormatted, isFard = true),
            PrayerSlot("Dhuhr", "الظهر", dhuhr, dhuhrFormatted, isFard = true),
            PrayerSlot("Asr", "العصر", asr, asrFormatted, isFard = true),
            PrayerSlot("Maghrib", "المغرب", maghrib, maghribFormatted, isFard = true),
            PrayerSlot("Isha", "العشاء", isha, ishaFormatted, isFard = true)
        )
}

/**
 * Resolved next obligatory prayer and live HH:mm:ss countdown.
 */
data class NextPrayerInfo(
    val name: String,
    val arabicName: String,
    val time: LocalTime,
    val formattedTime: String,
    val countdown: String,
    val remainingSeconds: Long
)

/**
 * Pure Kotlin offline astronomical prayer time calculator.
 *
 * Uses solar declination and equation of time at local solar noon with:
 * - Fajr: 18° depression
 * - Sunrise / Maghrib: 0.833° depression (atmospheric refraction + solar radius)
 * - Dhuhr: solar transit
 * - Asr: Shafi'i 1x shadow length
 * - Isha: 17° depression
 */
object PrayerTimeCalculator {

    private const val FAJR_ANGLE_DEG = -18.0
    private const val SUNRISE_MAGHRIB_ANGLE_DEG = -0.833
    private const val ISHA_ANGLE_DEG = -17.0

    private val timeFormatter: DateTimeFormatter =
        DateTimeFormatter.ofPattern("h:mm a", Locale.ENGLISH)

    val cityPresets: List<TvCityPreset> = listOf(
        TvCityPreset("Makkah", "Saudi Arabia", 21.4225, 39.8262, "Asia/Riyadh"),
        TvCityPreset("Madinah", "Saudi Arabia", 24.4672, 39.6112, "Asia/Riyadh"),
        TvCityPreset("Bengaluru", "India", 12.9716, 77.5946, "Asia/Kolkata"),
        TvCityPreset("London", "United Kingdom", 51.5074, -0.1278, "Europe/London"),
        TvCityPreset("New York", "United States", 40.7128, -74.0060, "America/New_York"),
        TvCityPreset("Riyadh", "Saudi Arabia", 24.7136, 46.6753, "Asia/Riyadh"),
        TvCityPreset("Istanbul", "Turkey", 41.0082, 28.9784, "Europe/Istanbul"),
        TvCityPreset("Kuala Lumpur", "Malaysia", 3.1390, 101.6869, "Asia/Kuala_Lumpur")
    )

    fun calculateDailyPrayers(city: TvCityPreset, date: LocalDate): DailyPrayerSchedule {
        val zoneId = city.zoneId
        val tzOffsetHours = date.atTime(12, 0).atZone(zoneId).offset.totalSeconds / 3600.0

        // Julian Date at local solar noon for accurate daily solar coordinates.
        val jd0 = julianDate(date.year, date.monthValue, date.dayOfMonth)
        val jdNoon = jd0 + 0.5 - city.lon / 360.0
        val d = jdNoon - 2451545.0

        val gDeg = normalizeDegrees(357.529 + 0.98560028 * d)
        val qDeg = normalizeDegrees(280.459 + 0.98564736 * d)
        val gRad = degToRad(gDeg)

        val lDeg = normalizeDegrees(qDeg + 1.915 * sin(gRad) + 0.020 * sin(2.0 * gRad))
        val lRad = degToRad(lDeg)

        val eDeg = 23.439 - 0.00000036 * d
        val eRad = degToRad(eDeg)

        val raHours = normalizeHours(radToDeg(atan2(cos(eRad) * sin(lRad), cos(lRad))) / 15.0)
        val declRad = asin(sin(eRad) * sin(lRad))

        var eqTimeHours = qDeg / 15.0 - raHours
        while (eqTimeHours > 12.0) eqTimeHours -= 24.0
        while (eqTimeHours < -12.0) eqTimeHours += 24.0

        val latRad = degToRad(city.lat)

        val dhuhrHours = 12.0 + tzOffsetHours - (city.lon / 15.0) - eqTimeHours
        val fajrHours = dhuhrHours - hourAngleHours(FAJR_ANGLE_DEG, latRad, declRad)
        val sunriseHours = dhuhrHours - hourAngleHours(SUNRISE_MAGHRIB_ANGLE_DEG, latRad, declRad)

        val asrAltitudeRad = atan(1.0 / (1.0 + tan(abs(latRad - declRad))))
        val asrHours = dhuhrHours + hourAngleHours(radToDeg(asrAltitudeRad), latRad, declRad)

        val maghribHours = dhuhrHours + hourAngleHours(SUNRISE_MAGHRIB_ANGLE_DEG, latRad, declRad)
        val ishaHours = dhuhrHours + hourAngleHours(ISHA_ANGLE_DEG, latRad, declRad)

        val fajrTime = hoursToLocalTime(fajrHours)
        val sunriseTime = hoursToLocalTime(sunriseHours)
        val dhuhrTime = hoursToLocalTime(dhuhrHours)
        val asrTime = hoursToLocalTime(asrHours)
        val maghribTime = hoursToLocalTime(maghribHours)
        val ishaTime = hoursToLocalTime(ishaHours)

        return DailyPrayerSchedule(
            city = city,
            date = date,
            fajr = fajrTime,
            sunrise = sunriseTime,
            dhuhr = dhuhrTime,
            asr = asrTime,
            maghrib = maghribTime,
            isha = ishaTime,
            fajrFormatted = timeFormatter.format(fajrTime),
            sunriseFormatted = timeFormatter.format(sunriseTime),
            dhuhrFormatted = timeFormatter.format(dhuhrTime),
            asrFormatted = timeFormatter.format(asrTime),
            maghribFormatted = timeFormatter.format(maghribTime),
            ishaFormatted = timeFormatter.format(ishaTime)
        )
    }

    fun resolveNextPrayer(schedule: DailyPrayerSchedule, now: ZonedDateTime): NextPrayerInfo {
        val cityZone = schedule.city.zoneId
        val cityNow = now.withZoneSameInstant(cityZone)
        val currentLocalTime = cityNow.toLocalTime()

        val upcoming = schedule.fardPrayers.firstOrNull { it.time.isAfter(currentLocalTime) }
        val (targetSlot, targetDateTime) = if (upcoming != null) {
            upcoming to schedule.date.atTime(upcoming.time).atZone(cityZone)
        } else {
            val tomorrow = schedule.date.plusDays(1)
            val tomorrowSchedule = calculateDailyPrayers(schedule.city, tomorrow)
            val tomorrowFajr = tomorrowSchedule.fardPrayers.first()
            tomorrowFajr to tomorrow.atTime(tomorrowFajr.time).atZone(cityZone)
        }

        val totalSeconds = Duration.between(cityNow, targetDateTime).seconds.coerceAtLeast(0L)
        val hours = totalSeconds / 3600L
        val minutes = (totalSeconds % 3600L) / 60L
        val seconds = totalSeconds % 60L

        return NextPrayerInfo(
            name = targetSlot.name,
            arabicName = targetSlot.arabicName,
            time = targetSlot.time,
            formattedTime = targetSlot.formattedTime,
            countdown = String.format(Locale.US, "%02d:%02d:%02d", hours, minutes, seconds),
            remainingSeconds = totalSeconds
        )
    }

    private fun julianDate(year: Int, month: Int, day: Int): Double {
        var y = year
        var m = month
        if (m <= 2) {
            y -= 1
            m += 12
        }
        val a = floor(y / 100.0)
        val b = 2.0 - a + floor(a / 4.0)
        return floor(365.25 * (y + 4716)) + floor(30.6001 * (m + 1)) + day + b - 1524.5
    }

    private fun hourAngleHours(sunAltitudeDeg: Double, latRad: Double, declRad: Double): Double {
        val numerator = sin(degToRad(sunAltitudeDeg)) - sin(latRad) * sin(declRad)
        val denominator = cos(latRad) * cos(declRad)
        if (abs(denominator) < 1e-10) {
            return 6.0
        }
        val cosHa = (numerator / denominator).coerceIn(-1.0, 1.0)
        return radToDeg(acos(cosHa)) / 15.0
    }

    private fun hoursToLocalTime(hours: Double): LocalTime {
        val normalizedHours = ((hours % 24.0) + 24.0) % 24.0
        val totalMinutes = (normalizedHours * 60.0).roundToInt() % 1440
        val h = totalMinutes / 60
        val m = totalMinutes % 60
        return LocalTime.of(h, m, 0)
    }

    private fun normalizeDegrees(angle: Double): Double = ((angle % 360.0) + 360.0) % 360.0

    private fun normalizeHours(hours: Double): Double = ((hours % 24.0) + 24.0) % 24.0

    private fun degToRad(deg: Double): Double = deg * PI / 180.0

    private fun radToDeg(rad: Double): Double = rad * 180.0 / PI
}
