# Phase 4 Companion Apps Roadmap (Watches & TV)

> **Full Multi-Device Plan**: See [`MULTI_DEVICE_ARCHITECTURE_AND_ROADMAP.md`](../architecture/MULTI_DEVICE_ARCHITECTURE_AND_ROADMAP.md) for the complete 8-tier capability matrix, Watch/TV linking & sync payload contracts, conflict-resolution rules, Linked Devices UI spec, and phased daily-life Deen companion roadmap.

Because Capacitor 9 runs inside a WebView, Watch and TV platforms use lightweight **native companion targets** inside the `android/` and `ios/` directories (intentionally decoupled from the Capacitor phone build until opened in Android Studio / Xcode).

## 1. Wear OS (`android/wear/`) — Scaffold Created
- **Stack**: Kotlin + Jetpack Compose for Wear OS + Horologist + `play-services-wearable`
- **Package ID**: `com.ibdalabs.nimat.wear` (`versionName = "1.0.0"`)
- **Features**: Next Salah & 5 prayers summary card, wrist-haptic Tasbeeh counter (33-count target + reset), Qibla bearing & cardinal indicator.
- **Data Sync (Implemented)**: `WearDataSyncManager.kt` using Android **Wear Data Layer** (`/nimat/prayer-schedule`, `/nimat/qibla`, `/nimat/tasbeeh`) + `computeMakkahBearing`.

## 2. Apple Watch (`ios/WatchApp/`) — Scaffold + `WatchConnectivity` Sync
- **Stack**: SwiftUI (WatchKit / watchOS)
- **Bundle ID**: `com.ibdalabs.nimat.watchkitapp` (`1.0.0`)
- **Features**: Prayer summary view, Qibla bearing card, interactive Tasbeeh with phrase picker, 33-count progress ring, and `WKInterfaceDevice` haptics.
- **Data Sync (Implemented)**: `WatchSyncManager.swift` using `WatchConnectivity` (`WCSession`) + `UserDefaults` offline cache + `computeMakkahBearing`.

## 3. Android TV / Google TV (`android/tv/`) — Offline Prayer Calculator + Dashboard
- **Stack**: Kotlin + Jetpack Compose for TV (`androidx.tv:tv-material`, `LEANBACK_LAUNCHER`)
- **Package ID**: `com.ibdalabs.nimat.tv` (`versionName = "1.0.0"`)
- **Features**: `PrayerTimeCalculator.kt` (astronomical Fajr–Isha + Sunrise across 8 city presets), live `HH:mm:ss` Next Salah countdown, D-pad-focusable `CitySwitcherBar`, Hijri/Gregorian date, and Surah Ar-Ra'd 13:28 footer.

## 4. Apple tvOS (`ios/TVApp/`) — Offline Prayer Calculator + Dashboard
- **Stack**: SwiftUI for tvOS
- **Bundle ID**: `com.ibdalabs.nimat.tv` (`1.0.0`)
- **Features**: `TVPrayerCalculator.swift` (astronomical Fajr–Isha + Sunrise across 8 city presets), live `HH:mm:ss` Next Salah countdown, Siri Remote focusable city picker, `TimelineView` clock, and Surah Ar-Ra'd 13:28 footer.
