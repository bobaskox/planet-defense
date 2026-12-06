# Planet Defense — native preview

The browser release remains at the repository root. This directory packages that same source, not a second copy of the game. The test application uses a provisional ID `com.bobaskox.planetdefense.preview` and is not a store release.

## Android debug build

Requirements: Node.js 22+, JDK 21, Android SDK 36, Android build tools, internet for initial dependency installation.

```sh
cd mobile
npm install --no-audit --no-fund
npm run android:setup
npm run android:sync
cd android
./gradlew --no-daemon assembleDebug
```

On Windows use `gradlew.bat`. On subsequent builds use `npm run android:sync` rather than adding the platform again.

The APK is at `mobile/android/app/build/outputs/apk/debug/app-debug.apk`. It is debug-signed; do not upload it to Google Play. Each clean CI environment may generate a different debug signing key, so updating an installed preview may require uninstalling it (which deletes local progress). A stable private signing key will be needed for repeatable release builds.

## iOS project

On a Mac with Xcode 26+:
```sh
cd mobile
npm install --no-audit --no-fund
npm run ios:setup
npx cap open ios
```
An Apple development team and signing configuration are required for device builds.

## Scope of this preview

- Phaser is bundled locally from npm and all existing game files are copied; no CDN required in the packaged game.
- Native Android/iOS projects are generated from Capacitor 8; the browser release is unchanged.
- Existing saves remain localStorage for now. Web and installed app use separate storage; no migration is included.
- Test Supply Store remains a sandbox, with no real transactions.
- Native icons, durable saves, native back/lifecycle integration, real-device tests, privacy declarations, production signing and billing are pending release preparation.
- Test offline mode, audio, joystick multitouch, pause/resume, saves, and rendering on a physical Android device.
