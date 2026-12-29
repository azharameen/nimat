# Nimat TV — Android TV / Google TV Companion

A calm, ad-free, 10-foot living-room and Masjid sanctuary display for **Nimat - Live with Islam**.

> **Note:** This module is intentionally decoupled from `android/settings.gradle`, `android/build.gradle`, and `android/app/*` so the existing Capacitor mobile Android CI build remains 100% unaffected.

## Requirements

- Android Studio (Ladybug or newer recommended)
- Android SDK Platform 35 (`compileSdk = 35`, `minSdk = 26`)
- JDK 17
- An Android TV / Google TV emulator image (API 26–35) or a physical Google TV device with Developer Mode enabled

## Opening & Running in Android Studio

1. Create a standalone TV workspace or temporarily add the module locally (do **not** commit changes to Capacitor's `android/settings.gradle`):
   ```kotlin
   // Local standalone settings.gradle.kts example
   include(":tv")
   project(":tv").projectDir = file("android/tv")
   ```
2. Open the project in Android Studio and let Gradle sync.
3. In **Device Manager**, create or start an **Android TV** or **Google TV** virtual device (1080p / 4K landscape).
4. Select the `tv` run configuration and click **Run** (`com.ibdalabs.nimat.tv/.MainActivity`).
5. Navigate between the 5 daily prayer cards (`Fajr`, `Dhuhr`, `Asr`, `Maghrib`, `Isha`) and the Next Salah hero card using the emulator D-pad controls.

## Deploying to a Physical Google TV Device

1. On Google TV: **Settings → System → About → Android TV OS build** (press 7 times to enable Developer options).
2. Enable **USB debugging** / **Wireless debugging** under **Developer options**.
3. Connect over ADB:
   ```bash
   adb connect <TV_IP_ADDRESS>:5555
   adb install -r android/tv/build/outputs/apk/debug/tv-debug.apk
   ```

## Planned Sync & Data Architecture

In alignment with Nimat's Sacred Pledge, the TV display stays **free, ad-free, and offline-capable**:

- **Local Prayer Calculation:** Replace the initial default schedule in `TvDashboardScreen.kt` with local astronomical calculation (e.g., `adhan-kotlin`) using the user's selected city and calculation method.
- **Optional Firestore Sync:** Optionally pair the TV with a signed-in user's `/users/{userId}` document (read-only settings such as city, calculation method, madhab, and Hijri offset) via a short-lived pairing code, keeping personal worship data isolated and never gating core prayer times on network connectivity.
- **Ambient Masjid Mode:** Add optional gentle Adhan visual notification (no musical instruments) and screen-saver burn-in protection.
