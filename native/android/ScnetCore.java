package com.stikkodrum.app;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtException;
import ai.onnxruntime.OrtSession;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.Collections;

/**
 * The drums of a song with SCNet (starrytong/SCNet, MIT; models/scnet, drums only, 8 bit) on ONNX Runtime.
 * The network sees 5.55 s at a time: 240 frames of a 4096/1024 STFT without a window, as it was trained. Neighbouring
 * pieces share 24 frames and are cross-faded there. The same sums as tools/sep/exp_separate.py (scnet-q8), checked
 * against it on a computer by .github/workflows/scnet-java.yml, so nothing here may depend on Android.
 */
final class ScnetCore implements AutoCloseable {
    static final int RATE = 44100, N = 4096, H = 1024, B = N / 2 + 1, T = 240, OV = 24;
    static final int LEN = (T - 1) * H, STEP = (T - 1 - OV) * H, FADE = OV * H;

    /** the song, both channels, k samples from at, -1..1 */
    interface Song { void read(int at, int k, float[] l, float[] r) throws Exception; }
    /** the drums from..to are final; false: stop */
    interface Drums { boolean done(int from, int to, short[] l, short[] r) throws Exception; }

    /** seconds: the last piece, and since the start in the network and in the rest */
    double lastSecs, modelSecs, dspSecs;

    private final OrtEnvironment env = OrtEnvironment.getEnvironment();
    private final OrtSession net;
    private final FloatBuffer in = ByteBuffer.allocateDirect(4 * 4 * B * T).order(ByteOrder.nativeOrder()).asFloatBuffer();
    private final float[] spec = new float[4 * B * T];
    private final int[] rev = new int[N];
    private final float[] co = new float[N / 2], si = new float[N / 2], re = new float[N], im = new float[N], count = new float[LEN + N];

    ScnetCore(byte[] model, int threads) throws OrtException {
        for (int i = 1, j = 0; i < N; i++) { int b = N >> 1; for (; (j & b) != 0; b >>= 1) j ^= b; j ^= b; rev[i] = j; }
        for (int i = 0; i < N / 2; i++) { co[i] = (float) Math.cos(2 * Math.PI * i / N); si[i] = (float) Math.sin(2 * Math.PI * i / N); }
        for (int f = 0; f < T; f++) for (int i = 0; i < N; i++) count[f * H + i]++;   // frames over each sample
        try (OrtSession.SessionOptions so = new OrtSession.SessionOptions()) {
            so.setIntraOpNumThreads(threads);
            so.setCPUArenaAllocator(false); so.setMemoryPatternOptimization(false);   // about half the memory, the same speed
            net = env.createSession(model, so);
        }
    }

    @Override public void close() throws OrtException { net.close(); }

    void song(Song song, int n, Drums out) throws Exception {
        float[] l = new float[LEN], r = new float[LEN], tl = new float[FADE], tr = new float[FADE];
        float[] yl = new float[LEN + N], yr = new float[LEN + N];
        short[] sl = new short[LEN], sr = new short[LEN];
        for (int at = 0; ; at += STEP) {
            long t0 = System.nanoTime();
            int k = Math.min(LEN, n - at); song.read(at, k, l, r);
            for (int i = k; i < LEN; i++) l[i] = r[i] = 0;
            piece(l, r, yl, yr);
            boolean last = at + LEN >= n; int m = last ? k : STEP, P = N / 2;
            for (int i = 0; i < m; i++) {
                float a = yl[P + i], b = yr[P + i];
                if (at > 0 && i < FADE) { float w = (i + 1f) / (FADE + 1); a = a * w + tl[i] * (1 - w); b = b * w + tr[i] * (1 - w); }
                sl[i] = s16(a); sr[i] = s16(b);
            }
            if (!last) { System.arraycopy(yl, P + STEP, tl, 0, FADE); System.arraycopy(yr, P + STEP, tr, 0, FADE); }
            lastSecs = (System.nanoTime() - t0) / 1e9;
            if (!out.done(at, at + m, sl, sr) || last) return;
        }
    }

    private static short s16(float v) { int i = Math.round(v * 32768); return (short) (i > 32767 ? 32767 : Math.max(i, -32768)); }

    /** one piece: LEN samples in, the drums in yl, yr from N/2 on */
    private void piece(float[] l, float[] r, float[] yl, float[] yr) throws OrtException {
        long t0 = System.nanoTime();
        java.util.Arrays.fill(yl, 0); java.util.Arrays.fill(yr, 0);
        boolean silent = true; for (int i = 0; i < LEN && silent; i++) silent = l[i] == 0 && r[i] == 0;
        if (silent) return;
        final int pl = B * T; final float s = 1 / 64f;
        for (int f = 0; f < T; f++) {   // both channels in one transform: left real, right imaginary
            for (int i = 0, q = f * H - N / 2; i < N; i++, q++) { int j = q < 0 ? -q : q >= LEN ? 2 * LEN - 2 - q : q; re[i] = l[j]; im[i] = r[j]; }
            fft(-1);
            for (int k = 0, o = f; k < B; k++, o += T) {
                int m = (N - k) & (N - 1); float ar = re[k], ai = im[k], br = re[m], bi = -im[m];
                spec[o] = .5f * (ar + br) * s; spec[pl + o] = .5f * (ai + bi) * s; spec[2 * pl + o] = .5f * (ai - bi) * s; spec[3 * pl + o] = -.5f * (ar - br) * s;
            }
        }
        in.clear(); in.put(spec); in.flip();
        long t1 = System.nanoTime();
        try (OnnxTensor x = OnnxTensor.createTensor(env, in, new long[]{1, 4, B, T}); OrtSession.Result res = net.run(Collections.singletonMap("x", x))) {
            ((OnnxTensor) res.get(0)).getFloatBuffer().get(spec);
        }
        long t2 = System.nanoTime();
        for (int f = 0; f < T; f++) {
            for (int k = 0, o = f; k < B; k++, o += T) {
                boolean mid = k > 0 && k < B - 1; float lr = spec[o], li = mid ? spec[pl + o] : 0, rr = spec[2 * pl + o], ri = mid ? spec[3 * pl + o] : 0;
                re[k] = lr - ri; im[k] = li + rr; if (mid) { re[N - k] = lr + ri; im[N - k] = rr - li; }
            }
            fft(1);
            for (int i = 0, p = f * H; i < N; i++, p++) { yl[p] += re[i]; yr[p] += im[i]; }
        }
        for (int i = 0; i < yl.length; i++) if (count[i] > 0) { float g = 64f / N / count[i]; yl[i] *= g; yr[i] *= g; }
        modelSecs += (t2 - t1) / 1e9; dspSecs += (System.nanoTime() - t2 + t1 - t0) / 1e9;
    }

    private void fft(int sign) {
        for (int i = 1; i < N; i++) { int j = rev[i]; if (i < j) { float t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
        for (int z = 2; z <= N; z <<= 1) {
            int h = z >> 1, st = N / z;
            for (int j = 0, k = 0; j < h; j++, k += st) {
                float wr = co[k], wi = sign * si[k];
                for (int a = j; a < N; a += z) { int b = a + h; float vr = re[b] * wr - im[b] * wi, vi = re[b] * wi + im[b] * wr; re[b] = re[a] - vr; im[b] = im[a] - vi; re[a] += vr; im[a] += vi; }
            }
        }
    }
}
