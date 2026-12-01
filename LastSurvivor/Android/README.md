# Android Export & Build Guide

1. Install **Godot 4.3+** and **Export Templates** (`Editor -> Manage Export Templates`).
2. Configure **Android SDK** & **JDK 17** in `Editor -> Editor Settings -> Export -> Android`.
3. Generate a local release/debug keystore (never commit `.keystore` or `.jks` files to git):
   ```bash
   keytool -genkey -v -keystore debug.keystore -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000
   ```
4. Copy `LastSurvivor/Config/firebase_config.example.json` to `LastSurvivor/Config/firebase_config.json` with your Firebase project settings.
5. Export via `Project -> Export -> Android -> Export Project` or run GitHub Actions `.github/workflows/android-apk.yml`.
