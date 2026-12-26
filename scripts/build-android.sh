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
mkdir -p www/models/htd && cp models/htd/hits.json www/models/htd/   # the hit model for the better drum separation (StikkoSepPlugin)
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
# the app is always dark: without this, a phone in light mode shows white strips behind the clock and the navigation
# buttons, and a white flash at launch (the light icons on them: plugins.SystemBars in capacitor.config.json)
perl -0pi -e 's|(<style name="AppTheme.NoActionBar" [^>]*>)|$1\n        <item name="android:windowBackground">\@color/app_dark</item>|; s|(<style name="AppTheme.NoActionBarLaunch" [^>]*>)|$1\n        <item name="windowSplashScreenBackground">\@color/app_dark</item>|; s|<resources>|<resources>\n    <color name="app_dark">#0c0e13</color>|' $A/res/values/styles.xml
[ "$(grep -c "app_dark" $A/res/values/styles.xml)" = 3 ]
# "Record a song": the microphone, only while the app is open and the user taps Record (no background recording)
perl -0pi -e 's#(\s*<uses-permission android:name="android.permission.INTERNET" />)#$1\n    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />#' $A/AndroidManifest.xml
grep -c "RECORD_AUDIO" $A/AndroidManifest.xml
# keep the screen on while the app is open (it is used while playing drums)
PKG_DIR=$A/java/$(echo "$APP_ID" | tr . /)
cat > $PKG_DIR/MainActivity.java <<JAVA
package ${APP_ID};

import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(StikkoReviewPlugin.class);
        registerPlugin(StikkoSepPlugin.class);
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
}
JAVA
# Google's own window for rating the app (Play In-App Review). When to ask is decided in app.js (rateTick); whether it is
# shown is decided by Google Play (it has a quota), and it doesn't tell
cat > $PKG_DIR/StikkoReviewPlugin.java <<JAVA
package ${APP_ID};

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

@CapacitorPlugin(name = "StikkoReview")
public class StikkoReviewPlugin extends Plugin {
    @PluginMethod
    public void request(PluginCall call) {
        ReviewManager manager = ReviewManagerFactory.create(getContext());
        manager.requestReviewFlow().addOnCompleteListener(task -> {
            if (!task.isSuccessful() || getActivity() == null) { call.reject("no review window"); return; }
            manager.launchReviewFlow(getActivity(), task.getResult()).addOnCompleteListener(done -> call.resolve());
        });
    }
}
JAVA
# the better drum separation (SCNet on ONNX Runtime): our code, the network, Microsoft's library
for f in native/android/*.java; do sed "s/^package com\.stikkodrum\.app;/package ${APP_ID};/" "$f" > $PKG_DIR/$(basename "$f"); done
mkdir -p $A/assets && cp models/scnet/scnet-drums-q8.onnx $A/assets/
cat >> android/app/build.gradle <<'GRADLE'

android {
    // Google Play gives each phone only its own processor's part; ABIS picks parts for the test APKs
    defaultConfig { ndk { abiFilters.addAll((System.getenv("ABIS") ?: "arm64-v8a,armeabi-v7a,x86_64").split(",").toList()) } }
}
dependencies {
    implementation "com.google.android.play:review:2.0.2"
    implementation "com.microsoft.onnxruntime:onnxruntime-android:1.27.0"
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
cd android
chmod +x gradlew
# for the emulator check (x86_64, and the page can be driven from outside); the test APK for phones comes after it
if [ -n "${EMULATOR_APK:-}" ]; then
  C=app/src/main/assets/capacitor.config.json; cp $C /tmp/cap.json; sed -i -E 's/("webContentsDebuggingEnabled": *)false/\1true/' $C; grep -q '"webContentsDebuggingEnabled": *true' $C
  ABIS=x86_64 ./gradlew --no-daemon assembleDebug; cp app/build/outputs/apk/debug/app-debug.apk "$EMULATOR_APK"; cp /tmp/cap.json $C
fi
ABIS=arm64-v8a,armeabi-v7a ./gradlew --no-daemon assembleDebug
./gradlew --no-daemon bundleRelease
ls -la app/build/outputs/apk/debug/ app/build/outputs/bundle/release/
