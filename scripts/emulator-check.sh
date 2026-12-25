#!/usr/bin/env bash
# Runs on the CI emulator: installs the test APK, opens it, tests intro dismissal, demo song loading,
# back button exit, and checks logcat for crashes and WAV pad loading.
set -x
mkdir -p shots
adb install -r out/StikkoDrum-test.apk > shots/install.txt 2>&1
adb logcat -c
adb shell am start -W -n com.stikkodrum.app/.MainActivity > shots/start.txt 2>&1
sleep 25
adb exec-out screencap -p > shots/1-launch.png
W=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); echo "screen $W" > shots/info.txt
WX=${W%x*}; WY=${W#*x}
# Tap "Let's go" on the intro dialog (centered around 66% height on Pixel 6)
adb shell input tap $((WX/2)) $((WY*66/100))
sleep 4; adb exec-out screencap -p > shots/2-after-intro.png
# Tap "Try a demo song" on the main screen (around 67% height) to verify audio/pads/demo load
adb shell input tap $((WX/2)) $((WY*67/100))
sleep 12; adb exec-out screencap -p > shots/3-demo-loaded.png
# Back button on main screen (when not playing): should leave the app
adb shell input keyevent KEYCODE_BACK
sleep 3; adb shell dumpsys activity activities | grep -E "mResumedActivity|topResumedActivity" > shots/after-back.txt
adb shell am start -W -n com.stikkodrum.app/.MainActivity >/dev/null 2>&1
sleep 8; adb exec-out screencap -p > shots/4-reopen.png
adb shell dumpsys package com.stikkodrum.app | grep -E "versionCode|versionName|targetSdk|minSdk" > shots/package.txt
adb logcat -d | grep -iE "chromium|Capacitor|Console|AndroidRuntime|stikkodrum|FATAL" | tail -400 > shots/logcat.txt
P=$(adb shell pidof com.stikkodrum.app | tr -d '\r'); adb logcat -d --pid=$P > shots/logcat-app.txt 2>&1
# Summarize key checks
{
  echo "=== Emulator check summary ==="
  grep -c "FATAL EXCEPTION" shots/logcat.txt | awk '{print "fatal_crashes=" $1}'
  grep -o "pads: [0-9]* recorded" shots/logcat.txt | tail -1 || echo "pads=not_found"
  cat shots/after-back.txt
  cat shots/package.txt
} > shots/summary.txt
cat shots/summary.txt
# Fail CI if the app crashed
if grep -q "FATAL EXCEPTION" shots/logcat.txt; then
  echo "App crashed during emulator check!" >&2
  exit 1
fi
exit 0
