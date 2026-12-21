# Nimat — Wear OS Companion App (Phase 4 Scaffold)

A lightweight, ad-free, offline-first **Wear OS** companion app scaffold for **Nimat - Live with Islam** (*Learn · Worship · Inspire*).

> **Build isolation notice:** This directory (`android/wear/`) is intentionally **not** wired into `android/settings.gradle`, `android/build.gradle`, or `android/app/*` so the existing Capacitor Android CI build remains 100% unaffected.

## What Is Included

| File | Purpose |
| --- | --- |
| `build.gradle.kts` | Standalone Wear OS application module (`com.ibdalabs.nimat.wear`, `minSdk = 30`, `compileSdk = 35`, `versionName = "1.0.0"`) with Compose, Wear Material3, and Horologist dependencies. |
| `src/main/AndroidManifest.xml` | Watch hardware feature, `VIBRATE` permission, standalone watch metadata, and launcher `MainActivity`. |
| `src/main/java/com/ibdalabs/nimat/wear/MainActivity.kt` | `ComponentActivity` entrypoint with calm emerald/sand theme (`#0F5C45`, `#0B1210`, `#F7EFDB`). |
| `src/main/java/com/ibdalabs/nimat/wear/ui/WearHomeScreen.kt` | `ScalingLazyColumn` UI with Next Salah & 5 daily prayers summary (placeholder until synced), interactive Tasbeeh counter (33-count target, dhikr cycling, haptics), and Qibla quick indicator. |

## Prerequisites

- **Android Studio** Ladybug (or newer) with Wear OS emulator image (API 30–35).
- **JDK 17**.
- **Android SDK 35** (matching `compileSdk = 35` in `build.gradle.kts`).

## Integrating Into Android Studio (When Ready)

1. In `android/settings.gradle`, add the module include (only on a Wear OS branch or after verifying CI):
   ```groovy
   include ':wear'
   ```
2. Ensure Kotlin and Compose Compiler Gradle plugins are declared in your root build / version catalog:
   - `com.android.application`
   - `org.jetbrains.kotlin.android`
   - `org.jetbrains.kotlin.plugin.compose`
3. Sync Gradle in Android Studio, select the `wear` run configuration, and deploy to a Wear OS emulator or paired watch.

## Planned Wear Data Layer Sync

Currently the prayer schedule and Qibla bearing are clearly marked as **local placeholder values** until phone-to-watch sync is wired up via `com.google.android.gms:play-services-wearable`.

Suggested data paths between the Capacitor Android app and Wear OS companion:

| Path | Direction | Payload |
| --- | --- | --- |
| `/nimat/prayer-schedule` | Phone → Watch (`DataClient`) | Today's 5 prayer times, calculation method, Hijri date, and last updated timestamp. |
| `/nimat/qibla` | Phone → Watch (`DataClient`) | Qibla bearing in degrees from North and city/region label. |
| `/nimat/tasbeeh` | Watch ↔ Phone (`MessageClient` / `DataClient`) | Active dhikr phrase key, count, and daily total (never overwrites offline counts silently). |

## Sacred Core Pledge

The Wear OS companion follows the same Nimat guardrails:
- **100% ad-free, offline-capable, and privacy-respecting.**
- **No fatwa generation or unverified religious claims.**
- **Respectful Islamic copy** and calm, distraction-free typography suitable for worship.
