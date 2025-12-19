# FinTracker Android APK build & install (short guide)

## Overview ✅
This project is your existing web app. I added a Capacitor scaffold and a GitHub Actions workflow that can produce an installable debug APK named `FinTracker.apk` without changing app functionality.

## Local build (recommended if you have Android Studio)
Prereqs: Node.js, npm, Android Studio (Android SDK + command-line tools)

1. Install dependencies:
   ```bash
   npm ci
   ```
2. Prepare web assets (copies your web files into `www`):
   ```bash
   npm run prepare:web
   ```
3. Add Android platform (first time only):
   ```bash
   npx cap add android
   ```
4. Open Android Studio and build (or run from CLI):
   ```bash
   npx cap sync android
   cd android
   ./gradlew assembleDebug
   # resulting APK: android/app/build/outputs/apk/debug/app-debug.apk
   ```
5. Rename/copy to `FinTracker.apk` if you want that file name:
   ```bash
   cp android/app/build/outputs/apk/debug/app-debug.apk FinTracker.apk
   ```

To install on a device: enable USB debugging / allow installs from unknown sources and install the APK.

## Build on GitHub (automatic)
- Push to `main` (or `master`) or trigger the workflow manually (Actions -> Build FinTracker Android APK).
- When the workflow finishes, download the artifact `FinTracker.apk` from the workflow run's Artifacts.

## Release signing (optional)
- The above builds a debug APK you can install for testing.
- For Play Store / release builds, create a keystore and sign the APK (or configure gradle signing). I can help add a secure signing step using GitHub Secrets if you want a signed release APK.

---
If you'd like, I can:
- Add automatic signing via GitHub Secrets ✅
- Build and attach the first APK for you (if you want me to push or set up a run)
- Or open an Android Studio project and help with Play Store upload

Let me know which option you prefer.