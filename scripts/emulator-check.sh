#!/usr/bin/env bash
# Runs on the CI emulator: installs the test APK, opens it, taps a few things and keeps screenshots and the log.
set -x
mkdir -p shots
adb install -r out/StikkoDrum-test.apk > shots/install.txt 2>&1
adb logcat -c
adb shell am start -W -n com.stikkodrum.app/.MainActivity > shots/start.txt 2>&1
sleep 25
adb exec-out screencap -p > shots/1-launch.png
W=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); echo "screen $W" > shots/info.txt
WX=${W%x*}; WY=${W#*x}
adb shell input tap $((WX/2)) $((WY*88/100))      # the intro's "let's go" button, near the bottom
sleep 3; adb exec-out screencap -p > shots/2-after-intro.png
adb shell input keyevent KEYCODE_BACK              # back on the main screen: should leave the app
sleep 3; adb shell dumpsys activity activities | grep -E "mResumedActivity|topResumedActivity" > shots/after-back.txt
adb shell am start -W -n com.stikkodrum.app/.MainActivity >/dev/null 2>&1
sleep 8; adb exec-out screencap -p > shots/3-reopen.png
# "Share" a YouTube song to StikkoDrum: listening should start (the microphone permission granted beforehand, as a
# person would), YouTube open, and the recorder keep going in the background (ListenService); back in the app,
# Back closes the sheet and lets the microphone go
adb shell pm grant com.stikkodrum.app android.permission.RECORD_AUDIO
# (one string: the phone's own shell splits it again, so the subject keeps its spaces only inside its quotes)
adb shell "am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'https://youtu.be/dQw4w9WgXcQ' --es android.intent.extra.SUBJECT 'Watch \"Test Song\" on YouTube' -n com.stikkodrum.app/.MainActivity" > shots/share.txt 2>&1
sleep 8; adb exec-out screencap -p > shots/4-after-share.png
{ echo "== services while away"; adb shell dumpsys activity services com.stikkodrum.app | grep -E "ListenService|isForeground|foregroundServiceType" ; echo "== notification"; adb shell dumpsys notification --noredact | grep -A2 "pkg=com.stikkodrum.app" | head -12; } > shots/listen.txt 2>&1
sleep 6
adb shell am start -W -n com.stikkodrum.app/.MainActivity >/dev/null 2>&1
sleep 4; adb exec-out screencap -p > shots/5-back-listening.png
adb shell input keyevent KEYCODE_BACK
sleep 3; adb exec-out screencap -p > shots/6-after-cancel.png
{ echo "== services after cancel"; adb shell dumpsys activity services com.stikkodrum.app | grep -E "ListenService" || echo "(none)"; } >> shots/listen.txt 2>&1
adb shell dumpsys package com.stikkodrum.app | grep -E "versionCode|versionName|targetSdk|minSdk" > shots/package.txt
adb logcat -d | grep -iE "chromium|Capacitor|Console|AndroidRuntime|stikkodrum|FATAL" | tail -300 > shots/logcat.txt
P=$(adb shell pidof com.stikkodrum.app | tr -d '\r'); adb logcat -d --pid=$P > shots/logcat-app.txt 2>&1
exit 0
