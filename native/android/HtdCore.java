package com.stikkodrum.app;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtException;
import ai.onnxruntime.OrtSession;
import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/**
 * Pure-Java HTDemucs (Meta, MIT) drum separator using ONNX Runtime.
 * Mirrors native/ios/HtdCore.swift: mono-mix normalization, 7.8s chunks with 25% overlap,
 * triangular windowing, periodic Hann STFT/ISTFT (nfft=4096, hop=1024, F=2048, T=336).
 * Has no Android imports so it can also be unit-tested directly on a desktop JVM.
 */
public final class HtdCore implements AutoCloseable {
    public static final int DEFAULT_L = 343980;
    public static final int NFFT = 4096;
    public static final int HOP = 1024;
    public static final int F = NFFT / 2; // 2048
    public static final long EXPECTED_F16_BYTES = 83940352L;
    public static final long EXPECTED_F32_BYTES = EXPECTED_F16_BYTES * 2L;

    public interface RetryCallback {
        boolean shouldRetry(Exception err);
    }

    public interface ReadyCallback {
        boolean onReady(int readySamples);
    }

    public final int L;
    public final int T;

    private final OrtEnvironment env;
    private final OrtSession session;
    private final float[] window;
    private final float[] invWindow;
    private final int[] bitRev;
    private final float[] cosTab;
    private final float[] sinTab;

    // Reusable per-piece scratch buffers
    private final float[] fftRe = new float[NFFT];
    private final float[] fftIm = new float[NFFT];
    private final FloatBuffer mixBuf;
    private final FloatBuffer magBuf;
    private final long[] mixShape;
    private final long[] magShape;

    private double modelSecs = 0.0;
    private double dspSecs = 0.0;

    public HtdCore(String onnxModelPath, int numThreads) throws OrtException {
        this(onnxModelPath, numThreads, DEFAULT_L);
    }

    public HtdCore(String onnxModelPath, int numThreads, int L) throws OrtException {
        this.L = L;
        this.T = (L + HOP - 1) / HOP;
        this.env = OrtEnvironment.getEnvironment();

        OrtSession.SessionOptions opts = new OrtSession.SessionOptions();
        opts.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT);
        int threads = Math.max(1, numThreads);
        opts.setIntraOpNumThreads(threads);
        opts.setInterOpNumThreads(1);
        try {
            // Prefer XNNPACK on Android/ARM64 for fast NEON SIMD execution when supported
            opts.addXnnpack(Collections.emptyMap());
        } catch (Throwable ignored) {
            // Fall back to default CPU execution provider
        }
        try {
            this.session = env.createSession(onnxModelPath, opts);
        } finally {
            opts.close();
        }

        // Periodic Hann window matching torch.hann_window(4096, periodic=True)
        this.window = new float[NFFT];
        this.invWindow = new float[NFFT];
        float invScale = (float) (Math.sqrt(NFFT) / 1.5);
        for (int k = 0; k < NFFT; k++) {
            float w = (float) (0.5 - 0.5 * Math.cos(2.0 * Math.PI * k / NFFT));
            window[k] = w;
            invWindow[k] = w * invScale;
        }

        // Precompute radix-2 FFT bit-reversal and twiddle tables for NFFT = 4096
        this.bitRev = new int[NFFT];
        int logN = Integer.numberOfTrailingZeros(NFFT);
        for (int i = 0; i < NFFT; i++) {
            this.bitRev[i] = Integer.reverse(i) >>> (32 - logN);
        }
        this.cosTab = new float[NFFT / 2];
        this.sinTab = new float[NFFT / 2];
        for (int k = 0; k < NFFT / 2; k++) {
            double ang = -2.0 * Math.PI * k / NFFT;
            cosTab[k] = (float) Math.cos(ang);
            sinTab[k] = (float) Math.sin(ang);
        }

        this.mixShape = new long[]{1, 2, L};
        this.magShape = new long[]{1, 4, F, T};
        this.mixBuf = ByteBuffer.allocateDirect(2 * L * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
        this.magBuf = ByteBuffer.allocateDirect(4 * F * T * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
    }

    public double getModelSecs() { return modelSecs; }
    public double getDspSecs() { return dspSecs; }

    @Override
    public void close() {
        try { session.close(); } catch (Exception ignored) {}
    }

    private static int reflect(int i, int n) {
        int j = i;
        while (j < 0 || j >= n) {
            if (j < 0) j = -j;
            if (j >= n) j = 2 * (n - 1) - j;
        }
        return j;
    }

    /**
     * In-place radix-2 Cooley-Tukey FFT of length NFFT.
     * inverse=false: X[k] = sum_n x[n] * exp(-i*2*pi*k*n/N)
     * inverse=true:  x[n] = (1/N) * sum_k X[k] * exp(+i*2*pi*k*n/N)
     */
    void fft(float[] re, float[] im, boolean inverse) {
        for (int i = 0; i < NFFT; i++) {
            int j = bitRev[i];
            if (j > i) {
                float tr = re[i]; re[i] = re[j]; re[j] = tr;
                float ti = im[i]; im[i] = im[j]; im[j] = ti;
            }
        }
        for (int len = 2; len <= NFFT; len <<= 1) {
            int half = len >> 1;
            int step = NFFT / len;
            for (int i = 0; i < NFFT; i += len) {
                int idx = 0;
                for (int j = 0; j < half; j++) {
                    float wr = cosTab[idx];
                    float wi = inverse ? -sinTab[idx] : sinTab[idx];
                    int u = i + j;
                    int v = u + half;
                    float vr = re[v] * wr - im[v] * wi;
                    float vi = re[v] * wi + im[v] * wr;
                    re[v] = re[u] - vr;
                    im[v] = im[u] - vi;
                    re[u] += vr;
                    im[u] += vi;
                    idx += step;
                }
            }
        }
        if (inverse) {
            float invN = 1.0f / NFFT;
            for (int i = 0; i < NFFT; i++) {
                re[i] *= invN;
                im[i] *= invN;
            }
        }
    }

    /**
     * Computes forward STFT of stereo piece (xl, xr) into magBuf [1, 4, F, T]
     * matching HTDemucs._spec + _magnitude.
     */
    void computeStft(float[] xl, float[] xr, FloatBuffer outMag) {
        int pad = (HOP / 2) * 3; // 1536
        float norm = 1.0f / (float) Math.sqrt(NFFT);
        int plane = F * T;
        float[][] chans = new float[][]{xl, xr};
        for (int c = 0; c < 2; c++) {
            float[] x = chans[c];
            int baseRe = (2 * c) * plane;
            int baseIm = (2 * c + 1) * plane;
            for (int t = 0; t < T; t++) {
                int s0 = t * HOP - pad;
                if (s0 >= 0 && s0 + NFFT <= L) {
                    for (int n = 0; n < NFFT; n++) {
                        fftRe[n] = x[s0 + n] * window[n];
                        fftIm[n] = 0.0f;
                    }
                } else {
                    for (int n = 0; n < NFFT; n++) {
                        int j = s0 + n;
                        int jj = (j >= 0 && j < L) ? j : reflect(j, L);
                        fftRe[n] = x[jj] * window[n];
                        fftIm[n] = 0.0f;
                    }
                }
                fft(fftRe, fftIm, false);
                outMag.put(baseRe + t, fftRe[0] * norm);
                outMag.put(baseIm + t, 0.0f); // DC imaginary is 0; Nyquist bin dropped
                int idxRe = baseRe + T + t;
                int idxIm = baseIm + T + t;
                for (int f = 1; f < F; f++) {
                    outMag.put(idxRe, fftRe[f] * norm);
                    outMag.put(idxIm, fftIm[f] * norm);
                    idxRe += T;
                    idxIm += T;
                }
            }
        }
    }

    /**
     * Adds inverse STFT of drums frequency branch (source 0 in freqBuf [1, 4, 4, F, T])
     * onto dl and dr, matching HTDemucs._ispec.
     */
    void addIstft(FloatBuffer freqBuf, float[] dl, float[] dr) {
        int pad = (HOP / 2) * 3; // 1536
        int plane = F * T;
        float[][] outs = new float[][]{dl, dr};
        for (int c = 0; c < 2; c++) {
            float[] d = outs[c];
            int baseRe = (2 * c) * plane;
            int baseIm = (2 * c + 1) * plane;
            for (int t = 0; t < T; t++) {
                fftRe[0] = freqBuf.get(baseRe + t);
                fftIm[0] = 0.0f;
                fftRe[F] = 0.0f;
                fftIm[F] = 0.0f;
                int idxRe = baseRe + T + t;
                int idxIm = baseIm + T + t;
                for (int f = 1; f < F; f++) {
                    float vr = freqBuf.get(idxRe);
                    float vi = freqBuf.get(idxIm);
                    fftRe[f] = vr;
                    fftIm[f] = vi;
                    fftRe[NFFT - f] = vr;
                    fftIm[NFFT - f] = -vi;
                    idxRe += T;
                    idxIm += T;
                }
                fft(fftRe, fftIm, true);
                int s0 = t * HOP - pad;
                int n0 = Math.max(0, -s0);
                int n1 = Math.min(NFFT, L - s0);
                for (int n = n0; n < n1; n++) {
                    d[s0 + n] += fftRe[n] * invWindow[n];
                }
            }
        }
    }

    /**
     * Separates one normalized chunk of length L into dl, dr (drums only, source 0).
     */
    public void piece(float[] xl, float[] xr, float[] dl, float[] dr) throws OrtException {
        long t0 = System.nanoTime();
        mixBuf.clear();
        mixBuf.put(xl, 0, L);
        mixBuf.put(xr, 0, L);
        mixBuf.rewind();

        computeStft(xl, xr, magBuf);
        magBuf.rewind();
        dspSecs += (System.nanoTime() - t0) * 1e-9;

        t0 = System.nanoTime();
        try (OnnxTensor mixTensor = OnnxTensor.createTensor(env, mixBuf, mixShape);
             OnnxTensor magTensor = OnnxTensor.createTensor(env, magBuf, magShape)) {
            Map<String, OnnxTensor> inputs = new HashMap<>(2);
            inputs.put("mix", mixTensor);
            inputs.put("mag", magTensor);
            try (OrtSession.Result res = session.run(inputs)) {
                modelSecs += (System.nanoTime() - t0) * 1e-9;
                t0 = System.nanoTime();
                OnnxTensor ot = (OnnxTensor) res.get("time").orElseThrow(() -> new IllegalStateException("missing time output"));
                OnnxTensor of = (OnnxTensor) res.get("freq").orElseThrow(() -> new IllegalStateException("missing freq output"));
                FloatBuffer tb = ot.getFloatBuffer();
                // Source 0 (drums): left [0..L), right [L..2L)
                tb.position(0);
                tb.get(dl, 0, L);
                tb.get(dr, 0, L);
                FloatBuffer fb = of.getFloatBuffer();
                addIstft(fb, dl, dr);
                dspSecs += (System.nanoTime() - t0) * 1e-9;
            }
        }
    }

    /**
     * Separates a whole stereo song (16-bit PCM) into 16-bit drums (outL, outR).
     * Mirrors HtdCore.swift song().
     */
    public void song(short[] inL, short[] inR, int n, short[] outL, short[] outR,
                     RetryCallback retry, ReadyCallback ready) throws Exception {
        double sum = 0.0, sq = 0.0;
        for (int i = 0; i < n; i++) {
            double v = ((double) inL[i] + (double) inR[i]) / 65536.0;
            sum += v;
            sq += v * v;
        }
        double cnt = Math.max(n, 1);
        double m = sum / cnt;
        double varPop = Math.max(sq / cnt - m * m, 0.0);
        double unbiased = varPop * cnt / Math.max(n - 1, 1);
        double sd = Math.sqrt(unbiased) + 1e-8;

        int stride = (int) (0.75 * L);
        int half = L / 2;
        float[] w = new float[L];
        for (int i = 0; i < L; i++) {
            int k = i < half ? i + 1 : L - i;
            w[i] = (float) k / (float) half;
        }
        float[] xl = new float[L], xr = new float[L], dl = new float[L], dr = new float[L];
        int ovl = L - stride;
        float[] tailL = new float[ovl], tailR = new float[ovl], tailW = new float[ovl];
        int tailAt = 0, tailN = 0;
        int off = 0;
        while (off < n) {
            int len = Math.min(L, n - off);
            int delta = L - len;
            int s0 = off - delta / 2;
            for (int i = 0; i < L; i++) {
                int j = s0 + i;
                if (j >= 0 && j < n) {
                    double a = inL[j] / 32768.0;
                    double b = inR[j] / 32768.0;
                    xl[i] = (float) ((a - m) / sd);
                    xr[i] = (float) ((b - m) / sd);
                } else {
                    xl[i] = 0.0f;
                    xr[i] = 0.0f;
                }
            }
            while (true) {
                try {
                    piece(xl, xr, dl, dr);
                    break;
                } catch (Exception err) {
                    if (retry == null || !retry.shouldRetry(err)) throw err;
                }
            }
            int next = off + stride;
            boolean last = next >= n;
            float[] nTailL = new float[ovl], nTailR = new float[ovl], nTailW = new float[ovl];
            for (int i = 0; i < len; i++) {
                int p = off + i;
                float wi = w[i];
                int k = delta / 2 + i;
                float a = dl[k] * wi, b = dr[k] * wi, ws = wi;
                if (p >= tailAt && p < tailAt + tailN) {
                    int ti = p - tailAt;
                    a += tailL[ti];
                    b += tailR[ti];
                    ws += tailW[ti];
                }
                if (!last && p >= next) {
                    int ni = p - next;
                    nTailL[ni] = a;
                    nTailR[ni] = b;
                    nTailW[ni] = ws;
                } else {
                    double va = (a / ws) * sd + m;
                    double vb = (b / ws) * sd + m;
                    outL[p] = q16(va);
                    outR[p] = q16(vb);
                }
            }
            tailL = nTailL; tailR = nTailR; tailW = nTailW;
            tailAt = next;
            tailN = Math.max(0, Math.min(ovl, off + len - next));
            if (ready != null && !ready.onReady(last ? n : next)) return;
            off = next;
        }
    }

    private static short q16(double v) {
        double x = Math.rint(v * 32768.0);
        if (!Double.isFinite(x)) return 0;
        if (x > 32767.0) return 32767;
        if (x < -32768.0) return -32768;
        return (short) x;
    }

    /**
     * Exact IEEE-754 binary16 (little-endian uint16) to binary32 float conversion.
     */
    public static float halfToFloat(int h) {
        int sign = (h >>> 15) & 1;
        int exp = (h >>> 10) & 0x1F;
        int mant = h & 0x3FF;
        int bits;
        if (exp == 0) {
            if (mant == 0) {
                bits = sign << 31;
            } else {
                // Subnormal
                exp = 1;
                while ((mant & 0x400) == 0) {
                    mant <<= 1;
                    exp--;
                }
                mant &= 0x3FF;
                bits = (sign << 31) | ((exp + (127 - 15)) << 23) | (mant << 13);
            }
        } else if (exp == 31) {
            bits = (sign << 31) | 0x7F800000 | (mant << 13);
        } else {
            bits = (sign << 31) | ((exp + (127 - 15)) << 23) | (mant << 13);
        }
        return Float.intBitsToFloat(bits);
    }

    /**
     * Streams htd.f16 (IEEE-754 fp16) and widens it into htd.data (fp32 little-endian) atomically.
     */
    public static void widenF16Stream(InputStream in, File dest) throws IOException {
        File tmp = new File(dest.getParentFile(), dest.getName() + ".tmp");
        byte[] inBuf = new byte[1 << 17]; // 128 KB (65536 fp16 values)
        byte[] outBuf = new byte[1 << 18]; // 256 KB (65536 fp32 values)
        try (InputStream bis = new BufferedInputStream(in, 1 << 17);
             BufferedOutputStream bos = new BufferedOutputStream(new FileOutputStream(tmp), 1 << 18)) {
            int carry = 0;
            byte carryByte = 0;
            int read;
            while ((read = bis.read(inBuf)) > 0) {
                int outPos = 0;
                int i = 0;
                if (carry == 1) {
                    int h = (carryByte & 0xFF) | ((inBuf[0] & 0xFF) << 8);
                    int bits = Float.floatToRawIntBits(halfToFloat(h));
                    outBuf[outPos++] = (byte) bits;
                    outBuf[outPos++] = (byte) (bits >>> 8);
                    outBuf[outPos++] = (byte) (bits >>> 16);
                    outBuf[outPos++] = (byte) (bits >>> 24);
                    i = 1;
                    carry = 0;
                }
                while (i + 1 < read) {
                    int h = (inBuf[i] & 0xFF) | ((inBuf[i + 1] & 0xFF) << 8);
                    int bits = Float.floatToRawIntBits(halfToFloat(h));
                    outBuf[outPos++] = (byte) bits;
                    outBuf[outPos++] = (byte) (bits >>> 8);
                    outBuf[outPos++] = (byte) (bits >>> 16);
                    outBuf[outPos++] = (byte) (bits >>> 24);
                    i += 2;
                }
                if (i < read) {
                    carry = 1;
                    carryByte = inBuf[i];
                }
                bos.write(outBuf, 0, outPos);
            }
            bos.flush();
        }
        if (dest.exists()) dest.delete();
        if (!tmp.renameTo(dest)) {
            throw new IOException("Could not rename " + tmp + " to " + dest);
        }
    }

    /**
     * Copies an InputStream to a destination file atomically via .tmp.
     */
    public static void copyStreamAtomic(InputStream in, File dest) throws IOException {
        File tmp = new File(dest.getParentFile(), dest.getName() + ".tmp");
        byte[] buf = new byte[1 << 17];
        try (InputStream bis = new BufferedInputStream(in, 1 << 17);
             BufferedOutputStream bos = new BufferedOutputStream(new FileOutputStream(tmp), 1 << 17)) {
            int r;
            while ((r = bis.read(buf)) > 0) bos.write(buf, 0, r);
            bos.flush();
        }
        if (dest.exists()) dest.delete();
        if (!tmp.renameTo(dest)) {
            throw new IOException("Could not rename " + tmp + " to " + dest);
        }
    }
}
