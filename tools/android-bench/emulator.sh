#!/usr/bin/env bash
set -x
mkdir -p shots
adb install -r out/bench-x86_64.apk && adb install -r out/test-x86_64.apk
adb logcat -c
(for i in 1 2 3 4 5 6 7 8; do sleep 20; adb exec-out screencap -p > shots/$i.png || true; done) &
adb shell am instrument -w com.stikkodrum.bench.test/androidx.test.runner.AndroidJUnitRunner | tee shots/instrument.txt
kill %1 2>/dev/null; adb logcat -d -s STIKKO_BENCH:V AndroidRuntime:E lowmemorykiller:I > shots/log.txt; cat shots/log.txt
grep -q "OK (1 test)" shots/instrument.txt
