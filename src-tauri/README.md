# Nimat Desktop (Tauri v2)

Desktop wrapper for **Nimat - Live with Islam** (`com.ibdalabs.nimat`) targeting Windows (`.msi`/`.exe`), macOS (`.dmg`), and Linux (`.AppImage`/`.deb`).

## Prerequisites
- Rust toolchain (`https://rustup.rs`)
- `@tauri-apps/cli` (`npx @tauri-apps/cli ...`)
- Platform webview prerequisites (WebView2 on Windows, Xcode CLT on macOS, `libwebkit2gtk-4.1-dev` on Ubuntu/Debian)

## Generate Icons
```bash
npx @tauri-apps/cli icon public/pwa-512x512.png
```

## Local Development & Build
```bash
# Development
npx @tauri-apps/cli dev

# Production bundle (configure VITE_API_BASE_URL for AI endpoints)
VITE_FIREBASE_APP_ENV=production VITE_FIREBASE_APP_ID=<nimat-web-app-id> VITE_API_BASE_URL=<prod-url> npx @tauri-apps/cli build
```
