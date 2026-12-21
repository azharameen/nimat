# Phase 4 Companion Apps Roadmap (Watches & TV)

Because Capacitor 9 runs inside a WebView, Watch and TV platforms use lightweight **native companion targets** inside the `android/` and `ios/` directories (intentionally decoupled from the Capacitor phone build until opened in Android Studio / Xcode).

## 1. Wear OS (`android/wear/`) — Scaffold Created
- **Stack**: Kotlin + Jetpack Compose for Wear OS + Horologist + `play-services-wearable`
- **Package ID**: `com.ibdalabs.nimat.wear` (`versionName = "1.0.0"`)
- **Features**: Next Salah & 5 prayers summary card, wrist-haptic Tasbeeh counter (33-count target + reset), Qibla indicator card.
- **Data Sync (Planned)**: Android **Wear Data Layer** (`DataClient` / `MessageClient`) from `com.ibdalabs.nimat`.

## 2. Apple Watch (`ios/WatchApp/`) — Scaffold Created
- **Stack**: SwiftUI (WatchKit / watchOS)
- **Bundle ID**: `com.ibdalabs.nimat.watchkitapp` (`1.0.0`)
- **Features**: Prayer summary view, interactive Tasbeeh with phrase picker, 33-count progress ring, and `WKInterfaceDevice` haptics.
- **Data Sync (Planned)**: `WatchConnectivity` (`WCSession`) from `com.ibdalabs.nimat`.

## 3. Android TV / Google TV (`android/tv/`) — Scaffold Created
- **Stack**: Kotlin + Jetpack Compose for TV (`androidx.tv:tv-material`, `LEANBACK_LAUNCHER`)
- **Package ID**: `com.ibdalabs.nimat.tv` (`versionName = "1.0.0"`)
- **Features**: 10-foot living-room / Masjid dashboard (live clock, Hijri/Gregorian date, D-pad-focusable 5 daily prayer cards, Surah Ar-Ra'd 13:28 footer).

## 4. Apple tvOS (`ios/TVApp/`) — Scaffold Created
- **Stack**: SwiftUI for tvOS
- **Bundle ID**: `com.ibdalabs.nimat.tv` (`1.0.0`)
- **Features**: 10-foot living-room / Masjid dashboard (`TimelineView` clock, focusable prayer row, Surah Ar-Ra'd 13:28 footer).
