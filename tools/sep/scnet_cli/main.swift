// Mac check of native/ios/ScnetCore.swift (.github/workflows/scnet-swift.yml):
//   scnet_cli MODEL.mlmodelc SONG.pcm OUT.pcm [cpu|gpu|all] [REPEAT]
// SONG: 16-bit, the left channel then the right (tools/sep/scnet_ref.py make); OUT: the drums, the same way.
import Foundation
import CoreML
import Accelerate

let a = CommandLine.arguments
let units: MLComputeUnits = a.count > 4 && a[4] == "cpu" ? .cpuOnly : a.count > 4 && a[4] == "all" ? .all : .cpuAndGPU
let d = try Data(contentsOf: URL(fileURLWithPath: a[2]))
let n = d.count / 4
var inL = [Int16](repeating: 0, count: n), inR = inL, outL = inL, outR = inL
d.withUnsafeBytes { (p: UnsafeRawBufferPointer) in let s = p.bindMemory(to: Int16.self); for i in 0..<n { inL[i] = s[i]; inR[i] = s[n + i] } }
var t = Date()
let sep = try ScnetSeparator(compiled: URL(fileURLWithPath: a[1]), units: units)
print("load", String(format: "%.2f", -t.timeIntervalSinceNow), "s"); t = Date()
var last = 0
var tries = 0
try sep.song(inL, inR, n, &outL, &outR, retry: { e in   // as StikkoNative does it: once more, then on the processor
    tries += 1; print("piece failed (try \(tries)):", String("\(e)".prefix(160)))
    if tries == 2 { do { try sep.useProcessor(); print("on the processor from here on") } catch { return false } }
    return tries <= 3
}) { r in tries = 0; precondition(r > last); last = r; return true }
precondition(last == n)
print("song", String(format: "%.1f", Double(n) / 44100), "s separated in", String(format: "%.2f", -t.timeIntervalSinceNow), "s: network", String(format: "%.2f", sep.modelSecs), "s, our part", String(format: "%.3f", sep.dspSecs), "s")
try outL.withUnsafeBufferPointer { l in try outR.withUnsafeBufferPointer { r in var o = Data(buffer: l); o.append(Data(buffer: r)); try o.write(to: URL(fileURLWithPath: a[3])) } }
