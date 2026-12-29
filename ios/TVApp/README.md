# Nimat — Apple TV Dashboard (`tvOS`)

Standalone SwiftUI 10-foot living-room and Masjid dashboard scaffold for **Nimat - Live with Islam** on Apple TV.

- **Bundle Identifier:** `com.ibdalabs.nimat.tv`
- **Minimum Target:** tvOS 17.0+
- **Sacred Pledge:** 100% free, ad-free, and distraction-free.

> Note: This scaffold is intentionally isolated under `ios/TVApp/` and does **not** modify `ios/App/App.xcodeproj/project.pbxproj` or any Capacitor iOS files.

## Files

- `NimatTVApp.swift` — SwiftUI `@main` app entrypoint (`NimatTVApp`).
- `TVDashboardView.swift` — Living-room / Masjid display featuring:
  - Live ticking clock via `TimelineView(.periodic(from: .now, by: 1.0))` (no manual timer leaks).
  - Prominent Next Salah hero highlight.
  - Focusable 5-prayer row (`Fajr`, `Dhuhr`, `Asr`, `Maghrib`, `Isha`) built for the Siri Remote focus engine.
  - Quranic reflection footer featuring *Surah Ar-Ra'd 13:28* (Arabic RTL + English translation).
- `Info.plist` — Minimal tvOS application configuration.

## Xcode Target Setup

1. Open `ios/App/App.xcodeproj` in Xcode 15+.
2. Select **File → New → Target…** and choose **tvOS → App**.
3. Configure the target:
   - **Product Name:** `NimatTV`
   - **Bundle Identifier:** `com.ibdalabs.nimat.tv`
   - **Interface:** SwiftUI
   - **Language:** Swift
4. Add the files from `ios/TVApp/` to the `NimatTV` target (ensure **Target Membership** is checked only for `NimatTV`).
5. Under the `NimatTV` target's **Info** tab, confirm `Info.plist` is set to `ios/TVApp/Info.plist`.
6. Optional: Add a shared prayer-time feed (iCloud / CloudKit or local Masjid JSON configuration) so living-room and Masjid displays auto-update offline-first with cached schedules.
