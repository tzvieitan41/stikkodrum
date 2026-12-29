// Mac check of native/ios/ScnetCore.swift (.github/workflows/scnet-swift.yml):
//   scnet_cli WEIGHTS.bin SONG.pcm OUT.pcm
// SONG: 16-bit, the left channel then the right (tools/sep/scnet_ref.py make); OUT: the drums, the same way.
import Foundation

let a = CommandLine.arguments
let d = try Data(contentsOf: URL(fileURLWithPath: a[2]))
let n = d.count / 4
var inL = [Int16](repeating: 0, count: n), inR = inL, outL = inL, outR = inL
d.withUnsafeBytes { (p: UnsafeRawBufferPointer) in let s = p.bindMemory(to: Int16.self); for i in 0..<n { inL[i] = s[i]; inR[i] = s[n + i] } }
var t = Date()
let sep = try ScnetSeparator(model: a[1])
print("load", String(format: "%.2f", -t.timeIntervalSinceNow), "s"); t = Date()
var last = 0, pieces = 0
try sep.song(inL, inR, n, &outL, &outR) { r in precondition(r > last); last = r; pieces += 1; return true }
precondition(last == n)
var u = rusage(); getrusage(RUSAGE_SELF, &u)
print("song", String(format: "%.1f", Double(n) / 44100), "s separated in", String(format: "%.2f", -t.timeIntervalSinceNow), "s: network",
      String(format: "%.2f", sep.modelSecs / Double(pieces)), "s a piece, our part", String(format: "%.3f", sep.dspSecs / Double(pieces)), "s; memory at the most", u.ru_maxrss / 1_000_000, "MB")
try outL.withUnsafeBufferPointer { l in try outR.withUnsafeBufferPointer { r in var o = Data(buffer: l); o.append(Data(buffer: r)); try o.write(to: URL(fileURLWithPath: a[3])) } }
