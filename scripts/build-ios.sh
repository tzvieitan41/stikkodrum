#!/usr/bin/env bash
# Makes the iPhone app project (Capacitor) from the web app, on a Mac (or GitHub's macOS servers).
# Needs Node 22 and Xcode. Output: ios/App/App.xcodeproj, ready for xcodebuild (see .github/workflows/ios.yml).
#   BUILD_NUMBER  the build number (must grow with every upload to App Store Connect); default 1
#   AUTOTEST=1    adds scripts/ios-autotest.js: the app opens a song by itself and prints the result to the
#                 log (only for the simulator check, never in a build for the App Store)
#   STORE=1       the App Store build: iOS 26 or newer (MIN_IOS; Zvi, 29 December 2026, it was 27). No chip restriction (Zvi's iPhone 16e must be able to install it)
#                 Needs Xcode 27 (testflight.yml). Not set for the simulator check or the Mac copy, which keep running
#                 on the Macs GitHub has more of (older Xcode)
set -euo pipefail
cd "$(dirname "$0")/.."
BUILD="${BUILD_NUMBER:-1}"
VERSION="$(node -p "require('./package.json').version")"
bash scripts/build-www.sh
# the bigger drum separation (models/scnet/README.md), and the hit model for its drum tracks
mkdir -p www/models/htd www/models/scnet && cp models/htd/hits.json www/models/htd/
cp models/scnet/scnet-drums-q8.onnx models/scnet/LICENSE www/models/scnet/ && du -sh www/models/scnet
if [ "${AUTOTEST:-}" = "1" ]; then
  cp scripts/ios-autotest.js www/autotest.js
  perl -0pi -e 's#</body>#<script src="autotest.js"></script>\n</body>#' www/index.html
fi
rm -rf ios
npx cap add ios
A=ios/App/App
PL=$A/Info.plist
# name, version, iPhone and iPad, export compliance (no encryption beyond the system's HTTPS)
plutil -replace CFBundleDisplayName -string "StikkoDrum" $PL
# the app's languages, so the App Store lists them and iOS shows its own pickers in them
plutil -replace CFBundleLocalizations -json '["en","he","es","pt-BR"]' $PL
plutil -replace ITSAppUsesNonExemptEncryption -bool NO $PL
# the file picker can offer "Take Video": iOS needs a reason for the camera and microphone, or it closes the app
plutil -replace NSCameraUsageDescription -string "Only if you choose to record a video to open in StikkoDrum. Nothing is uploaded." $PL
plutil -replace NSMicrophoneUsageDescription -string "To record a song playing near your device when you tap Record, so StikkoDrum can show its drums. The recording stays on your device." $PL
plutil -replace NSPhotoLibraryUsageDescription -string "To open a song or video you pick. It stays on your device." $PL
plutil -replace UISupportedInterfaceOrientations -json '["UIInterfaceOrientationPortrait","UIInterfaceOrientationLandscapeLeft","UIInterfaceOrientationLandscapeRight"]' $PL
# iPad (0.30.0): all four ways round, and windows of any size (the page has its own iPad layouts)
plutil -replace 'UISupportedInterfaceOrientations~ipad' -json '["UIInterfaceOrientationPortrait","UIInterfaceOrientationPortraitUpsideDown","UIInterfaceOrientationLandscapeLeft","UIInterfaceOrientationLandscapeRight"]' $PL
plutil -replace UIStatusBarStyle -string UIStatusBarStyleLightContent $PL
# "Open in StikkoDrum" / share menu for songs and videos: iOS copies the file into the app (Documents/Inbox)
plutil -replace CFBundleDocumentTypes -json '[{"CFBundleTypeName":"Audio","LSHandlerRank":"Alternate","LSItemContentTypes":["public.audio"]},{"CFBundleTypeName":"Video","LSHandlerRank":"Alternate","LSItemContentTypes":["public.movie"]}]' $PL
plutil -replace LSSupportsOpeningDocumentsInPlace -bool NO $PL
# the Music library picker (native/ios/StikkoNative.swift) asks once for access
plutil -replace NSAppleMusicUsageDescription -string "To open a song from your music library that is on this device. Nothing is uploaded." $PL
plutil -replace UIViewControllerBasedStatusBarAppearance -bool NO $PL
PBX=ios/App/App.xcodeproj/project.pbxproj
# the questions iOS asks (microphone, music library, camera) in the app's four languages: a string catalog next to
# Info.plist, added to the project beside capacitor.config.json
cp native/ios/InfoPlist.xcstrings $A/InfoPlist.xcstrings
perl -i -ne 'print; if(/capacitor\.config\.json/){ s/50379B222058CBB4000EE86E/57A1CC0000000000000000A1/g; s/50379B232058CBB4000EE86E/57A1CC0000000000000000B1/g; s/capacitor\.config\.json/InfoPlist.xcstrings/g; s/text\.json;/text.json.xcstrings;/; print }' $PBX
perl -0pi -e 's/(knownRegions = \(\s*en,\s*Base,\n)/$1\t\t\t\the,\n\t\t\t\tes,\n\t\t\t\t"pt-BR",\n/' $PBX
[ "$(grep -c 'InfoPlist.xcstrings' $PBX)" = 4 ] && grep -q '"pt-BR",' $PBX || { echo "the string catalog did not get into the project"; exit 1; }
# Apple's privacy manifest: no tracking, nothing collected, and why the Filesystem plugin reads a file's dates and ONNX Runtime
# the time since the phone started (it measures how long things take)
cp native/ios/PrivacyInfo.xcprivacy $A/PrivacyInfo.xcprivacy
perl -i -ne 'print; if(/capacitor\.config\.json/){ s/50379B222058CBB4000EE86E/57A1CC0000000000000000A2/g; s/50379B232058CBB4000EE86E/57A1CC0000000000000000B2/g; s/capacitor\.config\.json/PrivacyInfo.xcprivacy/g; s/text\.json;/text.xml;/; print }' $PBX
[ "$(grep -c 'PrivacyInfo.xcprivacy' $PBX)" = 4 ] || { echo "the privacy manifest did not get into the project"; exit 1; }
sed -i '' -E "s/MARKETING_VERSION = [^;]+;/MARKETING_VERSION = ${VERSION};/g; s/CURRENT_PROJECT_VERSION = [^;]+;/CURRENT_PROJECT_VERSION = ${BUILD};/g" $PBX
sed -i '' -E 's/TARGETED_DEVICE_FAMILY = [^;]+;/TARGETED_DEVICE_FAMILY = "1,2";/g' $PBX
# Xcode's Run (Debug) builds our Swift optimized too, so a copy installed from the Mac is as fast as the store's
# (0.24.x: the drum separation's own Swift was several times slower unoptimized)
sed -i '' -E 's/SWIFT_OPTIMIZATION_LEVEL = "-Onone";/SWIFT_OPTIMIZATION_LEVEL = "-O";/g' $PBX
# BUNDLE_ID=... gives the app another id, for the copy installed from Xcode on a Mac (release "ios-project"):
# an id first used with a free Apple ID can stay taken, so com.stikkodrum.app is kept for the App Store
if [ -n "${BUNDLE_ID:-}" ]; then sed -i '' -E "s/PRODUCT_BUNDLE_IDENTIFIER = com\.stikkodrum\.app;/PRODUCT_BUNDLE_IDENTIFIER = ${BUNDLE_ID};/g" $PBX; fi
# our icon (1024, no transparency) and launch screen instead of Capacitor's
for f in $A/Assets.xcassets/AppIcon.appiconset/*.png; do cp native/ios/AppIcon-1024.png "$f"; done
for f in $A/Assets.xcassets/Splash.imageset/*.png; do cp native/ios/splash-2732.png "$f"; done
# sound plays with the silent switch on (it is a music app), and the screen stays on while the app is open
perl -0pi -e 's/import UIKit\n/import UIKit\nimport AVFoundation\nimport MediaPlayer\nimport StikkoOrt\nimport Accelerate\nimport StoreKit\n/' $A/AppDelegate.swift
perl -0pi -e 's/(didFinishLaunchingWithOptions launchOptions: \[UIApplication\.LaunchOptionsKey: Any\]\?\) -> Bool \{\n)/$1        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [])\n        application.isIdleTimerDisabled = true\n/' $A/AppDelegate.swift
grep -n "AVAudioSession\|isIdleTimerDisabled\|import AVFoundation" $A/AppDelegate.swift
# our own native code (the Music library picker, the drum separation)
printf '\n' >> $A/AppDelegate.swift; grep -v '^import ' native/ios/ScnetCore.swift >> $A/AppDelegate.swift
printf '\n' >> $A/AppDelegate.swift; cat native/ios/StikkoNative.swift >> $A/AppDelegate.swift
npx cap sync ios
# Microsoft's ONNX Runtime (MIT; Zvi agreed on 29 December 2026), which runs the drum separation: a Swift package of our own
# beside the one the sync writes for the plugins, and added to it
cp -R native/ios/StikkoOrt ios/App/StikkoOrt; bash scripts/ort-ios.sh ios/App/StikkoOrt; rm -rf ios/App/StikkoOrt/mac
node -e "
const f='ios/App/CapApp-SPM/Package.swift', fs=require('fs'); let s=fs.readFileSync(f,'utf8');
const put=(re, line)=>{ if(!re.test(s)) throw new Error('Package.swift changed: '+re); s=s.replace(re, (m,i)=>i+line+',\n'+m); };
put(/^( *)\.package\(url: [^\n]*capacitor-swift-pm/m, '.package(name: \"StikkoOrt\", path: \"../StikkoOrt\")');
put(/^( *)\.product\(name: .Capacitor., package: .capacitor-swift-pm.\)/m, '.product(name: \"StikkoOrt\", package: \"StikkoOrt\")');
fs.writeFileSync(f, s); console.log(s);"
# App Store build: only a minimum iOS version, no device restriction, so every iPhone and iPad on iOS 26 can install it.
# Set after the sync: before it, the sync writes ".v27" into CapApp-SPM/Package.swift, which its Swift tools version does not know
if [ "${STORE:-}" = "1" ]; then
  MIN_IOS="${MIN_IOS:-26.0}"
  sed -i '' -E "s/IPHONEOS_DEPLOYMENT_TARGET = [^;]+;/IPHONEOS_DEPLOYMENT_TARGET = ${MIN_IOS};/g" $PBX
  echo "App Store build: iOS ${MIN_IOS}+"
fi
# Capacitor starts the plugins listed here (by class name) when the app opens: add ours, after the sync wrote it
node -e "
const f='$A/capacitor.config.json', c=JSON.parse(require('fs').readFileSync(f,'utf8'));
c.packageClassList=[...new Set([...(c.packageClassList||[]), 'MusicPickerPlugin', 'HtdSepPlugin', 'StikkoReviewPlugin'])];
require('fs').writeFileSync(f, JSON.stringify(c, null, 2)); console.log('plugins:', c.packageClassList.join(', '));"
grep -E "MARKETING_VERSION|CURRENT_PROJECT_VERSION|TARGETED_DEVICE_FAMILY|IPHONEOS_DEPLOYMENT_TARGET|PRODUCT_BUNDLE_IDENTIFIER|SWIFT_OPTIMIZATION_LEVEL" $PBX | sort | uniq -c
echo "ios/: $(du -sh ios | cut -f1)"
