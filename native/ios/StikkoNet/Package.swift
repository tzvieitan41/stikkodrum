// swift-tools-version:5.9
// The drum separation network of the iPhone app, in C on Apple's own matrix routines (Accelerate). No library of anybody else's.
import PackageDescription
let package = Package(name: "StikkoNet", platforms: [.iOS(.v15)],
    products: [.library(name: "StikkoNet", targets: ["StikkoNet"])],
    targets: [
        // (a copy that Xcode installs is built as Debug: without this the network would run several times slower there)
        .target(name: "StikkoNet", cSettings: [.unsafeFlags(["-O3"])], linkerSettings: [.linkedFramework("Accelerate")]),
    ])
