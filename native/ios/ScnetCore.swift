// ScnetCore: the drum track of a whole song with SCNet (starrytong/SCNet, MIT; models/scnet, drums only) on Core ML.
// The network sees 5.55 s at a time: 240 frames of a 4096/1024 STFT without a window, as it was trained. Neighbouring
// pieces share 24 frames and are cross-faded there. The same sums as native/android/ScnetCore.java. No Capacitor here,
// so the same file also builds into a Mac command-line check (tools/sep/scnet_cli, .github/workflows/scnet-swift.yml).
// (scripts/build-ios.sh drops the imports when it appends this file to AppDelegate.swift, which has them)
import Foundation
import CoreML
import Accelerate

final class ScnetSeparator {
    static let N = 4096, H = 1024, B = 2049, T = 240, OV = 24
    static let LEN = (T - 1) * H, STEP = (T - 1 - OV) * H, FADE = OV * H
    private var model: MLModel
    private let compiled: URL, input: MLMultiArray
    private let fwd: vDSP_DFT_Setup, inv: vDSP_DFT_Setup
    // scratch memory, made once: a frame in and out of the transform (left real, right imaginary), how many frames lie
    // over each sample, and the network's answer as 32-bit floats when Core ML gives 16-bit ones
    private let re: UnsafeMutablePointer<Float>, im: UnsafeMutablePointer<Float>, xr: UnsafeMutablePointer<Float>, xi: UnsafeMutablePointer<Float>
    private let gain: UnsafeMutablePointer<Float>
    private var wide: UnsafeMutablePointer<Float>?, wideN = 0
    private var told = false
    // the first piece with sound on this phone's GPU is worked out on the processor as well: a GPU that gives other numbers
    // (GitHub's Intel Macs do, without an error) is not used. trusted: this was done before; onTrust: remember it
    private var trusted: Bool
    private let onTrust: () -> Void
    private(set) var agreement = 0.0   // dB, the last such check
    // seconds spent in the network and in our own transforms and copying (for the log)
    private(set) var modelSecs = 0.0, dspSecs = 0.0

    init(compiled: URL, units: MLComputeUnits, trusted: Bool = false, onTrust: @escaping () -> Void = {}) throws {
        self.trusted = trusted || units == .cpuOnly; self.onTrust = onTrust
        let N = Self.N, H = Self.H, T = Self.T
        let cfg = MLModelConfiguration(); cfg.computeUnits = units
        model = try MLModel(contentsOf: compiled, configuration: cfg); self.compiled = compiled
        guard let f = vDSP_DFT_zop_CreateSetup(nil, vDSP_Length(N), .FORWARD),
              let i = vDSP_DFT_zop_CreateSetup(nil, vDSP_Length(N), .INVERSE) else {
            throw NSError(domain: "Scnet", code: 1, userInfo: [NSLocalizedDescriptionKey: "no DFT"])
        }
        fwd = f; inv = i
        input = try MLMultiArray(shape: [1, 4, NSNumber(value: Self.B), NSNumber(value: T)], dataType: .float32)
        re = .allocate(capacity: N); im = .allocate(capacity: N); xr = .allocate(capacity: N); xi = .allocate(capacity: N)
        let len = Self.LEN + N
        gain = .allocate(capacity: len); gain.initialize(repeating: 0, count: len)
        for f in 0..<T { for k in 0..<N { gain[f * H + k] += 1 } }
        for k in 0..<len { gain[k] = gain[k] > 0 ? 64 / Float(N) / gain[k] : 0 }
    }
    // a phone whose GPU does not take the network: the same on the processor, slower
    func useProcessor() throws {
        let cfg = MLModelConfiguration(); cfg.computeUnits = .cpuOnly
        model = try MLModel(contentsOf: compiled, configuration: cfg); trusted = true
    }
    private func check(_ y: MLMultiArray, _ x: MLDictionaryFeatureProvider) throws -> MLMultiArray {
        let cfg = MLModelConfiguration(); cfg.computeUnits = .cpuOnly
        let cpu = try MLModel(contentsOf: compiled, configuration: cfg)
        guard let z = try cpu.prediction(from: x).featureValue(for: "y")?.multiArrayValue else { return y }
        let a = some(y), b = some(z); var e = 0.0, d = 0.0
        for i in 0..<a.count { let u = Double(a[i]), v = Double(b[i]); e += v * v; d += (u - v) * (u - v) }
        if e / Double(a.count) < 1e-6 { return y }   // too quiet to tell: at the next piece
        agreement = d.isFinite ? 10 * log10(e / max(d, 1e-20)) : -99; trusted = true
        print("ScnetCore: GPU against processor", String(format: "%.1f dB", agreement))
        if agreement > 25 { onTrust(); return y }
        model = cpu; return z
    }
    // every third frame of an answer, each by its own strides
    private func some(_ m: MLMultiArray) -> [Float] {
        let st = m.strides.map { $0.intValue }, w = floats(m, 4 * st[1])
        var o = [Float](); o.reserveCapacity(4 * Self.B * (Self.T / 3))
        for c in 0..<4 { for k in 0..<Self.B { for f in stride(from: 0, to: Self.T, by: 3) { o.append(w[c * st[1] + k * st[2] + f * st[3]]) } } }
        return o
    }
    deinit {
        vDSP_DFT_DestroySetup(fwd); vDSP_DFT_DestroySetup(inv)
        for p in [re, im, xr, xi, gain] { p.deallocate() }
        wide?.deallocate()
    }

    // one piece: LEN samples in, the drums in yl, yr (LEN + N long) from N/2 on
    private func piece(_ l: UnsafePointer<Float>, _ r: UnsafePointer<Float>, _ yl: UnsafeMutablePointer<Float>, _ yr: UnsafeMutablePointer<Float>) throws {
        let N = Self.N, H = Self.H, B = Self.B, T = Self.T, LEN = Self.LEN, pl = B * T
        var t0 = Date()
        yl.update(repeating: 0, count: LEN + N); yr.update(repeating: 0, count: LEN + N)
        var loud: Float = 0, loudR: Float = 0
        vDSP_maxmgv(l, 1, &loud, vDSP_Length(LEN)); vDSP_maxmgv(r, 1, &loudR, vDSP_Length(LEN))
        if loud == 0 && loudR == 0 { return }
        let p = input.dataPointer.bindMemory(to: Float.self, capacity: 4 * pl), s: Float = 0.5 / 64
        for f in 0..<T {
            let q = f * H - N / 2
            if q >= 0 && q + N <= LEN { re.update(from: l + q, count: N); im.update(from: r + q, count: N) }
            else { for i in 0..<N { let a = q + i, j = a < 0 ? -a : a >= LEN ? 2 * LEN - 2 - a : a; re[i] = l[j]; im[i] = r[j] } }
            vDSP_DFT_Execute(fwd, re, im, xr, xi)
            let a = p + f, b = p + pl + f, c = p + 2 * pl + f, d = p + 3 * pl + f
            for k in 0..<B {
                let m = (N - k) & (N - 1), o = k * T, ar = xr[k], ai = xi[k], br = xr[m], bi = -xi[m]
                a[o] = (ar + br) * s; b[o] = (ai + bi) * s; c[o] = (ai - bi) * s; d[o] = (br - ar) * s
            }
        }
        dspSecs += -t0.timeIntervalSinceNow; t0 = Date()
        let x = try MLDictionaryFeatureProvider(dictionary: ["x": input]), out = try model.prediction(from: x)
        guard var y = out.featureValue(for: "y")?.multiArrayValue else {
            throw NSError(domain: "Scnet", code: 2, userInfo: [NSLocalizedDescriptionKey: "no output"])
        }
        if !trusted { y = try check(y, x) }
        modelSecs += -t0.timeIntervalSinceNow; t0 = Date()
        if !told { told = true; print("ScnetCore: output", y.dataType.rawValue, y.shape, y.strides) }
        // (Core ML pads its rows: always go by the strides)
        let st = y.strides.map { $0.intValue }, w = floats(y, 4 * st[1])
        for f in 0..<T {
            let a = w + f * st[3], b = a + st[1], c = b + st[1], d = c + st[1]
            for k in 0..<B {
                let o = k * st[2], mid = k > 0 && k < B - 1
                let lr = a[o], li = mid ? b[o] : 0, rr = c[o], ri = mid ? d[o] : 0
                re[k] = lr - ri; im[k] = li + rr
                if mid { re[N - k] = lr + ri; im[N - k] = rr - li }
            }
            vDSP_DFT_Execute(inv, re, im, xr, xi)
            vDSP_vadd(yl + f * H, 1, xr, 1, yl + f * H, 1, vDSP_Length(N)); vDSP_vadd(yr + f * H, 1, xi, 1, yr + f * H, 1, vDSP_Length(N))
        }
        vDSP_vmul(yl, 1, gain, 1, yl, 1, vDSP_Length(LEN + N)); vDSP_vmul(yr, 1, gain, 1, yr, 1, vDSP_Length(LEN + N))
        dspSecs += -t0.timeIntervalSinceNow
    }

    // the first `count` numbers of an output as 32-bit floats (Core ML may give 16-bit ones on the iPhone)
    private func floats(_ a: MLMultiArray, _ count: Int) -> UnsafePointer<Float> {
        if a.dataType == .float32 { return UnsafePointer(a.dataPointer.bindMemory(to: Float.self, capacity: count)) }
        if wideN < count { wide?.deallocate(); wide = .allocate(capacity: count); wideN = count }
        let dst = wide!
        if a.dataType.rawValue == 65552 {   // .float16 (named only from iOS 16; the app's project starts at 15)
            var s = vImage_Buffer(data: a.dataPointer, height: 1, width: vImagePixelCount(count), rowBytes: count * 2)
            var d = vImage_Buffer(data: dst, height: 1, width: vImagePixelCount(count), rowBytes: count * 4)
            _ = vImageConvert_Planar16FtoPlanarF(&s, &d, 0)
        } else {
            vDSP_vdpsp(a.dataPointer.bindMemory(to: Double.self, capacity: count), 1, dst, 1, vDSP_Length(count))
        }
        return UnsafePointer(dst)
    }

    // A whole song: 16-bit stereo in, 16-bit drums out (same length). ready(n) after each piece: samples 0..<n are
    // final; return false to stop. A piece that fails (the app in the background may not use the GPU) is tried again
    // when retry says so.
    func song(_ inL: UnsafePointer<Int16>, _ inR: UnsafePointer<Int16>, _ n: Int,
              _ outL: UnsafeMutablePointer<Int16>, _ outR: UnsafeMutablePointer<Int16>,
              retry: (Error) -> Bool = { _ in false }, ready: (Int) -> Bool) throws {
        let N = Self.N, LEN = Self.LEN, STEP = Self.STEP, FADE = Self.FADE, P = N / 2
        var l = [Float](repeating: 0, count: LEN), r = l
        var yl = [Float](repeating: 0, count: LEN + N), yr = yl
        var tl = [Float](repeating: 0, count: FADE), tr = tl
        var at = 0
        while true {
            let k = min(LEN, n - at), last = at + LEN >= n, m = last ? k : STEP
            for i in 0..<LEN { l[i] = i < k ? Float(inL[at + i]) / 32768 : 0; r[i] = i < k ? Float(inR[at + i]) / 32768 : 0 }
            // the network's outputs are autoreleased: a pool per piece, or they all stay until the song ends
            while true {
                do { try autoreleasepool { try piece(l, r, &yl, &yr) }; break }
                catch { if !retry(error) { throw error } }
            }
            for i in 0..<m {
                var a = yl[P + i], b = yr[P + i]
                if at > 0 && i < FADE { let w = Float(i + 1) / Float(FADE + 1); a = a * w + tl[i] * (1 - w); b = b * w + tr[i] * (1 - w) }
                outL[at + i] = s16(a); outR[at + i] = s16(b)
            }
            if last { _ = ready(n); return }
            for i in 0..<FADE { tl[i] = yl[P + STEP + i]; tr[i] = yr[P + STEP + i] }
            at += STEP
            if !ready(at) { return }
        }
    }
    private func s16(_ v: Float) -> Int16 { let x = (v * 32768).rounded(); return x.isFinite ? Int16(max(-32768, min(32767, x))) : 0 }
}
