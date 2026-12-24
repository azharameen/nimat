# Firebase Apps, GitHub Secrets & Environment Setup (`com.ibdalabs.nimat`)

> **Organization App ID Standard (Ibda Labs)**
> - **Production**: `com.ibdalabs.nimat` (baseline version: **`1.0.0`** across all platforms; `1.0.0-dev.<run>` on `main`)
> - **Development (Android side-by-side)**: `com.ibdalabs.nimat.debug`
> - **Firebase Project**: `nimat-ai` (single project with isolated Dev vs. Prod Firestore databases; see [ADR-0016](../decisions/0016-single-project-nimat-ai-dual-app-release.md))

---

## 1. Do I Need Firebase Apps for Every Platform & Device?

**No.** Only register apps that run a **native Firebase SDK directly** with their own distinct package/bundle ID:

| Platform / Device | Separate Firebase App Needed? | Reason |
| --- | --- | --- |
| **Web (Dev — AI Studio / Local)** | **Already exists** (`…a740fe`) | Pinned in `firebase-applet-config.json` → dev Firestore DB `ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438`. |
| **Web (Prod — Firebase App Hosting)** | **Yes (`nimat-web`)** | Live production site + API server → `(default)` Standard Firestore DB. |
| **Desktop (Windows, macOS, Linux — Tauri v2)** | **No** | Tauri wraps the exact same `dist/` web bundle, so it reuses the Web Firebase app (`nimat-web` for Prod, dev web app for Dev). |
| **Android (Prod)** | **Yes** (`com.ibdalabs.nimat`) | Native Android Play Store app with Release SHA-1 & SHA-256. |
| **Android (Dev / QA)** | **Yes** (`com.ibdalabs.nimat.debug`) | Lets Dev & Prod install side-by-side on the same phone; uses Debug SHA-1 & SHA-256 + Firebase App Distribution. |
| **iOS & iPadOS (Prod)** | **Yes** (`com.ibdalabs.nimat`) | Native iOS App Store / TestFlight app. |
| **iOS (Dev)** | Optional | Only create `com.ibdalabs.nimat.debug` if you want Dev & Prod iOS apps installed side-by-side. |
| **Wear OS Watch** | **No** (companion) | Syncs with the Android phone app via Wear Data Layer. *(Only register a separate Firebase app if shipped as a standalone watch app with a different package ID.)* |
| **Apple Watch (watchOS)** | **No** (companion) | Syncs with the iPhone app via `WatchConnectivity` (`WCSession`). |
| **Android TV / Google TV** | **No** (if same package ID) | Only register `com.ibdalabs.nimat.tv` if TV ships with its own package ID and calls Firebase SDK directly. |
| **Apple tvOS** | **Optional** (Phase 4) | Only register `com.ibdalabs.nimat.tv` if tvOS calls Firebase SDK directly. |

---

## 2. Step-by-Step Firebase Console Setup (`nimat-ai`)

Open **Firebase Console → `nimat-ai` → Project Settings → Your apps**:

1. *(Optional cleanup)* Delete the old legacy Android app (`com.ai.afazs.nimat`) once you no longer need it.
2. **Add Android App (Production)**:
   - Package name: **`com.ibdalabs.nimat`**
   - Add your new **Release Upload Keystore** SHA-1 & SHA-256 (and later Play App Signing SHA-1 & SHA-256 from Google Play Console).
3. **Add Android App (Development / QA)**:
   - Package name: **`com.ibdalabs.nimat.debug`**
   - Add your **Debug Keystore** SHA-1 & SHA-256:
     ```powershell
     keytool -list -v -keystore "$env:USERPROFILE\.android\debug.keystore" -alias androiddebugkey -storepass android
     ```
4. **Download `google-services.json`**:
   - Download it **after** adding both `com.ibdalabs.nimat` and `com.ibdalabs.nimat.debug` so **one file** contains both Android apps.
   - Keep locally at `android/app/google-services.json` (git-ignored — **never commit** to your public repo).
5. **Add iOS App (Production)**:
   - Bundle ID: **`com.ibdalabs.nimat`**
   - Download `GoogleService-Info.plist` and keep locally at `ios/App/App/GoogleService-Info.plist` (git-ignored).
6. **Set up Firebase App Distribution**:
   - Go to **Release & Monitor → App Distribution**.
   - Select **`com.ibdalabs.nimat.debug`** in the top app selector dropdown and click **Get started** *(required once per new Android app to avoid `HTTP 400: Precondition check failed`)*.
   - Open **Testers & Groups**, create a group named **`internal-qa`**, and add your tester email(s).
7. **First Google Play Upload Note (`com.ibdalabs.nimat`)**:
   - Google Play requires the **very first `.aab`** for a brand-new package name (`com.ibdalabs.nimat`) to be uploaded **manually once** in Play Console (Internal Testing). Subsequent uploads run automatically via GitHub Actions.
   - After that first upload, copy **Google Play App Signing SHA-1 & SHA-256** into Firebase Console → **`com.ibdalabs.nimat`** so Google Sign-In works for Play Store installs.

---

## 3. GitHub Environment Secrets & Variables Reference

Configure these under **GitHub Repository → Settings → Environments**. Names match `.github/workflows/*.yml` **character-for-character**.

### A. `development` Environment (used by `.github/workflows/ci-dev.yml` on `main`)

| Type | Exact Name | Where to Find / Generate Value |
| --- | --- | --- |
| **Variable** | `ENABLE_ANDROID_APPDIST` | Set to `true` (set `false` anytime to pause `main` debug APK builds). |
| **Variable** | `VITE_FIREBASE_MEASUREMENT_ID` | Optional GA4 measurement ID (e.g. `G-EP5ZW8QXFR`) to activate JS Analytics on dev Web/Android/Desktop builds. |
| **Variable** | `VITE_DESKTOP_GOOGLE_CLIENT_ID` | Google Cloud **Desktop App** OAuth Client ID for Tauri system-browser PKCE sign-in. |
| **Secret** | `ANDROID_DEBUG_KEYSTORE_BASE64` | Base64 of your **persistent local debug keystore** (`~/.android/debug.keystore`) whose SHA-1 is registered under `com.ibdalabs.nimat.debug`. **Required** so CI does not generate a random ephemeral SHA-1 causing `[16] Account reauth failed`. |
| **Secret** | `GOOGLE_SERVICES_JSON_BASE64` | Base64 of `android/app/google-services.json` (contains both `com.ibdalabs.nimat` and `.debug`). |
| **Secret** | `FIREBASE_APP_DIST_APP_ID_DEV` | Firebase Console → Project Settings → Your apps → **`com.ibdalabs.nimat.debug`** → **App ID** (`1:678270213339:android:...`). |
| **Secret** | `FIREBASE_SERVICE_ACCOUNT_DEV` | **Raw JSON** key of dedicated service account **`github-actions-appdist-dev`** (see Section 3C below). |
| **Secret** *(Desktop — optional)* | `NIMAT_DESKTOP_GOOGLE_CLIENT_SECRET` | Only needed if Google's token endpoint returns `client_secret is missing` for your Desktop App OAuth client. |

### B. `production` Environment (used by `deploy-prod.yml` & `release-multiplatform.yml` on `release` / `v*`)

| Type | Exact Name | Where to Find / Generate Value |
| --- | --- | --- |
| **Variable** | `VITE_API_BASE_URL` | **`https://nimat-678270213339.asia-southeast1.run.app`** *(live production Cloud Run / App Hosting URL)*. Also add this origin to `ALLOWED_ORIGINS` if serving web from a custom domain. |
| **Variable** | `VITE_FIREBASE_MEASUREMENT_ID` | **`G-EP5ZW8QXFR`** *(from Firebase Console → `nimat-web` → Analytics Measurement ID; use Variables, not Secrets, since it is public)*. |
| **Variable** | `VITE_DESKTOP_GOOGLE_CLIENT_ID` | Google Cloud **Desktop App** OAuth Client ID for Tauri release builds. |
| **Secret** | `VITE_FIREBASE_APP_ID` | Firebase Console → Project Settings → Your apps → **`nimat-web`** Web app → **App ID** (`1:678270213339:web:...`). |
| **Secret** | `FIREBASE_SERVICE_ACCOUNT_PROD` | **Raw JSON** key of dedicated service account **`github-actions-firestore-prod`** (see Section 3C below). |
| **Secret** | `GOOGLE_SERVICES_JSON_BASE64` | Base64 of `android/app/google-services.json` (same file as dev). |
| **Secret** | `ANDROID_KEYSTORE_BASE64` | Base64 of your new `com.ibdalabs.nimat` upload keystore (`.jks` / `.keystore`). **Keep strictly in `production` (never copy to `development`) and back up offline in a password manager!** |
| **Secret** | `ANDROID_KEYSTORE_PASSWORD` | Password chosen when creating the upload keystore. |
| **Secret** | `ANDROID_KEY_ALIAS` | Alias name chosen when creating the upload keystore (e.g. `nimat-upload`). |
| **Secret** | `ANDROID_KEY_PASSWORD` | Key password for the alias inside the upload keystore. |
| **Secret** | `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | **Raw JSON** key of dedicated service account **`github-actions-play-release`** invited in Play Console (see Section 3C below). |
| **Secret** *(Desktop — optional)* | `NIMAT_DESKTOP_GOOGLE_CLIENT_SECRET` | Only needed if Google's token endpoint returns `client_secret is missing` for your Desktop App OAuth client. |
| **Secret** *(iOS — later)* | `GOOGLE_SERVICE_INFO_PLIST_BASE64` | Base64 of `ios/App/App/GoogleService-Info.plist`. |
| **Secret** *(iOS — later)* | `APPLE_CERT_P12_BASE64` | Base64 of Apple Distribution `.p12` certificate (Xcode / Apple Developer Portal). |
| **Secret** *(iOS — later)* | `APPLE_PROVISIONING_PROFILE_BASE64` | Base64 of App Store `.mobileprovision` profile. |

> **Note**: `GITHUB_TOKEN` is created automatically by GitHub — you do **not** need to add it manually.

### C. Recommended Dedicated GCP Service Accounts (Least Privilege — `nimat-ai`)

Create these in **Google Cloud Console → `nimat-ai` → IAM & Admin → Service Accounts → Create Service Account**. For each one, download its key under **Keys → Add Key → Create new key → JSON** and paste the **raw JSON** (NOT Base64) into the matching GitHub Secret:

| Service Account Name | GCP IAM Role(s) | Additional Console Step | GitHub Secret |
| --- | --- | --- | --- |
| **`github-actions-appdist-dev`** | `Firebase App Distribution Admin` (`roles/firebaseappdistro.admin`) | Ensure group `internal-qa` exists in Firebase App Distribution | `FIREBASE_SERVICE_ACCOUNT_DEV` (`development` env) |
| **`github-actions-firestore-prod`** | `Firebase Rules Admin` + `Cloud Datastore Index Admin` | None | `FIREBASE_SERVICE_ACCOUNT_PROD` (`production` env) |
| **`github-actions-play-release`** | **None required in GCP** *(skip the IAM role step)* | In **Google Play Console → Users and permissions → Invite new users**, invite `github-actions-play-release@nimat-ai.iam.gserviceaccount.com` → under **App permissions** select **`com.ibdalabs.nimat`** → enable **Release apps to testing tracks** (and **View app information and download bulk reports**) | `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` (`production` env) |

> **Quick Format Rule**: Secrets ending in `_BASE64` = Base64-encoded file. Secrets ending in `_JSON` or `FIREBASE_SERVICE_ACCOUNT_*` = **raw JSON** pasted directly from the downloaded `.json` file.

---

## 4. Helpful PowerShell Commands

### Generate a New Android Upload Keystore (for `com.ibdalabs.nimat`)
```powershell
keytool -genkeypair -v -keystore "$env:USERPROFILE\.android\ibdalabs-nimat-upload.jks" `
  -alias nimat-upload -keyalg RSA -keysize 2048 -validity 10000
```
*Store this `.jks` file and its passwords in a password manager (e.g., Bitwarden / 1Password) — never commit it to Git.*

### Base64-Encode Any Secret File to Clipboard
```powershell
# google-services.json -> GOOGLE_SERVICES_JSON_BASE64
[Convert]::ToBase64String([IO.File]::ReadAllBytes("android\app\google-services.json")) | Set-Clipboard

# Local debug keystore -> ANDROID_DEBUG_KEYSTORE_BASE64 (development env ONLY)
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\.android\debug.keystore")) | Set-Clipboard
```
Paste directly into the matching GitHub Environment Secret field. CI (`ci-dev.yml`) automatically verifies the decoded debug keystore's SHA-1 against the `com.ibdalabs.nimat.debug` entries inside `google-services.json` before uploading to Firebase App Distribution.

### Get SHA-1 & SHA-256 From Your New Upload Keystore
```powershell
keytool -list -v -keystore "$env:USERPROFILE\.android\ibdalabs-nimat-upload.jks" -alias nimat-upload
```
Copy both SHA-1 and SHA-256 into Firebase Console → **`com.ibdalabs.nimat`** app settings.

---

## 5. GitHub Rulesets & Security Checklist

- **`main` ruleset**: Block branch deletion only (AI Studio sync pushes directly; `ci-dev.yml` runs CI + optional App Distribution debug APK).
- **`release` ruleset**: Block branch deletion + **require PR to merge** + require check `Test, Typecheck, Rules Lint & Build`.
- **`v*` tag ruleset**: Block deletion & force updates on release tags.
- **Environment protection**: Restrict `production` environment deployment branch to `release` (and optionally add yourself as required reviewer).
- **Code security**: Under **Settings → Security & analysis**, enable **Dependency graph** *(required for `dependency-review-action@v4`)*, **Dependabot alerts/security updates**, **Secret Scanning**, and **Push Protection** (all free on public repos).
- **CI Notes**: All workflows run on **Node.js 24** (required by Capacitor 9 CLI). Android builds use Google's official Maven Central mirror + `setup-java@v5` Gradle caching to avoid Maven Central `HTTP 429` rate limits.
