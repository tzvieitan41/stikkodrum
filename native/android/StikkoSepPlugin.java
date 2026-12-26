package com.stikkodrum.app;

import android.app.ActivityManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.util.Base64;
import android.util.Log;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.ShortBuffer;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The better drum separation of the Android app: the same calls as HtdSep of the iPhone app (StikkoNative.swift), so
 * app.js treats both alike, but with SCNet (ScnetCore), as HTDemucs is too heavy for Android phones.
 * begin(n), the song in pieces with put, run; each finished piece is a file, listed by parts (event "ready").
 * A phone that cannot do it faster than the song plays says so on its first three pieces (error SLOW), and the app goes
 * on with Open-Unmix; after two such songs, or two times that Android closed the app in the middle, it is not tried again.
 */
@CapacitorPlugin(name = "HtdSep")
public class StikkoSepPlugin extends Plugin {
    private static final String TAG = "StikkoSep", MODEL = "scnet-drums-q8.onnx";
    private static final int MODEL_VERSION = 1;                                       // a new one: every phone is tried again
    private static final double SLOWEST = (double) ScnetCore.STEP / ScnetCore.RATE;    // 5 s: what a piece may take
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private final List<JSObject> done = new ArrayList<>();
    private volatile int gen = 0, n = 0;
    private volatile boolean front = true;
    private volatile RandomAccessFile in;
    private ScnetCore core;

    private File dir() { return new File(getContext().getCacheDir(), "htd-parts"); }
    private SharedPreferences prefs() { return getContext().getSharedPreferences("stikko-sep-" + MODEL_VERSION, Context.MODE_PRIVATE); }

    @Override public void load() { work.execute(this::free); }                          // what a closed app left
    @Override protected void handleOnStart() { front = true; }
    @Override protected void handleOnStop() { front = false; }
    @Override protected void handleOnDestroy() { gen++; work.execute(this::free); work.shutdown(); }

    @PluginMethod
    public void available(PluginCall call) {
        ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo(); ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE); am.getMemoryInfo(m);
        String why = !android.os.Process.is64Bit() ? "32 bit" : am.isLowRamDevice() || m.totalMem < 3_400_000_000L ? "memory"
            : prefs().getInt("slow", 0) >= 2 ? "slow" : prefs().getInt("cut", 0) >= 2 ? "closed in the middle twice" : "";
        call.resolve(new JSObject().put("ok", why.isEmpty()).put("why", why).put("tag", "scn1-"));
    }

    private void free() {
        n = 0; synchronized (done) { done.clear(); }
        try { if (in != null) in.close(); } catch (IOException e) { /* gone anyway */ }
        in = null; File[] f = dir().listFiles(); if (f != null) for (File x : f) x.delete();
    }

    @PluginMethod
    public void begin(PluginCall call) {
        int k = call.getInt("n", 0); gen++;                                             // a song still separating stops after its piece
        work.execute(() -> {
            free();
            try {
                if (k > 0) { dir().mkdirs(); RandomAccessFile f = new RandomAccessFile(new File(dir(), "song.pcm"), "rw"); f.setLength(4L * k); in = f; n = k; }
                call.resolve();
            } catch (IOException e) { call.reject("no room for the song", "FAILED", e); }
        });
    }

    /** 16-bit samples as base64; the file holds the left channel, then the right */
    @PluginMethod
    public void put(PluginCall call) {
        int at = call.getInt("at", 0); RandomAccessFile f = in;
        try {
            byte[] l = Base64.decode(call.getString("l", ""), Base64.DEFAULT), r = Base64.decode(call.getString("r", ""), Base64.DEFAULT);
            if (f == null || at < 0 || l.length != r.length || at + l.length / 2 > n) { call.reject("bad piece", "BAD"); return; }
            synchronized (f) { f.seek(2L * at); f.write(l); f.seek(2L * (n + (long) at)); f.write(r); }
            call.resolve();
        } catch (IOException | IllegalArgumentException e) { call.reject("bad piece", "BAD", e); }
    }

    private byte[] model() throws IOException {
        try (InputStream i = getContext().getAssets().open(MODEL)) {
            ByteArrayOutputStream o = new ByteArrayOutputStream(Math.max(1 << 16, i.available())); byte[] b = new byte[1 << 16]; int k;
            while ((k = i.read(b)) > 0) o.write(b, 0, k); return o.toByteArray();
        }
    }

    private static void read(RandomAccessFile f, long pos, int k, byte[] b, float[] to) throws IOException {
        synchronized (f) { f.seek(pos); f.readFully(b, 0, 2 * k); }
        ShortBuffer s = ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer(); for (int i = 0; i < k; i++) to[i] = s.get(i) / 32768f;
    }

    private void count(String key, int v) { prefs().edit().putInt(key, v).commit(); }

    @PluginMethod
    public void run(PluginCall call) {
        final int my = gen, k = n; final RandomAccessFile f = in; final boolean patient = call.getBoolean("patient", false);   // (the emulator check)
        if (k <= 0 || f == null) { call.reject("no song", "NO_SONG"); return; }
        work.execute(() -> {
            long t0 = System.nanoTime(); int cut = prefs().getInt("cut", 0); count("cut", cut + 1);   // if Android closes the app now, this stays
            boolean[] slow = {false};
            try {
                int cores = Runtime.getRuntime().availableProcessors();
                if (core == null) core = new ScnetCore(model(), Math.max(1, Math.min(4, cores - 1)));    // 4 was faster than 6 on the phones measured
                double load = (System.nanoTime() - t0) / 1e9, m0 = core.modelSecs, d0 = core.dspSecs; byte[] b = new byte[2 * ScnetCore.LEN]; double[] best = {1e9}; int[] pieces = {0};
                core.song((at, c, l, r) -> { read(f, 2L * at, c, b, l); read(f, 2L * (k + (long) at), c, b, r); }, k, (from, to, l, r) -> {
                    best[0] = Math.min(best[0], core.lastSecs); pieces[0]++;
                    if (pieces[0] == 1) Log.i(TAG, "first piece " + core.lastSecs + " s");
                    // the best of three: the first is a warm-up, and the page looks through the song at the same time
                    if (to < k && !patient && (pieces[0] == 1 && best[0] > 2.5 * SLOWEST || pieces[0] == 3 && best[0] > SLOWEST)) { slow[0] = true; return false; }
                    if (gen != my) return false;
                    ByteBuffer o = ByteBuffer.allocate(4 * (to - from)).order(ByteOrder.LITTLE_ENDIAN); o.asShortBuffer().put(l, 0, to - from).put(r, 0, to - from);
                    File p = new File(dir(), my + "-" + from + ".pcm"); try (FileOutputStream w = new FileOutputStream(p)) { w.write(o.array()); }
                    synchronized (done) { if (gen != my) return false; done.add(new JSObject().put("from", from).put("to", to).put("url", Uri.fromFile(p).toString())); }
                    notifyListeners("ready", new JSObject().put("n", to));
                    while (to < k && !front && gen == my) Thread.sleep(300);                             // not while another app is used
                    return gen == my;
                });
                double secs = (System.nanoTime() - t0) / 1e9; count("cut", 0);
                if (slow[0]) { count("slow", prefs().getInt("slow", 0) + 1); Log.i(TAG, "too slow: " + best[0] + " s a piece"); call.reject("too slow", "SLOW"); }
                else if (gen != my) call.reject("stopped", "STOPPED");
                else {
                    count("slow", 0); Log.i(TAG, "done in " + secs + " s");
                    call.resolve(new JSObject().put("secs", secs).put("load", load).put("model", core.modelSecs - m0).put("dsp", core.dspSecs - d0).put("piece", best[0]));
                }
            } catch (Throwable e) {                                                                     // (out of memory too)
                Log.e(TAG, "failed", e); count("cut", 0); try { if (core != null) core.close(); } catch (Exception x) { /* gone */ } core = null;
                call.reject(String.valueOf(e), "FAILED");
            }
        });
    }

    /** the finished pieces after from; the ones before it have been read, so their files go */
    @PluginMethod
    public void parts(PluginCall call) {
        int from = call.getInt("from", 0); JSArray list = new JSArray();
        synchronized (done) {
            for (JSObject p : done) if (p.getInteger("to", 0) > from) list.put(p); else { File f = new File(String.valueOf(Uri.parse(p.getString("url")).getPath())); if (f.exists()) f.delete(); }
        }
        call.resolve(new JSObject().put("parts", list));
    }

    @PluginMethod
    public void end(PluginCall call) { int g = ++gen; work.execute(() -> { if (gen == g) free(); }); call.resolve(); }
}
