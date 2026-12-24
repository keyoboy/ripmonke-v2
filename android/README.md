# Ripmonke for the Meta Horizon Store

A small app that logs in with Meta, then opens the game from its web address straight in VR. New versions of the game don't need a new app.

- `./gradlew assembleRelease` makes `app/build/outputs/apk/release/app-release.apk`. It needs JDK 17 or newer and the Android SDK (platform 35, build tools 35).
- `key.properties` (not in the repository) has `storeFile`, `storePassword`, `keyAlias` and `keyPassword`. Every update has to use the same key.
- Raise `versionCode` in `app/build.gradle` for every upload.
- The app only opens when `https://keyoboy.github.io/.well-known/assetlinks.json` lists it.
