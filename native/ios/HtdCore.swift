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
    deinit {
        vDSP_DFT_DestroySetup(fwd); vDSP_DFT_DestroySetup(inv)
        for p in [fr, ir, ii, or, oi, wb] { p.deallocate() }
        for p in conv { p?.deallocate() }
    }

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

    // seconds spent in the network and in our own STFT, inverse STFT and copying (for the log)
    private(set) var modelSecs = 0.0, dspSecs = 0.0
    // scratch memory, made once: a frame, its split halves, its spectrum, the window times the inverse's scale,
    // and the outputs as 32-bit floats when Core ML gives 16-bit ones (as on the iPhone)
    private lazy var fr = UnsafeMutablePointer<Float>.allocate(capacity: nfft)
    private lazy var ir = UnsafeMutablePointer<Float>.allocate(capacity: nfft / 2)
    private lazy var ii = UnsafeMutablePointer<Float>.allocate(capacity: nfft / 2)
    private lazy var or = UnsafeMutablePointer<Float>.allocate(capacity: nfft / 2)
    private lazy var oi = UnsafeMutablePointer<Float>.allocate(capacity: nfft / 2)
    private lazy var wb: UnsafeMutablePointer<Float> = {
        let p = UnsafeMutablePointer<Float>.allocate(capacity: self.nfft)
        var back = self.invScale / self.fwdScale * Float(self.nfft).squareRoot() / 1.5   // see the inverse STFT below
        vDSP_vsmul(self.window, 1, &back, p, 1, vDSP_Length(self.nfft)); return p
    }()
    private var conv: [UnsafeMutablePointer<Float>?] = [nil, nil], convN = [0, 0]

    // the drums of one piece of exactly L samples (normalized), into dL / dR
    func piece(_ xl: UnsafePointer<Float>, _ xr: UnsafePointer<Float>, _ dl: UnsafeMutablePointer<Float>, _ dr: UnsafeMutablePointer<Float>) throws {
        let h = nfft / 2, pad = hop / 2 * 3, fr = self.fr, ir = self.ir, ii = self.ii, or = self.or, oi = self.oi
        var t0 = Date()
        let pm = mixIn.dataPointer.bindMemory(to: Float.self, capacity: 2 * L)
        pm.update(from: xl, count: L); (pm + L).update(from: xr, count: L)
        // STFT as HTDemucs._spec: reflect-pad by 1536 (and to a whole number of hops), torch.stft(center, reflect,
        // normalized), frames 2..T+1, bins 0..2047. Frame t then starts at sample t*hop - pad of the piece.
        let pg = magIn.dataPointer.bindMemory(to: Float.self, capacity: 4 * F * T)
        var norm = fwdScale / Float(nfft).squareRoot()
        var split = DSPSplitComplex(realp: ir, imagp: ii)
        for (c, x) in [xl, xr].enumerated() {
            for t in 0..<T {
                let s0 = t * hop - pad
                if s0 >= 0 && s0 + nfft <= L { vDSP_vmul(x + s0, 1, window, 1, fr, 1, vDSP_Length(nfft)) }
                else { for n in 0..<nfft { let j = s0 + n; let jj = (j >= 0 && j < L) ? j : reflect(j, L); fr[n] = x[jj] * window[n] } }
                fr.withMemoryRebound(to: DSPComplex.self, capacity: h) { vDSP_ctoz($0, 2, &split, 1, vDSP_Length(h)) }
                vDSP_DFT_Execute(fwd, ir, ii, or, oi)
                vDSP_vsmul(or, 1, &norm, or, 1, vDSP_Length(h)); vDSP_vsmul(oi, 1, &norm, oi, 1, vDSP_Length(h))
                let re = pg + (2 * c) * F * T + t, im = pg + (2 * c + 1) * F * T + t
                re[0] = or[0]; im[0] = 0                                // DC (oi[0] holds the Nyquist bin, dropped)
                cblas_scopy(Int32(F - 1), or + 1, 1, re + T, Int32(T))
                cblas_scopy(Int32(F - 1), oi + 1, 1, im + T, Int32(T))
            }
        }
        dspSecs += -t0.timeIntervalSinceNow; t0 = Date()
        let out = try model.prediction(from: try MLDictionaryFeatureProvider(dictionary: ["mix": mixIn, "mag": magIn]))
        guard let ot = out.featureValue(for: "time")?.multiArrayValue, let of = out.featureValue(for: "freq")?.multiArrayValue else {
            throw NSError(domain: "Htd", code: 2, userInfo: [NSLocalizedDescriptionKey: "no outputs"])
        }
        modelSecs += -t0.timeIntervalSinceNow; t0 = Date()
        if !told { told = true; print("HtdCore: outputs", ot.dataType.rawValue, ot.shape, ot.strides, of.dataType.rawValue, of.shape, of.strides) }
        // the time branch's drums (source 0), then the frequency branch's through the inverse STFT added on.
        // (Core ML pads its rows: always go by the strides)
        let ts = ot.strides.map { $0.intValue }, fs = of.strides.map { $0.intValue }
        let tp = floats(ot, ts[1], 0)
        for c in 0..<2 {
            let d = c == 0 ? dl : dr, b = tp + c * ts[2]
            if ts[3] == 1 { d.update(from: b, count: L) } else { for i in 0..<L { d[i] = b[i * ts[3]] } }
        }
        let fp = floats(of, fs[1], 1)
        // HTDemucs._ispec: torch.istft(normalized, center) of 2 empty frames + T + 2 empty. Where the piece is, 4 frames
        // overlap and their squared windows add up to 1.5; frame t lands at piece sample t*hop - pad, as in the STFT.
        // irfft(z * sqrt(nfft)) = invScale/fwdScale * sqrt(nfft) * vDSP's inverse (in wb, with the window and 1/1.5)
        let wb = self.wb
        for c in 0..<2 {
            let d = c == 0 ? dl : dr, bre = fp + (2 * c) * fs[2], bim = fp + (2 * c + 1) * fs[2]
            for t in 0..<T {
                or[0] = bre[t * fs[4]]; oi[0] = 0                        // DC; the Nyquist bin is the padded zero
                cblas_scopy(Int32(F - 1), bre + fs[3] + t * fs[4], Int32(fs[3]), or + 1, 1)
                cblas_scopy(Int32(F - 1), bim + fs[3] + t * fs[4], Int32(fs[3]), oi + 1, 1)
                vDSP_DFT_Execute(inv, or, oi, ir, ii)
                fr.withMemoryRebound(to: DSPComplex.self, capacity: h) { vDSP_ztoc(&split, 1, $0, 2, vDSP_Length(h)) }
                vDSP_vmul(fr, 1, wb, 1, fr, 1, vDSP_Length(nfft))
                let s0 = t * hop - pad, n0 = max(0, -s0), n1 = min(nfft, L - s0)
                if n1 > n0 { vDSP_vadd(fr + n0, 1, d + s0 + n0, 1, d + s0 + n0, 1, vDSP_Length(n1 - n0)) }
            }
        }
        dspSecs += -t0.timeIntervalSinceNow
    }

    // the first `count` numbers of an output as 32-bit floats (Core ML gives 16-bit ones on the iPhone)
    private func floats(_ a: MLMultiArray, _ count: Int, _ slot: Int) -> UnsafePointer<Float> {
        if a.dataType == .float32 { return UnsafePointer(a.dataPointer.bindMemory(to: Float.self, capacity: count)) }
        if convN[slot] < count { conv[slot]?.deallocate(); conv[slot] = .allocate(capacity: count); convN[slot] = count }
        let dst = conv[slot]!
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
    // final; return false to stop.
    func song(_ inL: UnsafePointer<Int16>, _ inR: UnsafePointer<Int16>, _ n: Int,
              _ outL: UnsafeMutablePointer<Int16>, _ outR: UnsafeMutablePointer<Int16>,
              retry: (Error) -> Bool = { _ in false }, ready: (Int) -> Bool) throws {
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
            // a piece that fails (the app in the background may not use the GPU) is tried again when retry says so
            while true {
                do { try autoreleasepool { try piece(xl, xr, &dl, &dr) }; break }
                catch { if !retry(error) { throw error } }
            }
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
}
