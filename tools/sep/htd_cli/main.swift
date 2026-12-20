// Mac check of native/ios/HtdCore.swift (.github/workflows/htd-swift.yml):
//   htd_cli MODEL.mlmodelc IN.f32 OUT.f32 [gpu|cpu|all]
// IN: float32 stereo, left then right (as tools/sep/htd_ref.py writes it); OUT: the drums, the same way.
// The song goes through 16 bits first, as it does in the app.
import Foundation
import CoreML
import Accelerate

let a = CommandLine.arguments
let units: MLComputeUnits = a.count > 4 && a[4] == "cpu" ? .cpuOnly : a.count > 4 && a[4] == "all" ? .all : .cpuAndGPU
let d = try Data(contentsOf: URL(fileURLWithPath: a[2]))
let n = d.count / 8
var inL = [Int16](repeating: 0, count: n), inR = inL, outL = inL, outR = inL
d.withUnsafeBytes { (p: UnsafeRawBufferPointer) in
    let f = p.bindMemory(to: Float.self)
    func q(_ v: Float) -> Int16 { let x: Float = (v * 32768).rounded(); return Int16(max(-32768, min(32767, x))) }
    for i in 0..<n { inL[i] = q(f[i]); inR[i] = q(f[n + i]) }
}
var t = Date()
let sep = try HtdSeparator(compiled: URL(fileURLWithPath: a[1]), units: units)
print("load", String(format: "%.2f", -t.timeIntervalSinceNow), "s"); t = Date()
try sep.song(inL, inR, n, &outL, &outR) { r in print("ready", r, "of", n, String(format: "%.2f s", -t.timeIntervalSinceNow)); return true }
let secs = -t.timeIntervalSinceNow
print("song", String(format: "%.1f", Double(n) / 44100), "s separated in", String(format: "%.2f", secs), "s: network", String(format: "%.2f", sep.modelSecs), "s, our STFT and copying", String(format: "%.3f", sep.dspSecs), "s")
var o = [Float](repeating: 0, count: 2 * n)
for i in 0..<n { o[i] = Float(outL[i]) / 32768; o[n + i] = Float(outR[i]) / 32768 }
try o.withUnsafeBufferPointer { try Data(buffer: $0).write(to: URL(fileURLWithPath: a[3])) }
