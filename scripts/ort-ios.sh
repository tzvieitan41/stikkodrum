#!/usr/bin/env bash
# Brings Microsoft's ONNX Runtime (MIT) for the iPhone app, on a Mac: ort-ios.sh OUT_DIR
# It comes from Microsoft's own package on NuGet, signed by Microsoft and checked here by its SHA-256: their Swift package and
# their download server for iPhones went offline in November 2026. The same version as the Android app (scripts/build-android.sh).
#   OUT_DIR/onnxruntime.xcframework   iPhone and simulator
#   OUT_DIR/mac                       the C headers and the Mac library, for the check in .github/workflows/scnet-swift.yml
set -euo pipefail
V=1.27.0; SUM=c725e8cefdfe4de08befb9f79b3f218c162439cdcdb97cbbb5192888d58ea669
OUT="$1"; mkdir -p "$OUT"; OUT="$(cd "$OUT" && pwd)"; T="$(mktemp -d)"
curl -sSfL --retry 4 -o "$T/p.zip" "https://api.nuget.org/v3-flatcontainer/microsoft.ml.onnxruntime/$V/microsoft.ml.onnxruntime.$V.nupkg"
echo "$SUM  $T/p.zip" | shasum -a 256 -c -
unzip -q "$T/p.zip" 'runtimes/ios/*' 'runtimes/osx-arm64/*' 'build/native/include/*' LICENSE -d "$T/p"
mkdir -p "$OUT/mac" && cp "$T"/p/build/native/include/*.h "$T"/p/runtimes/osx-arm64/native/*.dylib "$OUT/mac/"
ln -sf libonnxruntime.dylib "$OUT/mac/libonnxruntime.1.dylib"   # the name it asks for itself
unzip -q "$T/p/runtimes/ios/native/onnxruntime.xcframework.zip" -d "$T/fw"
# only the two parts the app needs (the third is for iPad apps on a Mac)
F="$T/fw/onnxruntime.xcframework"; rm -rf "$OUT/onnxruntime.xcframework"
xcodebuild -create-xcframework -framework "$F/ios-arm64/onnxruntime.framework" -framework "$F/ios-arm64_x86_64-simulator/onnxruntime.framework" -output "$OUT/onnxruntime.xcframework" | tail -1
cp "$T/p/LICENSE" "$OUT/LICENSE-onnxruntime"; file "$F/ios-arm64/onnxruntime.framework/onnxruntime"; du -sh "$OUT"/*
rm -rf "$T"
