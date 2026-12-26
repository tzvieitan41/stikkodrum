#!/usr/bin/env bash
# the way Test Lab's Game Loop test does it (one file); the Instrumentation test (two files) runs the same code
set -x
mkdir -p shots
adb install -r out/bench-x86_64.apk && adb install -r out/test-x86_64.apk
adb logcat -c
adb shell settings put global hide_error_dialogs 1
adb shell am start -W -a com.google.intent.action.TEST_LOOP -c android.intent.category.DEFAULT -t application/javascript --ei scenario 1 -n com.stikkodrum.bench/.MainActivity
for i in $(seq 1 290); do sleep 1; adb logcat -d -s STIKKO_BENCH:I | grep -q 'DONE after' && { sleep 1; adb exec-out screencap -p > shots/end.png; break; }; done
sleep 12
adb logcat -d -s STIKKO_BENCH:V AndroidRuntime:E lowmemorykiller:I > shots/log.txt; cat shots/log.txt
adb shell dumpsys activity activities | grep -m3 -i "ResumedActivity" | tee shots/after.txt
grep -q CLOSED shots/log.txt && ! grep -q com.stikkodrum.bench shots/after.txt && ! grep -q FAILED shots/log.txt
