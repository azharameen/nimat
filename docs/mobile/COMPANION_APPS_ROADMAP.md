# Phase 4 Companion Apps Roadmap (Watches & TV)

Because Capacitor 9 runs inside a WebView, Watch and TV platforms use lightweight **native companion targets** inside the generated `android/` and `ios/` workspaces.

## 1. Wear OS (`android/wear/`)
- **Stack**: Kotlin + Jetpack Compose for Wear OS + Horologist / Tiles API
- **Features**: Next Salah complication & Tile, 5 daily prayer times, wrist-haptic Tasbeeh counter, Qibla direction arrow, daily Adhkar.
- **Data Sync**: Android **Wear Data Layer** (`DataClient` / `MessageClient`) from `com.ibdalabs.nimat`.

## 2. Apple Watch (`ios/WatchApp/`)
- **Stack**: SwiftUI + WidgetKit Complications
- **Features**: Watch-face Next Salah countdown, Prayer times, Digital Crown Tasbeeh with Taptic feedback, Qibla compass.
- **Data Sync**: `WatchConnectivity` (`WCSession`) from `com.ibdalabs.nimat`.
- **Bundle ID**: `com.ibdalabs.nimat.watchkitapp`

## 3. Android TV / Google TV (`android/tv/`)
- **Stack**: Kotlin + Jetpack Compose for TV (10-foot D-pad focus layout)
- **Features**: Living-room / Masjid dashboard (live clock, Hijri date, next Salah countdown, Adhan chime screen), ambient Quran audio recitation.

## 4. Apple tvOS (`ios/TVApp/`)
- **Stack**: SwiftUI for tvOS
- **Features**: Living-room prayer display, Hijri calendar banner, ambient Quran recitation audio.
- **Bundle ID**: `com.ibdalabs.nimat.tv`
