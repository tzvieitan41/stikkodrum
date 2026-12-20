// HtdCore: the drum track of a whole song with HTDemucs (Meta, MIT) on Core ML. No Capacitor here, so the same
// file also builds into a Mac command-line check (tools/sep/htd_cli/main.swift, .github/workflows/htd-swift.yml) that
// compares it with demucs' own apply_model.
// What demucs does, copied: the song is normalized by the mean and standard deviation of its mono mix, cut in
// 7.8 s pieces 25% overlapping (the last one padded from the audio before it), each piece's drums are weighted by a
// triangle and the weights divided out. The network's STFT is done here (the Core ML model starts after it).
// (scripts/build-ios.sh drops the imports when it appends this file to AppDelegate.swift, which has them)
import Foundation
import CoreML
import Accelerate

final class HtdSeparator {
    let L: Int, F = 2048, T: Int, nfft = 4096, hop = 1024
    private let model: MLModel
    private let window: [Float]
    private let fwd: vDSP_DFT_Setup, inv: vDSP_DFT_Setup
    private var fwdScale: Float = 1, invScale: Float = 1
    private let mixIn: MLMultiArray, magIn: MLMultiArray
    private var told = false

    init(compiled: URL, units: MLComputeUnits, L: Int = 343980) throws {
        self.L = L; let T = (L + 1023) / 1024; self.T = T
        let cfg = MLModelConfiguration(); cfg.computeUnits = units
        model = try MLModel(contentsOf: compiled, configuration: cfg)
        let N = 4096
        var win = [Float](repeating: 0, count: N)   // periodic Hann, as torch
        for k in 0..<N { let ph: Float = 2 * Float.pi * Float(k) / Float(N); win[k] = 0.5 - 0.5 * cos(ph) }
        window = win
        guard let f = vDSP_DFT_zrop_CreateSetup(nil, vDSP_Length(N), .FORWARD),
              let i = vDSP_DFT_zrop_CreateSetup(nil, vDSP_Length(N), .INVERSE) else {
            throw NSError(domain: "Htd", code: 1, userInfo: [NSLocalizedDescriptionKey: "no DFT"])
        }
        fwd = f; inv = i
        mixIn = try MLMultiArray(shape: [1, 2, NSNumber(value: L)], dataType: .float32)
        magIn = try MLMultiArray(shape: [1, 4, 2048, NSNumber(value: T)], dataType: .float32)
        calibrate()
    }
    deinit { vDSP_DFT_DestroySetup(fwd); vDSP_DFT_DestroySetup(inv) }

    // vDSP's real DFTs are scaled their own way: measure it once (an impulse forward; a round trip back)
    private func calibrate() {
        let h = nfft / 2
        var ir = [Float](repeating: 0, count: h), ii = ir, or = ir, oi = ir
        ir[0] = 1
        vDSP_DFT_Execute(fwd, ir, ii, &or, &oi)
        fwdScale = 1 / or[1]                         // the impulse's DFT is 1 at every frequency
        var x = [Float](repeating: 0, count: nfft)
        for k in 0..<nfft { let v = Double(k); let a: Double = sin(v * 0.37), b: Double = cos(v * 1.9); x[k] = Float(a + 0.3 * b) }
        for k in 0..<h { ir[k] = x[2 * k]; ii[k] = x[2 * k + 1] }
        vDSP_DFT_Execute(fwd, ir, ii, &or, &oi)
        var br = [Float](repeating: 0, count: h), bi = br
        vDSP_DFT_Execute(inv, or, oi, &br, &bi)
        invScale = x[5] / bi[2]                      // bi[2] is sample 5
        x = []
    }

    private func reflect(_ i: Int, _ n: Int) -> Int {   // torch's "reflect" padding (the edge sample not repeated)
        var j = i
        while j < 0 || j >= n { if j < 0 { j = -j }; if j >= n { j = 2 * (n - 1) - j } }
        return j
    }

    // the drums of one piece of exactly L samples (normalized), into dL / dR
    func piece(_ xl: UnsafePointer<Float>, _ xr: UnsafePointer<Float>, _ dl: UnsafeMutablePointer<Float>, _ dr: UnsafeMutablePointer<Float>) throws {
        let h = nfft / 2, pad = hop / 2 * 3
        let pm = mixIn.dataPointer.bindMemory(to: Float.self, capacity: 2 * L)
        pm.update(from: xl, count: L); (pm + L).update(from: xr, count: L)
        // STFT as HTDemucs._spec: reflect-pad by 1536 (and to a whole number of hops), torch.stft(center, reflect,
        // normalized), frames 2..T+1, bins 0..2047. Frame t then starts at sample t*hop - pad of the piece.
        let pg = magIn.dataPointer.bindMemory(to: Float.self, capacity: 4 * F * T)
        var ir = [Float](repeating: 0, count: h), ii = ir, or = ir, oi = ir, fr = [Float](repeating: 0, count: nfft)
        let norm = fwdScale / Float(nfft).squareRoot()
        for (c, x) in [xl, xr].enumerated() {
            for t in 0..<T {
                let s0 = t * hop - pad
                for n in 0..<nfft { let j = s0 + n; let jj = (j >= 0 && j < L) ? j : reflect(j, L); fr[n] = x[jj] * window[n] }
                for k in 0..<h { ir[k] = fr[2 * k]; ii[k] = fr[2 * k + 1] }
                vDSP_DFT_Execute(fwd, ir, ii, &or, &oi)
                let re = pg + (2 * c) * F * T + t, im = pg + (2 * c + 1) * F * T + t
                re[0] = or[0] * norm; im[0] = 0                      // DC (oi[0] holds the Nyquist bin, dropped)
                for k in 1..<F { re[k * T] = or[k] * norm; im[k * T] = oi[k] * norm }
            }
        }
        let out = try model.prediction(from: try MLDictionaryFeatureProvider(dictionary: ["mix": mixIn, "mag": magIn]))
        guard let ot = out.featureValue(for: "time")?.multiArrayValue, let of = out.featureValue(for: "freq")?.multiArrayValue else {
            throw NSError(domain: "Htd", code: 2, userInfo: [NSLocalizedDescriptionKey: "no outputs"])
        }
        // the time branch's drums (source 0), then the frequency branch's through the inverse STFT added on
        if !told { told = true; print("HtdCore: outputs", ot.dataType.rawValue, ot.shape, ot.strides, of.dataType.rawValue, of.shape, of.strides) }
        let ts = ot.strides.map { $0.intValue }, fs = of.strides.map { $0.intValue }
        let get = reader(ot), getf = reader(of)
        for c in 0..<2 { let d = c == 0 ? dl : dr, b = c * ts[2]; for i in 0..<L { d[i] = get(b + i * ts[3]) } }
        // HTDemucs._ispec: torch.istft(normalized, center) of 2 empty frames + T + 2 empty. Where the piece is, 4 frames
        // overlap and their squared windows add up to 1.5; frame t lands at piece sample t*hop - pad, as in the STFT.
        // irfft(z * sqrt(nfft)) = invScale/fwdScale * sqrt(nfft) * vDSP's inverse
        let back = invScale / fwdScale * Float(nfft).squareRoot() / 1.5
        for c in 0..<2 {
            let d = c == 0 ? dl : dr, bre = (2 * c) * fs[2], bim = (2 * c + 1) * fs[2]
            for t in 0..<T {
                or[0] = getf(bre + t * fs[4]); oi[0] = 0                // DC; the Nyquist bin is the padded zero
                for k in 1..<F { or[k] = getf(bre + k * fs[3] + t * fs[4]); oi[k] = getf(bim + k * fs[3] + t * fs[4]) }
                vDSP_DFT_Execute(inv, or, oi, &ir, &ii)
                let s0 = t * hop - pad
                for n in max(0, -s0)..<min(nfft, L - s0) {
                    let v: Float = (n & 1 == 0) ? ir[n >> 1] : ii[n >> 1]
                    d[s0 + n] += v * window[n] * back
                }
            }
        }
    }

    private func reader(_ a: MLMultiArray) -> (Int) -> Float {
        switch a.dataType {
        case .float16:
            #if arch(arm64)
            let p = a.dataPointer.bindMemory(to: Float16.self, capacity: 1)
            return { Float(p[$0]) }
            #else
            let p = a.dataPointer.bindMemory(to: UInt16.self, capacity: 1)   // Intel Macs (the simulator) have no Float16
            return { HtdSeparator.half(p[$0]) }
            #endif
        case .double:
            let p = a.dataPointer.bindMemory(to: Double.self, capacity: 1)
            return { Float(p[$0]) }
        default:
            let p = a.dataPointer.bindMemory(to: Float.self, capacity: 1)
            return { p[$0] }
        }
    }

    // A whole song: 16-bit stereo in, 16-bit drums out (same length). ready(n) after each piece: samples 0..<n are
    // final; return false to stop.
    func song(_ inL: UnsafePointer<Int16>, _ inR: UnsafePointer<Int16>, _ n: Int,
              _ outL: UnsafeMutablePointer<Int16>, _ outR: UnsafeMutablePointer<Int16>, ready: (Int) -> Bool) throws {
        // demucs: ref = mono mix; normalize by its mean and standard deviation
        var sum = 0.0, sq = 0.0
        for i in 0..<n { let a: Double = Double(inL[i]), b: Double = Double(inR[i]); let v: Double = (a + b) / 65536; sum += v; sq += v * v }
        let cnt = Double(max(n, 1)), m: Double = sum / cnt
        let varPop: Double = max(sq / cnt - m * m, 0), unbiased: Double = varPop * cnt / Double(max(n - 1, 1))
        let sd: Double = unbiased.squareRoot() + 1e-8
        let stride = Int(0.75 * Double(L)), half = L / 2
        var w = [Float](repeating: 0, count: L)
        for i in 0..<L { let k = i < half ? i + 1 : L - i; w[i] = Float(k) / Float(half) }
        var xl = [Float](repeating: 0, count: L), xr = xl, dl = xl, dr = xl
        let ovl = L - stride
        var tailL = [Float](repeating: 0, count: ovl), tailR = tailL, tailW = tailL, tailAt = 0, tailN = 0
        var off = 0
        while off < n {
            let len = min(L, n - off), delta = L - len, s0 = off - delta / 2   // padded with the audio around it
            for i in 0..<L {
                let j = s0 + i
                if j >= 0 && j < n {
                    let a: Double = Double(inL[j]) / 32768, b: Double = Double(inR[j]) / 32768
                    xl[i] = Float((a - m) / sd); xr[i] = Float((b - m) / sd)
                }
                else { xl[i] = 0; xr[i] = 0 }
            }
            // each piece's outputs (some 60 MB) are autoreleased: without a pool per piece they all stay until the
            // song ends, and a 6-minute song closed the app at its 11th piece (0.24.1, the iPhone's memory limit)
            try autoreleasepool { try piece(xl, xr, &dl, &dr) }
            let next = off + stride, last = next >= n
            var nTailL = [Float](repeating: 0, count: ovl), nTailR = nTailL, nTailW = nTailL
            for i in 0..<len {
                let p = off + i, wi = w[i], k = delta / 2 + i
                var a = dl[k] * wi, b = dr[k] * wi, ws = wi
                if p >= tailAt && p < tailAt + tailN { a += tailL[p - tailAt]; b += tailR[p - tailAt]; ws += tailW[p - tailAt] }
                if !last && p >= next {
                    nTailL[p - next] = a; nTailR[p - next] = b; nTailW[p - next] = ws
                } else {
                    let va: Double = Double(a / ws) * sd + m, vb: Double = Double(b / ws) * sd + m
                    outL[p] = q16(va); outR[p] = q16(vb)
                }
            }
            tailL = nTailL; tailR = nTailR; tailW = nTailW; tailAt = next; tailN = max(0, min(ovl, off + len - next))
            if !ready(last ? n : next) { return }
            off = next
        }
    }
    private func q16(_ v: Double) -> Int16 {
        let x: Double = (v * 32768).rounded()
        if !x.isFinite { return 0 }
        return Int16(max(-32768.0, min(32767.0, x)))
    }
    static func half(_ h: UInt16) -> Float {
        let neg = h & 0x8000 != 0, e = Int((h >> 10) & 0x1f), m = UInt32(h & 0x3ff)
        var v: Float
        if e == 0 { v = Float(m) / 16777216 }
        else if e == 31 { v = m == 0 ? Float.infinity : Float.nan }
        else { v = Float(bitPattern: UInt32(e + 112) << 23 | m << 13) }
        return neg ? -v : v
    }
}
