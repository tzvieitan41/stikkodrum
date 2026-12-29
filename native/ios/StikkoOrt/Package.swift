// swift-tools-version:5.9
// ONNX Runtime (Microsoft, MIT) for the iPhone app, with the three calls we need of it (Sources/StikkoOrt).
// onnxruntime.xcframework is not in the repository: scripts/ort-ios.sh brings it.
import PackageDescription
let package = Package(name: "StikkoOrt", platforms: [.iOS(.v15)],
    products: [.library(name: "StikkoOrt", targets: ["StikkoOrt"])],
    targets: [
        .binaryTarget(name: "onnxruntime", path: "onnxruntime.xcframework"),
        .target(name: "StikkoOrt", dependencies: ["onnxruntime"], linkerSettings: [.linkedLibrary("c++"), .linkedFramework("CoreML")]),
    ])
