# Android app (Trusted Web Activity)

The Android app `com.kunuzalmihrab.app` opens kunuzalmihrab.com full screen (no address bar),
from the site's web app manifest. The site proves it owns the app at
`/.well-known/assetlinks.json` (apps/api/src/site.ts, `ANDROID_FINGERPRINTS`).

## Build a new version

Needs Node, JDK 17+ and the Android SDK (platform 36, build-tools 36.1.0).

```sh
npm i @bubblewrap/core@1
# raise appVersionCode (and appVersionName) in generate.cjs first
node generate.cjs app            # makes the Android project in ./app
cd app && echo "sdk.dir=$ANDROID_HOME" > local.properties && ./gradlew bundleRelease assembleRelease
```

Sign with the owner's upload key (kept by the owner, never in this repository):

```sh
zipalign -f -p 4 app/build/outputs/apk/release/app-release-unsigned.apk aligned.apk
apksigner sign --ks upload.jks --ks-key-alias upload --out app.apk aligned.apk
jarsigner -keystore upload.jks -sigalg SHA256withRSA -digestalg SHA-256 app/build/outputs/bundle/release/app-release.aab upload
```

Upload the `.aab` to Google Play. After the first upload, add Google Play's app signing key
SHA-256 (Play Console → Test and release → App integrity) to `ANDROID_FINGERPRINTS`.
