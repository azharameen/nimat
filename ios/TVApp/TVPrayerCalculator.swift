import Foundation

// MARK: - City Presets

struct TVCityPreset: Identifiable, Hashable, CaseIterable {
    let id: String
    let name: String
    let arabicName: String
    let country: String
    let latitude: Double
    let longitude: Double
    let timeZoneIdentifier: String

    var timeZone: TimeZone {
        TimeZone(identifier: timeZoneIdentifier) ?? .current
    }

    static let makkah = TVCityPreset(
        id: "makkah",
        name: "Makkah",
        arabicName: "مكة المكرمة",
        country: "Saudi Arabia",
        latitude: 21.4225,
        longitude: 39.8262,
        timeZoneIdentifier: "Asia/Riyadh"
    )

    static let madinah = TVCityPreset(
        id: "madinah",
        name: "Madinah",
        arabicName: "المدينة المنورة",
        country: "Saudi Arabia",
        latitude: 24.5247,
        longitude: 39.5692,
        timeZoneIdentifier: "Asia/Riyadh"
    )

    static let bengaluru = TVCityPreset(
        id: "bengaluru",
        name: "Bengaluru",
        arabicName: "بنغالور",
        country: "India",
        latitude: 12.9716,
        longitude: 77.5946,
        timeZoneIdentifier: "Asia/Kolkata"
    )

    static let london = TVCityPreset(
        id: "london",
        name: "London",
        arabicName: "لندن",
        country: "United Kingdom",
        latitude: 51.5074,
        longitude: -0.1278,
        timeZoneIdentifier: "Europe/London"
    )

    static let newYork = TVCityPreset(
        id: "new_york",
        name: "New York",
        arabicName: "نيويورك",
        country: "United States",
        latitude: 40.7128,
        longitude: -74.0060,
        timeZoneIdentifier: "America/New_York"
    )

    static let riyadh = TVCityPreset(
        id: "riyadh",
        name: "Riyadh",
        arabicName: "الرياض",
        country: "Saudi Arabia",
        latitude: 24.7136,
        longitude: 46.6753,
        timeZoneIdentifier: "Asia/Riyadh"
    )

    static let istanbul = TVCityPreset(
        id: "istanbul",
        name: "Istanbul",
        arabicName: "إسطنبول",
        country: "Türkiye",
        latitude: 41.0082,
        longitude: 28.9784,
        timeZoneIdentifier: "Europe/Istanbul"
    )

    static let kualaLumpur = TVCityPreset(
        id: "kuala_lumpur",
        name: "Kuala Lumpur",
        arabicName: "كوالالمبور",
        country: "Malaysia",
        latitude: 3.1390,
        longitude: 101.6869,
        timeZoneIdentifier: "Asia/Kuala_Lumpur"
    )

    static let allCases: [TVCityPreset] = [
        .makkah,
        .madinah,
        .bengaluru,
        .london,
        .newYork,
        .riyadh,
        .istanbul,
        .kualaLumpur
    ]

    static func byID(_ id: String) -> TVCityPreset {
        allCases.first(where: { $0.id == id }) ?? .makkah
    }
}

// MARK: - Calculated Schedule Models

struct TVCalculatedTimes {
    let fajr: Date
    let sunrise: Date
    let dhuhr: Date
    let asr: Date
    let maghrib: Date
    let isha: Date
}

struct TVResolvedPrayerSchedule {
    let prayers: [TVPrayerItem]
    let nextPrayer: TVPrayerItem
    let nextPrayerDate: Date
    let sunriseTime: String
    let countdown: String
}

// MARK: - Pure Swift Astronomical Prayer Calculator

enum TVPrayerCalculator {
    private static let fajrAngleDegrees = 18.0
    private static let ishaAngleDegrees = 17.0
    private static let sunriseSunsetAngleDegrees = 0.833

    /// Calculates Fajr, Sunrise, Dhuhr, Asr (Standard/Shafi'i), Maghrib, and Isha
    /// for a given city and calendar date using solar declination and equation of time.
    static func calculateTimes(for city: TVCityPreset, on date: Date) -> TVCalculatedTimes {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = city.timeZone

        let components = calendar.dateComponents([.year, .month, .day], from: date)
        let year = components.year ?? 2026
        let month = components.month ?? 1
        let day = components.day ?? 1

        let startOfDay = calendar.startOfDay(for: date)
        let noonForTZ = startOfDay.addingTimeInterval(12.0 * 3600.0)
        let tzOffsetHours = Double(city.timeZone.secondsFromGMT(for: noonForTZ)) / 3600.0

        // Julian day at local noon
        let jd = julianDay(year: year, month: month, day: day) + 0.5 - tzOffsetHours / 24.0
        let d = jd - 2451545.0

        // Solar coordinates
        let gDeg = normalizeDegrees(357.529 + 0.98560028 * d)
        let qDeg = normalizeDegrees(280.459 + 0.98564736 * d)
        let gRad = degToRad(gDeg)

        let lDeg = normalizeDegrees(qDeg + 1.915 * sin(gRad) + 0.020 * sin(2.0 * gRad))
        let lRad = degToRad(lDeg)

        let eDeg = 23.439 - 0.00000036 * d
        let eRad = degToRad(eDeg)

        let raRad = atan2(cos(eRad) * sin(lRad), cos(lRad))
        let raHours = normalizeHours(radToDeg(raRad) / 15.0)
        let declRad = asin(sin(eRad) * sin(lRad))

        var eqTimeHours = (qDeg / 15.0) - raHours
        if eqTimeHours > 12.0 { eqTimeHours -= 24.0 }
        if eqTimeHours < -12.0 { eqTimeHours += 24.0 }

        let dhuhrHours = 12.0 + tzOffsetHours - (city.longitude / 15.0) - eqTimeHours
        let latRad = degToRad(city.latitude)

        let fajrHours = sunDepressionTime(
            angleDegrees: fajrAngleDegrees,
            dhuhrHours: dhuhrHours,
            latRad: latRad,
            declRad: declRad,
            isMorning: true
        )
        let sunriseHours = sunDepressionTime(
            angleDegrees: sunriseSunsetAngleDegrees,
            dhuhrHours: dhuhrHours,
            latRad: latRad,
            declRad: declRad,
            isMorning: true
        )
        let asrHours = asrTime(
            shadowFactor: 1.0,
            dhuhrHours: dhuhrHours,
            latRad: latRad,
            declRad: declRad
        )
        let maghribHours = sunDepressionTime(
            angleDegrees: sunriseSunsetAngleDegrees,
            dhuhrHours: dhuhrHours,
            latRad: latRad,
            declRad: declRad,
            isMorning: false
        )
        let ishaHours = sunDepressionTime(
            angleDegrees: ishaAngleDegrees,
            dhuhrHours: dhuhrHours,
            latRad: latRad,
            declRad: declRad,
            isMorning: false
        )

        return TVCalculatedTimes(
            fajr: startOfDay.addingTimeInterval(fajrHours * 3600.0),
            sunrise: startOfDay.addingTimeInterval(sunriseHours * 3600.0),
            dhuhr: startOfDay.addingTimeInterval(dhuhrHours * 3600.0),
            asr: startOfDay.addingTimeInterval(asrHours * 3600.0),
            maghrib: startOfDay.addingTimeInterval(maghribHours * 3600.0),
            isha: startOfDay.addingTimeInterval(ishaHours * 3600.0)
        )
    }

    /// Resolves today's prayer schedule, identifies the active Next Salah (rolling over
    /// to tomorrow's Fajr after Isha), and formats a live `HH:mm:ss` countdown.
    static func resolveNextPrayer(for city: TVCityPreset, at now: Date = Date()) -> TVResolvedPrayerSchedule {
        let today = calculateTimes(for: city, on: now)

        let orderedToday: [(id: String, name: String, arabic: String, date: Date)] = [
            ("fajr", "Fajr", "الفجر", today.fajr),
            ("dhuhr", "Dhuhr", "الظهر", today.dhuhr),
            ("asr", "Asr", "العصر", today.asr),
            ("maghrib", "Maghrib", "المغرب", today.maghrib),
            ("isha", "Isha", "العشاء", today.isha)
        ]

        let upcomingToday = orderedToday.first(where: { $0.date > now })

        let nextID: String
        let nextTargetDate: Date
        let nextTomorrowFajrItem: TVPrayerItem?

        if let upcoming = upcomingToday {
            nextID = upcoming.id
            nextTargetDate = upcoming.date
            nextTomorrowFajrItem = nil
        } else {
            var calendar = Calendar(identifier: .gregorian)
            calendar.timeZone = city.timeZone
            let tomorrowDate = calendar.date(byAdding: .day, value: 1, to: now) ?? now.addingTimeInterval(86400)
            let tomorrow = calculateTimes(for: city, on: tomorrowDate)
            nextID = "fajr"
            nextTargetDate = tomorrow.fajr
            nextTomorrowFajrItem = TVPrayerItem(
                id: "fajr",
                name: "Fajr",
                arabicName: "الفجر",
                time: formatClock(tomorrow.fajr, timeZone: city.timeZone),
                isNext: true
            )
        }

        let items: [TVPrayerItem] = orderedToday.map { entry in
            TVPrayerItem(
                id: entry.id,
                name: entry.name,
                arabicName: entry.arabic,
                time: formatClock(entry.date, timeZone: city.timeZone),
                isNext: upcomingToday != nil && entry.id == nextID
            )
        }

        let heroNext = nextTomorrowFajrItem
            ?? items.first(where: { $0.isNext })
            ?? items[0]

        return TVResolvedPrayerSchedule(
            prayers: items,
            nextPrayer: heroNext,
            nextPrayerDate: nextTargetDate,
            sunriseTime: formatClock(today.sunrise, timeZone: city.timeZone),
            countdown: formatCountdown(from: now, to: nextTargetDate)
        )
    }

    static func formatClock(_ date: Date, timeZone: TimeZone) -> String {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = timeZone
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "HH:mm"
        return formatter.string(from: date)
    }

    static func formatCountdown(from now: Date, to target: Date) -> String {
        let totalSeconds = max(0, Int(target.timeIntervalSince(now).rounded(.down)))
        let hours = totalSeconds / 3600
        let minutes = (totalSeconds % 3600) / 60
        let seconds = totalSeconds % 60
        return String(format: "%02d:%02d:%02d", hours, minutes, seconds)
    }

    // MARK: - Astronomical Helpers

    private static func julianDay(year: Int, month: Int, day: Int) -> Double {
        var y = year
        var m = month
        if m <= 2 {
            y -= 1
            m += 12
        }
        let a = floor(Double(y) / 100.0)
        let b = 2.0 - a + floor(a / 4.0)
        return floor(365.25 * Double(y + 4716))
            + floor(30.6001 * Double(m + 1))
            + Double(day) + b - 1524.5
    }

    private static func sunDepressionTime(
        angleDegrees: Double,
        dhuhrHours: Double,
        latRad: Double,
        declRad: Double,
        isMorning: Bool
    ) -> Double {
        let angleRad = degToRad(angleDegrees)
        let numerator = -sin(angleRad) - sin(latRad) * sin(declRad)
        let denominator = cos(latRad) * cos(declRad)
        let cosHA = max(-1.0, min(1.0, numerator / denominator))
        let haHours = radToDeg(acos(cosHA)) / 15.0
        return isMorning ? (dhuhrHours - haHours) : (dhuhrHours + haHours)
    }

    private static func asrTime(
        shadowFactor: Double,
        dhuhrHours: Double,
        latRad: Double,
        declRad: Double
    ) -> Double {
        let altitudeRad = atan(1.0 / (shadowFactor + tan(abs(latRad - declRad))))
        let numerator = sin(altitudeRad) - sin(latRad) * sin(declRad)
        let denominator = cos(latRad) * cos(declRad)
        let cosHA = max(-1.0, min(1.0, numerator / denominator))
        let haHours = radToDeg(acos(cosHA)) / 15.0
        return dhuhrHours + haHours
    }

    private static func degToRad(_ degrees: Double) -> Double {
        degrees * .pi / 180.0
    }

    private static func radToDeg(_ radians: Double) -> Double {
        radians * 180.0 / .pi
    }

    private static func normalizeDegrees(_ degrees: Double) -> Double {
        let mod = degrees.truncatingRemainder(dividingBy: 360.0)
        return mod < 0 ? mod + 360.0 : mod
    }

    private static func normalizeHours(_ hours: Double) -> Double {
        let mod = hours.truncatingRemainder(dividingBy: 24.0)
        return mod < 0 ? mod + 24.0 : mod
    }
}
