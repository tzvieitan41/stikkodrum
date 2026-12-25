#!/usr/bin/env bash
# Builds the Android app. Needs Node 22, JDK 21 and the Android SDK (ANDROID_HOME).
# Output: android/app/build/outputs/apk/debug/app-debug.apk   (install directly on a phone, for testing)
#         android/app/build/outputs/bundle/release/app-release.aab   (for Google Play; signed when the
#         DRUMSIGHT_KEYSTORE* environment variables are set, see .github/workflows/android.yml)
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION_CODE="${VERSION_CODE:-1}"
VERSION_NAME="$(node -p "require('./package.json').version")"
APP_ID="$(node -p "require('./capacitor.config.json').appId")"
bash scripts/build-www.sh
rm -rf android
npx cap add android
A=android/app/src/main
# Google Play: new apps must target Android 16 (API 36) since 31 Aug 2026
sed -i -E 's/(compileSdkVersion *= *)[0-9]+/\136/; s/(targetSdkVersion *= *)[0-9]+/\136/' android/variables.gradle
grep -E "compileSdk|targetSdk|minSdk" android/variables.gradle
# version number for each build
sed -i -E "s/versionCode [0-9]+/versionCode ${VERSION_CODE}/; s/versionName \"[^\"]*\"/versionName \"${VERSION_NAME}\"/" android/app/build.gradle
# our icons and splash instead of Capacitor's
find $A/res -name 'splash.png' -delete
for d in native/res/mipmap-*; do cp $d/*.png $A/res/$(basename $d)/; done
cp native/res/drawable/splash.png $A/res/drawable/splash.png
cp native/res/values-ic_launcher_background.xml $A/res/values/ic_launcher_background.xml
cp native/res/values/styles.xml $A/res/values/styles.xml
# "Record a song": the microphone, only while the app is open and the user taps Record (no background recording).
# Mark microphone hardware as optional so Google Play does not exclude tablets or Chromebooks without one.
perl -0pi -e 's#(\s*<uses-permission android:name="android.permission.INTERNET" />)#$1\n    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />\n    <uses-feature android:name="android.hardware.microphone" android:required="false" />#' $A/AndroidManifest.xml
grep -c "RECORD_AUDIO" $A/AndroidManifest.xml
grep -c "android.hardware.microphone" $A/AndroidManifest.xml
# Native Android activity & plugins (dark edge-to-edge, keep screen on, media volume, fullscreen drum mode, HTDemucs)
PKG_DIR=$A/java/$(echo "$APP_ID" | tr . /)
mkdir -p "$PKG_DIR"
for f in native/android/*.java; do
    sed "s/^package com\.stikkodrum\.app;/package ${APP_ID};/" "$f" > "$PKG_DIR/$(basename "$f")"
done
# ONNX Runtime Android for native HTDemucs separation (16 KB page aligned) + uncompressed jniLibs for API 35/36
cat >> android/app/build.gradle <<'GRADLE'

android {
    packaging {
        jniLibs {
            useLegacyPackaging = false
        }
    }
}

dependencies {
    implementation 'com.microsoft.onnxruntime:onnxruntime-android:1.31.1'
    implementation 'com.android.billingclient:billing:8.3.0'
}
GRADLE
# release signing, only when a keystore is provided
if [ -n "${DRUMSIGHT_KEYSTORE_FILE:-}" ]; then
cat >> android/app/build.gradle <<GRADLE

android {
    signingConfigs {
        release {
            storeFile file("${DRUMSIGHT_KEYSTORE_FILE}")
            storePassword System.getenv("DRUMSIGHT_KEYSTORE_PASSWORD")
            keyAlias System.getenv("DRUMSIGHT_KEY_ALIAS")
            keyPassword System.getenv("DRUMSIGHT_KEY_PASSWORD")
        }
    }
    buildTypes { release { signingConfig signingConfigs.release } }
}
GRADLE
fi
npx cap sync android
# Bundle HTDemucs ONNX model (graph + fp16 weights) and hit model into Android assets (not in web www/)
mkdir -p "$A/assets/htd" "$A/assets/public/models/htd"
cp lab/models/htd.onnx lab/models/htd.f16 "$A/assets/htd/"
cp models/htd/hits.json "$A/assets/public/models/htd/"
cd android
chmod +x gradlew
./gradlew --no-daemon ${GRADLE_EXTRA_ARGS:-} assembleDebug bundleRelease
ls -la app/build/outputs/apk/debug/ app/build/outputs/bundle/release/
