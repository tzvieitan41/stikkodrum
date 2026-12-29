#!/usr/bin/env bash
# Runs on GitHub's Mac: installs the simulator build (made with AUTOTEST=1) on an iPhone simulator, lets the
# app open a song by itself, and keeps screenshots, the AUTOTEST lines and the app log in shots/.
# usage: bash scripts/simulator-check.sh path/to/App.app
set -x
APP="$1"; BID=com.stikkodrum.app
mkdir -p shots
xcrun simctl list devices available > shots/devices.txt
# the smallest current iPhone first (the iPhone SE, like many users have), else any iPhone
DEV=$(xcrun simctl list devices available -j | python3 -c "
import json, sys
d = json.load(sys.stdin)['devices']
phones = [(k, x) for k, v in d.items() if 'iOS' in k for x in v if x['name'].startswith('iPhone')]
phones.sort(key=lambda kx: kx[0])            # newest iOS runtime last
best = [x for k, x in phones if 'SE' in x['name']] or [x for k, x in phones if x['name'] in ('iPhone 16', 'iPhone 17')] or [x for k, x in phones]
print(best[-1]['udid'], best[-1]['name'], file=sys.stdout)
")
UDID=${DEV%% *}; echo "device: $DEV" > shots/info.txt
xcrun simctl boot "$UDID"; xcrun simctl bootstatus "$UDID" -b
xcrun simctl install "$UDID" "$APP"
# a song waiting in the app's Inbox, as iOS leaves it after "Open in StikkoDrum" (the self-test opens it)
# the Music library permission, granted ahead (nobody can tap "Allow" here)
xcrun simctl privacy "$UDID" grant media-library "$BID" || true
DATA=$(xcrun simctl get_app_container "$UDID" "$BID" data) && mkdir -p "$DATA/Documents/Inbox" && cp demo/demo.mp3 "$DATA/Documents/Inbox/shared-test.mp3"
xcrun simctl launch --console-pty "$UDID" "$BID" > shots/console.txt 2>&1 &
LP=$!
# the first launch on a fresh simulator is slow: wait until the page is up, then photograph the welcome
for i in $(seq 1 60); do grep -q "AUTOTEST start" shots/console.txt && break; sleep 2; done
sleep 3; xcrun simctl io "$UDID" screenshot shots/1-welcome.png
for i in $(seq 1 200); do grep -q "AUTOTEST song" shots/console.txt && break; sleep 3; done
sleep 2; xcrun simctl io "$UDID" screenshot shots/2-song-ready.png
for i in $(seq 1 100); do grep -q "AUTOTEST drumsOnly" shots/console.txt && break; sleep 3; done
sleep 1; xcrun simctl io "$UDID" screenshot shots/3-playing.png
for i in $(seq 1 120); do grep -q "AUTOTEST musicShown\|AUTOTEST music \|AUTOTEST done" shots/console.txt && break; sleep 2; done
xcrun simctl io "$UDID" screenshot shots/4-music-library.png
for i in $(seq 1 120); do grep -q "AUTOTEST done" shots/console.txt && break; sleep 3; done
xcrun simctl io "$UDID" screenshot shots/5-end.png
grep "AUTOTEST" shots/console.txt | sed 's/^.*AUTOTEST/AUTOTEST/' > shots/autotest.txt
kill $LP 2>/dev/null
xcrun simctl spawn "$UDID" log show --last 15m --style compact --predicate 'process == "App" OR subsystem CONTAINS "WebKit"' 2>/dev/null | grep -iE "error|fail|crash|wasm|worker|jetsam" | tail -200 > shots/syslog.txt
# if the app closed: its crash report (the simulator's are kept on the Mac)
for f in $(ls -t ~/Library/Logs/DiagnosticReports/App-*.ips ~/Library/Logs/DiagnosticReports/App*.crash 2>/dev/null | head -2); do
  cp "$f" shots/ && echo "crash report: $f" && head -c 6000 "$f" | grep -E '"exception"|"termination"|crashed|EXC_|Thread .* Crashed|AppDelegate|HtdSep|Htd' | head -20
done
cat shots/info.txt shots/autotest.txt
grep -q "AUTOTEST done" shots/autotest.txt
# every drum sound must be the recording, not the synthesized stand-in (0.22.2 found "http 0" for all of them)
grep -q 'AUTOTEST pads {"why":{}' shots/autotest.txt || { echo "::error::drum sounds fell back to the synthesized ones"; exit 1; }
# the song must have gone through the drum separation: without it the hits are guessed from the whole song
grep -q 'AUTOTEST song .*"separation":true' shots/autotest.txt || { echo "::error::the drum separation did not run: $(grep -o '"why":"[^"]*"' shots/autotest.txt | head -1)"; exit 1; }
