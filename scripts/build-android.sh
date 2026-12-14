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
# the microphone: "Mic" listens to the drums you play (the web view asks for it when the button is pressed)
grep -q RECORD_AUDIO $A/AndroidManifest.xml || sed -i 's#</manifest>#    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />\n</manifest>#' $A/AndroidManifest.xml
# keep the screen on while the app is open (it is used while playing drums)
PKG_DIR=$A/java/$(echo "$APP_ID" | tr . /)
cat > $PKG_DIR/MainActivity.java <<JAVA
package ${APP_ID};

import android.content.Intent;
import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ListenPlugin.class);
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        ListenPlugin.shared(getIntent());      // opened by "Share" from Spotify or YouTube
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        ListenPlugin.shared(intent);
    }
}
JAVA
# our own native code: listening to a song while Spotify or YouTube plays it (native/android, see ListenPlugin.java)
cp native/android/*.java $PKG_DIR/
# its manifest: the microphone in a foreground service (Android allows the microphone in the background only so),
# the service itself, and "Share" -> StikkoDrum for links (text) from Spotify, YouTube and others
python3 - "$A/AndroidManifest.xml" <<'PY'
import sys, re
p = sys.argv[1]; s = open(p).read()
perms = ['android.permission.FOREGROUND_SERVICE', 'android.permission.FOREGROUND_SERVICE_MICROPHONE']
for q in perms:
    if q not in s: s = s.replace('</manifest>', '    <uses-permission android:name="%s" />\n</manifest>' % q)
if 'ListenService' not in s:
    s = s.replace('</application>', '        <service android:name=".ListenService" android:exported="false" android:foregroundServiceType="microphone" />\n    </application>')
if 'android.intent.action.SEND' not in s:
    share = ('            <intent-filter>\n                <action android:name="android.intent.action.SEND" />\n'
             '                <category android:name="android.intent.category.DEFAULT" />\n'
             '                <data android:mimeType="text/plain" />\n            </intent-filter>\n')
    i = s.index('</activity>'); s = s[:i] + share + '        ' + s[i:]
open(p, 'w').write(s)
PY
grep -nE "SEND|ListenService|FOREGROUND" $A/AndroidManifest.xml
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
./gradlew --no-daemon assembleDebug bundleRelease
ls -la app/build/outputs/apk/debug/ app/build/outputs/bundle/release/
