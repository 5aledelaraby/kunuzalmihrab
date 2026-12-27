# Android app (Trusted Web Activity)

The Android app `com.kunuzalmihrab.app` opens kunuzalmihrab.com full screen (no address bar),
from the site's web app manifest. The site proves it owns the app at
`/.well-known/assetlinks.json` (apps/api/src/site.ts, `ANDROID_FINGERPRINTS`).

## Build it on GitHub (no computer needed)

`.github/workflows/android-apk.yml` does the whole build on a runner and attaches the signed APK to
a GitHub Release, so the owner installs it from his phone. Actions > "Android APK" > Run workflow,
with the `versionCode` raised for each build.

The upload key never enters the repository. It is in three repository secrets:
`ANDROID_KEYSTORE_BASE64` (the `upload.jks` file, base64), `ANDROID_KEYSTORE_PASSWORD` and
`ANDROID_KEY_ALIAS` (`upload`). The owner's own copy of the file is the Google Drive file
`kunuzalmihrab-upload-key.jks`; its password is in the Vault under "Android upload key - Kunuz
Al Mihrab". Keep both: a lost key means the app can never be updated in place again.

The build fails on purpose when the APK's certificate is not the one in `ANDROID_FINGERPRINTS`, so a
wrong or regenerated key cannot ship silently.

## Build a new version by hand

Needs Node, JDK 17+ and the Android SDK (platform 36, build-tools 36.1.0).

```sh
npm i @bubblewrap/core@1
APP_VERSION_CODE=2 APP_VERSION_NAME=1.0.1 node generate.cjs app   # makes the Android project in ./app
cd app && echo "sdk.dir=$ANDROID_HOME" > local.properties && ./gradlew bundleRelease assembleRelease
```

`generate.cjs` takes the app's colours (`#FAFBFA` status bar, `#075C54` splash) and the version from
its own constants and environment, not from the web manifest, which still carries the older
white/green pair.

Sign with the owner's upload key (kept by the owner, never in this repository):

```sh
zipalign -f -p 4 app/build/outputs/apk/release/app-release-unsigned.apk aligned.apk
apksigner sign --ks upload.jks --ks-key-alias upload --out app.apk aligned.apk
jarsigner -keystore upload.jks -sigalg SHA256withRSA -digestalg SHA-256 app/build/outputs/bundle/release/app-release.aab upload
```

Upload the `.aab` to Google Play. After the first upload, add Google Play's app signing key
SHA-256 (Play Console → Test and release → App integrity) to `ANDROID_FINGERPRINTS`.

Current upload key: created 2026-12-27, alias `upload`, certificate SHA-256
`A8:B1:4D:30:6F:29:DB:CC:F3:9B:5A:6D:33:48:9D:03:61:F0:CF:EC:EE:56:AC:C5:6C:C1:86:06:58:26:8A:D8`.
