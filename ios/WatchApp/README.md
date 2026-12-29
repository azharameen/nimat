# Nimat — Apple Watch Companion App (`watchOS`)

Standalone SwiftUI companion scaffold for **Nimat - Live with Islam** on Apple Watch.

- **Bundle Identifier:** `com.ibdalabs.nimat.watchkitapp`
- **Parent iOS App Bundle Identifier:** `com.ibdalabs.nimat`
- **Minimum Target:** watchOS 10.0+
- **Sacred Pledge:** 100% free, ad-free, and offline-capable.

> Note: This scaffold is intentionally isolated under `ios/WatchApp/` and does **not** modify `ios/App/App.xcodeproj/project.pbxproj` or any Capacitor iOS files.

## Files

- `NimatWatchApp.swift` — SwiftUI `@main` app entrypoint (`NimatWatchApp`).
- `WatchContentView.swift` — `TabView` containing:
  - `PrayerSummaryView`: 5 daily prayers (`Fajr`, `Dhuhr`, `Asr`, `Maghrib`, `Isha`) with Next Salah highlight, ready for `WatchConnectivity` sync.
  - `TasbeehView`: Interactive dhikr counter with phrase picker (*SubhanAllah*, *Alhamdulillah*, *Allahu Akbar*), 33-count target, reset, and `WKInterfaceDevice.current().play(.click)` haptic feedback (`.success` on completing 33).
- `Info.plist` — Minimal watchOS application configuration (`WKApplication = true`).

## Xcode Target Setup

1. Open `ios/App/App.xcodeproj` in Xcode 15+.
2. Select **File → New → Target…** and choose **watchOS → App**.
3. Configure the target:
   - **Product Name:** `NimatWatch`
   - **Bundle Identifier:** `com.ibdalabs.nimat.watchkitapp`
   - **Companion App Bundle Identifier:** `com.ibdalabs.nimat`
   - **Interface:** SwiftUI
   - **Language:** Swift
4. Replace the generated files with the files in `ios/WatchApp/` (or drag them into the new target ensuring **Target Membership** is checked only for `NimatWatch`).
5. Under the `NimatWatch` target's **Info** tab, confirm `Info.plist` is set to `ios/WatchApp/Info.plist` and `WKApplication` is `YES`.
6. Optionally add **App Groups** / **Background Modes** if adding WidgetKit complications later.

## Wiring `WatchConnectivity` Sync

The prayer summary currently displays placeholder reference times clearly marked as ready for sync. To connect live prayer times from the iOS Capacitor app (`com.ibdalabs.nimat`):

1. Add `WatchConnectivity` (`WCSession`) activation inside a shared `ObservableObject` (e.g., `WatchPrayerSyncStore`) on watchOS.
2. On the iOS app side, expose a lightweight Capacitor plugin or native bridge that sends daily prayer times via `WCSession.default.updateApplicationContext(_:)`:
   ```json
   {
     "location": "Local",
     "hijriDate": "…",
     "updatedAt": 1730000000,
     "prayers": [
       { "name": "Fajr", "time": "05:18", "isNext": false }
     ]
   }
   ```
3. Persist the latest payload in `UserDefaults` (or App Group defaults) on watchOS so prayer times remain available offline when the iPhone is out of range.
