# Android app (Trusted Web Activity)

The Play Store package for https://kunuzalmihrab.com. It is a thin Android shell that opens
the site full screen in Chrome with no address bar. The website stays the app: every web
deploy reaches installed apps without a new Android release.

- Package name: `com.kunuzalmihrab.app` (already named in the live
  `https://kunuzalmihrab.com/.well-known/assetlinks.json`)
- Start URL: `https://kunuzalmihrab.com/ar`
- targetSdkVersion 36, required by Play for new apps since 31 Aug 2026
- Bubblewrap 1.28.1 (36 is set from 1.25.0 onward)

## Files

- `twa-manifest.json` - the only source file. Edit this, not the generated project.
- `.gitignore` - everything else in this folder is generated and must not be committed.
- `.github/workflows/android.yml` - builds the signed `.aab`.

## Building

The workflow is the only supported build path: there is no laptop in the loop, and Bubblewrap
needs a JDK 17 and the Android SDK. Locally, for reference:

```bash
npm i -g @bubblewrap/cli@1.28.1
cd apps/android
bubblewrap update --skipVersionUpgrade --manifest=./twa-manifest.json
bubblewrap build --manifest=./twa-manifest.json \
  --signingKeyPath=./upload.keystore --signingKeyAlias=android
```

Output: `app-release-bundle.aab` (upload this to Play) and `app-release-signed.apk` (install by hand).

## Secrets (repo settings, never in the repo)

| Secret | What it is |
| --- | --- |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password, chosen by the owner |
| `ANDROID_KEY_PASSWORD` | key password, chosen by the owner |
| `ANDROID_KEYSTORE_BASE64` | the upload keystore, base64 (produced by the one-time `generate_keystore` run) |

The upload key only proves who is uploading. The key that signs what users install is held by
Google under Play App Signing, and Play can reset a lost upload key, so losing this keystore
costs a reset, not the app.

## Digital Asset Links

The app only loses the browser address bar when
`https://kunuzalmihrab.com/.well-known/assetlinks.json` lists the SHA-256 of the certificate the
installed app was signed with.

- For an app installed from Play, that is the **app signing key** from Play Console:
  Test and release > Setup > App integrity > App signing key certificate.
- For an APK built here and installed by hand, that is the **upload key** (the keystore above).

Both fingerprints can be listed. The current file on the site holds one fingerprint from an
earlier attempt whose keystore no longer exists; replace it after the first Play upload.

## Releasing a new version

1. Raise `appVersionCode` and `appVersion` in `twa-manifest.json`.
2. Merge, then run the workflow.
3. Upload the new `app-release-bundle.aab` to Play.

The package keeps the name, colours and icons it had at build time, so a change to those needs
a new Android release; a change to the website does not.
