package com.stikkodrum.app;

import android.app.ActivityManager;
import android.content.Context;
import android.content.res.AssetManager;
import android.net.Uri;
import android.os.Build;
import android.util.Base64;
import android.util.Log;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Android Capacitor plugin for HTDemucs drum separation via ONNX Runtime.
 * Exposes the exact same JS API as native/ios/StikkoNative.swift (HtdSep):
 *   available() -> {ok, why}
 *   begin({n})
 *   put({at, l, r})
 *   run()       -> {secs, load, model, dsp}; emits "ready" {n} after each piece
 *   parts({from}) -> {parts: [{from, to, url}]}
 *   end()
 */
@CapacitorPlugin(name = "HtdSep")
public class HtdSepPlugin extends Plugin {
    private static final String TAG = "HtdSep";
    private static final String ASSET_ONNX = "htd/htd.onnx";
    private static final String ASSET_F16 = "htd/htd.f16";
    private static final long MIN_RAM_BYTES = 5_500_000_000L; // ~6 GB device, matching iOS

    private static final class Part {
        final int from, to;
        final String url;
        Part(int from, int to, String url) { this.from = from; this.to = to; this.url = url; }
    }

    private final Object lock = new Object();
    private final ExecutorService work = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "htd-sep");
        t.setPriority(Thread.NORM_PRIORITY);
        return t;
    });

    private HtdCore sep;
    private short[] inL, inR, outL, outR;
    private int n = 0;
    private int gen = 0;
    private volatile boolean active = true;
    private final List<Part> done = new ArrayList<>();

    private File partsDir() {
        return new File(getContext().getCacheDir(), "htd-parts");
    }

    private File modelDir() {
        return new File(getContext().getNoBackupFilesDir(), "htd-model");
    }

    private static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] children = f.listFiles();
            if (children != null) {
                for (File c : children) deleteRecursive(c);
            }
        }
        f.delete();
    }

    @Override
    public void load() {
        super.load();
        deleteRecursive(partsDir());
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        active = true;
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        active = false;
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        synchronized (lock) { gen++; }
        work.execute(() -> {
            synchronized (lock) {
                freeLocked();
                if (sep != null) { sep.close(); sep = null; }
            }
        });
        work.shutdown();
    }

    private boolean isLive(int my) {
        synchronized (lock) { return gen == my; }
    }

    private boolean assetExists(String path) {
        try (InputStream ignored = getContext().getAssets().open(path)) {
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    @PluginMethod
    public void available(PluginCall call) {
        String why = "";
        if (Build.SUPPORTED_64_BIT_ABIS == null || Build.SUPPORTED_64_BIT_ABIS.length == 0) {
            why = "32-bit";
        } else if (!assetExists(ASSET_ONNX) || !assetExists(ASSET_F16)) {
            why = "no model";
        } else {
            ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            if (am != null) {
                am.getMemoryInfo(mi);
                if (mi.totalMem < MIN_RAM_BYTES) why = "memory";
            }
        }
        JSObject ret = new JSObject();
        ret.put("ok", why.isEmpty());
        ret.put("why", why);
        call.resolve(ret);
    }

    private void freeLocked() {
        inL = null; inR = null; outL = null; outR = null;
        n = 0;
        done.clear();
        deleteRecursive(partsDir());
    }

    @PluginMethod
    public void begin(PluginCall call) {
        final int k = call.getInt("n", 0);
        synchronized (lock) { gen++; }
        work.execute(() -> {
            synchronized (lock) {
                freeLocked();
                if (k > 0) {
                    n = k;
                    inL = new short[k];
                    inR = new short[k];
                    outL = new short[k];
                    outR = new short[k];
                    partsDir().mkdirs();
                }
            }
            call.resolve();
        });
    }

    private boolean unpack(String b64, short[] to, int at) {
        if (b64 == null || to == null) return false;
        byte[] d = Base64.decode(b64, Base64.DEFAULT);
        int k = Math.min(d.length / 2, n - at);
        if (k <= 0) return k == 0;
        for (int i = 0; i < k; i++) {
            int lo = d[2 * i] & 0xFF;
            int hi = d[2 * i + 1];
            to[at + i] = (short) ((hi << 8) | lo);
        }
        return true;
    }

    @PluginMethod
    public void put(PluginCall call) {
        int at = call.getInt("at", 0);
        boolean ok;
        synchronized (lock) {
            ok = at >= 0 && unpack(call.getString("l"), inL, at) && unpack(call.getString("r"), inR, at);
        }
        if (ok) call.resolve();
        else call.reject("bad piece", "BAD");
    }

    private File ensureModelPrepared() throws IOException {
        File dir = modelDir();
        if (!dir.exists()) dir.mkdirs();
        File onnxFile = new File(dir, "htd.onnx");
        File dataFile = new File(dir, "htd.data");
        AssetManager assets = getContext().getAssets();
        if (!onnxFile.exists() || onnxFile.length() < 10_000_000L) {
            Log.i(TAG, "Copying htd.onnx to app storage...");
            try (InputStream is = assets.open(ASSET_ONNX)) {
                HtdCore.copyStreamAtomic(is, onnxFile);
            }
        }
        if (!dataFile.exists() || dataFile.length() != HtdCore.EXPECTED_F32_BYTES) {
            Log.i(TAG, "Widening htd.f16 -> htd.data (one-time setup)...");
            try (InputStream is = assets.open(ASSET_F16)) {
                HtdCore.widenF16Stream(is, dataFile);
            }
        }
        return onnxFile;
    }

    private static void writePcmPart(File f, short[] c, short[] d, int from, int to) throws IOException {
        int k = to - from;
        byte[] buf = new byte[Math.min(k * 2, 1 << 16)];
        try (BufferedOutputStream bos = new BufferedOutputStream(new FileOutputStream(f), 1 << 16)) {
            writeShortsLE(bos, c, from, k, buf);
            writeShortsLE(bos, d, from, k, buf);
            bos.flush();
        }
    }

    private static void writeShortsLE(BufferedOutputStream bos, short[] arr, int off, int len, byte[] buf) throws IOException {
        int pos = 0;
        int cap = buf.length / 2;
        while (pos < len) {
            int chunk = Math.min(cap, len - pos);
            for (int i = 0; i < chunk; i++) {
                short v = arr[off + pos + i];
                buf[2 * i] = (byte) (v & 0xFF);
                buf[2 * i + 1] = (byte) ((v >>> 8) & 0xFF);
            }
            bos.write(buf, 0, chunk * 2);
            pos += chunk;
        }
    }

    @PluginMethod
    public void run(PluginCall call) {
        final int my, k;
        final short[] a, b, c, d;
        final File folder = partsDir();
        synchronized (lock) {
            my = gen; k = n; a = inL; b = inR; c = outL; d = outR;
        }
        if (k <= 0 || a == null || b == null || c == null || d == null) {
            call.reject("no song", "NO_SONG");
            return;
        }
        work.execute(() -> {
            try {
                long t0 = System.nanoTime();
                if (sep == null) {
                    File onnxFile = ensureModelPrepared();
                    int cores = Runtime.getRuntime().availableProcessors();
                    int threads = Math.min(4, Math.max(2, cores / 2));
                    sep = new HtdCore(onnxFile.getAbsolutePath(), threads);
                }
                double loadSecs = (System.nanoTime() - t0) * 1e-9;
                double m0 = sep.getModelSecs(), d0 = sep.getDspSecs();
                Log.i(TAG, String.format("model ready in %.2fs; separating %d samples", loadSecs, k));

                final int[] prev = new int[]{0};
                final int[] tries = new int[]{0};

                HtdCore.RetryCallback retry = err -> {
                    tries[0]++;
                    Log.w(TAG, "piece failed (try " + tries[0] + "): " + err);
                    while (isLive(my) && !active) {
                        try { Thread.sleep(300); } catch (InterruptedException ie) { return false; }
                    }
                    return tries[0] <= 2 && isLive(my);
                };

                sep.song(a, b, k, c, d, retry, r -> {
                    tries[0] = 0;
                    if (!isLive(my)) return false;
                    File f = new File(folder, my + "-" + prev[0] + ".pcm");
                    try {
                        writePcmPart(f, c, d, prev[0], r);
                    } catch (IOException e) {
                        Log.e(TAG, "write part failed", e);
                        return false;
                    }
                    boolean ok;
                    synchronized (lock) {
                        ok = (gen == my);
                        if (ok) done.add(new Part(prev[0], r, Uri.fromFile(f).toString()));
                    }
                    if (!ok) return false;
                    prev[0] = r;
                    JSObject ev = new JSObject();
                    ev.put("n", r);
                    notifyListeners("ready", ev);
                    if (r >= k) return true;
                    while (isLive(my) && !active) {
                        try { Thread.sleep(300); } catch (InterruptedException ie) { return false; }
                    }
                    return isLive(my);
                });

                double modelSecs = sep.getModelSecs() - m0;
                double dspSecs = sep.getDspSecs() - d0;
                double secs = (System.nanoTime() - t0) * 1e-9;
                Log.i(TAG, String.format("done in %.2fs (network %.2fs, dsp %.2fs)", secs, modelSecs, dspSecs));
                if (isLive(my)) {
                    JSObject ret = new JSObject();
                    ret.put("secs", secs);
                    ret.put("load", loadSecs);
                    ret.put("model", modelSecs);
                    ret.put("dsp", dspSecs);
                    call.resolve(ret);
                } else {
                    call.reject("stopped", "STOPPED");
                }
            } catch (Exception e) {
                Log.e(TAG, "HTDemucs run failed", e);
                call.reject(String.valueOf(e), "FAILED");
            }
        });
    }

    @PluginMethod
    public void parts(PluginCall call) {
        int from = call.getInt("from", 0);
        JSArray list = new JSArray();
        synchronized (lock) {
            for (Part p : done) {
                if (p.to > from) {
                    JSObject o = new JSObject();
                    o.put("from", p.from);
                    o.put("to", p.to);
                    o.put("url", p.url);
                    list.put(o);
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("parts", list);
        call.resolve(ret);
    }

    @PluginMethod
    public void end(PluginCall call) {
        final int g;
        synchronized (lock) { gen++; g = gen; }
        work.execute(() -> {
            synchronized (lock) {
                if (gen == g) freeLocked();
            }
        });
        call.resolve();
    }
}
