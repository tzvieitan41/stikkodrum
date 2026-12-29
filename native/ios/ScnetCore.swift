// ScnetCore: the drum track of a whole song with SCNet (starrytong/SCNet, MIT; models/scnet, drums only). The network itself is
// native/ios/StikkoNet, in C on Accelerate, in full precision. It sees 5.55 s at a time: 240 frames of a 4096/1024 STFT without a
// window, as it was trained. Neighbouring pieces share 24 frames and are cross-faded there. The same sums as
// native/android/ScnetCore.java. No Capacitor here, so the same file also builds into a Mac command-line check (tools/sep/scnet_cli,
// .github/workflows/scnet-swift.yml).
// (An iPhone 16e, a piece: 3.4 s on Core ML until 1.7.2, 3.0 s on ONNX Runtime in 1.8)
// (scripts/build-ios.sh drops the imports when it appends this file to AppDelegate.swift, which has them)
import Foundation
import Accelerate
import StikkoNet

final class ScnetSeparator {
    static let N = 4096, H = 1024, B = 2049, T = 240, OV = 24
    static let LEN = (T - 1) * H, STEP = (T - 1 - OV) * H, FADE = OV * H
    private let net: OpaquePointer, input: UnsafeMutablePointer<Float>, output: UnsafeMutablePointer<Float>   // spectra: [4, B, T]
    private let fwd: vDSP_DFT_Setup, inv: vDSP_DFT_Setup
    // scratch memory, made once: a frame in and out of the transform (left real, right imaginary), and how many frames lie
    // over each sample
    private let re: UnsafeMutablePointer<Float>, im: UnsafeMutablePointer<Float>, xr: UnsafeMutablePointer<Float>, xi: UnsafeMutablePointer<Float>
    private let gain: UnsafeMutablePointer<Float>
    // seconds spent in the network and in our own transforms and copying (for the log)
    private(set) var modelSecs = 0.0, dspSecs = 0.0

    init(model: String) throws {
        guard let w = stikko_net_open(model) else { throw NSError(domain: "Scnet", code: 3, userInfo: [NSLocalizedDescriptionKey: "no network"]) }
        net = w
        let N = Self.N, H = Self.H, T = Self.T
        guard let f = vDSP_DFT_zop_CreateSetup(nil, vDSP_Length(N), .FORWARD),
              let i = vDSP_DFT_zop_CreateSetup(nil, vDSP_Length(N), .INVERSE) else {
            throw NSError(domain: "Scnet", code: 1, userInfo: [NSLocalizedDescriptionKey: "no DFT"])
        }
        fwd = f; inv = i; input = .allocate(capacity: 4 * Self.B * T); output = .allocate(capacity: 4 * Self.B * T)
        input.initialize(repeating: 0, count: 4 * Self.B * T); output.initialize(repeating: 0, count: 4 * Self.B * T)
        re = .allocate(capacity: N); im = .allocate(capacity: N); xr = .allocate(capacity: N); xi = .allocate(capacity: N)
        let len = Self.LEN + N
        gain = .allocate(capacity: len); gain.initialize(repeating: 0, count: len)
        for f in 0..<T { for k in 0..<N { gain[f * H + k] += 1 } }
        for k in 0..<len { gain[k] = gain[k] > 0 ? 64 / Float(N) / gain[k] : 0 }
    }
    deinit {
        vDSP_DFT_DestroySetup(fwd); vDSP_DFT_DestroySetup(inv)
        for p in [re, im, xr, xi, gain, input, output] { p.deallocate() }
        stikko_net_close(net)
    }

    // one piece: LEN samples in, the drums in yl, yr (LEN + N long) from N/2 on
    private func piece(_ l: UnsafePointer<Float>, _ r: UnsafePointer<Float>, _ yl: UnsafeMutablePointer<Float>, _ yr: UnsafeMutablePointer<Float>) throws {
        let N = Self.N, H = Self.H, B = Self.B, T = Self.T, LEN = Self.LEN, pl = B * T
        var t0 = Date()
        yl.update(repeating: 0, count: LEN + N); yr.update(repeating: 0, count: LEN + N)
        var loud: Float = 0, loudR: Float = 0
        vDSP_maxmgv(l, 1, &loud, vDSP_Length(LEN)); vDSP_maxmgv(r, 1, &loudR, vDSP_Length(LEN))
        if loud == 0 && loudR == 0 { return }
        let p = input, s: Float = 0.5 / 64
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
        if stikko_net_run(net, input, output) != 0 { throw NSError(domain: "Scnet", code: 2, userInfo: [NSLocalizedDescriptionKey: "the network failed"]) }
        modelSecs += -t0.timeIntervalSinceNow; t0 = Date()
        let w = output
        for f in 0..<T {
            let a = w + f, b = a + pl, c = b + pl, d = c + pl
            for k in 0..<B {
                let o = k * T, mid = k > 0 && k < B - 1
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

    // A whole song: 16-bit stereo in, 16-bit drums out (same length). ready(n) after each piece: samples 0..<n are
    // final; return false to stop. A piece that fails is tried again when retry says so.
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
            while true {
                do { try piece(l, r, &yl, &yr); break }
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
