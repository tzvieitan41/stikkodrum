#!/usr/bin/env bash
set -x
mkdir -p shots
adb install -r out/bench-x86_64.apk && adb install -r out/test-x86_64.apk
adb logcat -c
adb shell settings put global hide_error_dialogs 1
(for i in $(seq 1 280); do sleep 1; adb logcat -d -s STIKKO_BENCH:I | grep -q 'DONE after' && { sleep 1; adb exec-out screencap -p > shots/end.png; break; }; done) &
adb shell am instrument -w com.stikkodrum.bench.test/androidx.test.runner.AndroidJUnitRunner | tee shots/instrument.txt
wait %1; adb logcat -d -s STIKKO_BENCH:V AndroidRuntime:E lowmemorykiller:I > shots/log.txt; cat shots/log.txt
grep -q "OK (1 test)" shots/instrument.txt
