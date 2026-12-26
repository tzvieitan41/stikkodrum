package com.stikkodrum.bench;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtSession;
import android.app.ActivityManager;
import android.content.Context;
import android.os.Build;
import android.util.Log;
import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.FileReader;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.function.Consumer;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * One piece of sound through each network, a few times, on the phone's processor: always the same piece (for SCNet, 5.6 s
 * of StikkoDrum's own demo song; for HTDemucs, made-up numbers), so the answers can be compared with a server's (ref.json).
 * The small network goes first: if the big one is too much for the phone's memory and Android closes the app, the
 * small one's times are already in the log.
 */
final class Bench {
    static final String TAG = "STIKKO_BENCH";
    static final double LIMIT = 215;         // seconds; Test Lab stops a test after 5 minutes unless told otherwise
    static final double SONG = 240;          // a 4-minute song
    static volatile boolean done = false, ok = false;
    private static boolean started = false;
    private static final StringBuilder out = new StringBuilder();
    private static Consumer<String> show;
    private static long t0;
    private static String head = "";
    private static final java.util.List<String> failed = new java.util.ArrayList<>();

    static synchronized void start(Context c, Consumer<String> s) {
        show = s; if (started) { s.accept(out.toString()); return; }
        started = true; t0 = System.nanoTime();
        Thread t = new Thread(() -> {
            try { run(c); ok = true; } catch (Throwable e) { Log.e(TAG, "failed", e); say("FAILED " + e); }
            say(String.format(Locale.US, "\nDONE after %.0f s", since(t0)));
            // the last picture of the recording: only what matters, on one screen
            StringBuilder e = new StringBuilder("RESULTS\n" + head + "\nseconds for a 4-minute song:\n"); String[] k = median.keySet().toArray(new String[0]); java.util.Arrays.sort(k);
            for (String n : k) e.append(String.format(Locale.US, "%4.0f  %s\n", median.get(n), n));
            e.append(String.format(Locale.US, "\npeak memory %d MB\n", kb("VmHWM") / 1024)); for (String f : failed) e.append("FAILED ").append(f).append('\n');
            show.accept(e.toString()); done = true;
        }, "bench");
        t.setPriority(Thread.MAX_PRIORITY); t.start();
    }
    static String text() { synchronized (out) { return out.toString(); } }
    static double since(long a) { return (System.nanoTime() - a) / 1e9; }
    static void say(String s) { for (String l : s.split("\n")) Log.i(TAG, l); synchronized (out) { out.append(s).append('\n'); show.accept(out.toString()); } }

    // ---- the phone ----
    static String line(String path, String key) {
        try (BufferedReader r = new BufferedReader(new FileReader(path))) { String l; while ((l = r.readLine()) != null) if (key == null || l.startsWith(key)) return l.trim(); } catch (Exception e) { /* not readable */ }
        return "";
    }
    static long kb(String key) { String v = line("/proc/self/status", key).replaceAll("[^0-9]", ""); return v.isEmpty() ? 0 : Long.parseLong(v); }
    static void phone(Context c) {
        ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo(); ((ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(m);
        StringBuilder f = new StringBuilder(); int n = Runtime.getRuntime().availableProcessors();
        for (int i = 0; i < n; i++) { String v = line("/sys/devices/system/cpu/cpu" + i + "/cpufreq/cpuinfo_max_freq", null); f.append(i > 0 ? " " : "").append(v.isEmpty() ? "?" : String.format(Locale.US, "%.1f", Long.parseLong(v) / 1e6)); }
        say("StikkoDrum speed test 1");
        head = Build.MANUFACTURER + " " + Build.MODEL + "\n" + (Build.VERSION.SDK_INT >= 31 ? Build.SOC_MANUFACTURER + " " + Build.SOC_MODEL : Build.HARDWARE) + String.format(Locale.US, ", %.0f GB\n", m.totalMem / 1e9);
        say(Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.RELEASE);
        say("chip " + (Build.VERSION.SDK_INT >= 31 ? Build.SOC_MANUFACTURER + " " + Build.SOC_MODEL : Build.HARDWARE) + ", " + n + " cores: " + f + " GHz");
        say(String.format(Locale.US, "memory %.1f GB, free %.1f GB", m.totalMem / 1e9, m.availMem / 1e9));
    }

    // ---- files ----
    static File copy(Context c, String name) throws Exception {
        File f = new File(c.getFilesDir(), name);
        try (InputStream i = c.getAssets().open(name); OutputStream o = new FileOutputStream(f)) { byte[] b = new byte[1 << 20]; int k; while ((k = i.read(b)) > 0) o.write(b, 0, k); }
        return f;
    }
    /** the weights travel in 16 bits and are used in 32 */
    static void widen(Context c, String from, String to) throws Exception {
        int[] lut = new int[65536];
        for (int i = 0; i < 65536; i++) { int s = (i >> 15) << 31, e = (i >> 10) & 31, m = i & 1023;
            lut[i] = e == 0 ? s | Float.floatToRawIntBits(m * 5.960464477539063e-8f) : e == 31 ? s | 0x7f800000 | (m << 13) : s | ((e + 112) << 23) | (m << 13); }
        try (InputStream i = c.getAssets().open(from); OutputStream o = new FileOutputStream(new File(c.getFilesDir(), to))) {
            byte[] a = new byte[1 << 20], b = new byte[1 << 21]; ByteBuffer w = ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN); int n;
            do { n = 0; int k; while (n < a.length && (k = i.read(a, n, a.length - n)) > 0) n += k;
                w.clear(); for (int j = 0; j + 1 < n; j += 2) w.putInt(lut[(a[j] & 255) | ((a[j + 1] & 255) << 8)]);
                o.write(b, 0, n * 2); } while (n == a.length);
        }
    }
    static JSONObject json(Context c, String name) throws Exception {
        ByteArrayOutputStream o = new ByteArrayOutputStream(); try (InputStream i = c.getAssets().open(name)) { byte[] b = new byte[65536]; int k; while ((k = i.read(b)) > 0) o.write(b, 0, k); }
        return new JSONObject(o.toString("UTF-8"));
    }

    // ---- the made-up sound: the same numbers as in lab/htd-speed.html ----
    static int seed;
    static FloatBuffer noise(int n, float gain) {
        FloatBuffer f = ByteBuffer.allocateDirect(n * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
        for (int i = 0; i < n; i++) { seed = seed * 1103515245 + 12345; f.put(i, (float) (gain * ((seed & 0xffffffffL) / 4294967296.0 - 0.5))); }
        return f;
    }
    static FloatBuffer floats(File f) throws Exception {
        ByteBuffer b = ByteBuffer.allocateDirect((int) f.length()).order(ByteOrder.LITTLE_ENDIAN);
        try (java.io.FileInputStream i = new java.io.FileInputStream(f)) { while (b.hasRemaining() && i.getChannel().read(b) > 0) { /* on */ } }
        b.flip(); return b.asFloatBuffer();
    }
    /** signal to error against the server's answer, in dB */
    static double match(OrtSession.Result r, JSONObject ref, String[] names, String[] keys, int[] strides) throws Exception {
        double se = 0, sr = 0;
        for (int k = 0; k < names.length; k++) { FloatBuffer d = ((OnnxTensor) r.get(names[k]).get()).getFloatBuffer(); JSONArray q = ref.getJSONArray(keys[k]);
            for (int i = 0; i < q.length(); i++) { double v = q.getDouble(i), e = d.get(i * strides[k]) - v; se += e * e; sr += v * v; } }
        return 10 * Math.log10(sr / (se + 1e-20));
    }

    interface Check { double of(OrtSession.Result r) throws Exception; }
    static final Map<String, Double> median = new HashMap<>();

    /** hop: how many seconds of a song each piece takes care of (the pieces overlap) */
    static void one(OrtEnvironment env, String name, File model, Map<String, OnnxTensor> in, double hop, int threads, boolean xnn, int runs, double need, Check check) {
        if (since(t0) + need > LIMIT) { say("\n" + name + ": no time left"); return; }
        say(String.format(Locale.US, "\n%s, %d threads%s", name, threads, xnn ? ", XNNPACK" : ""));
        try (OrtSession.SessionOptions so = new OrtSession.SessionOptions()) {
            so.setCPUArenaAllocator(false); so.setMemoryPatternOptimization(false);
            if (xnn) { so.addXnnpack(Collections.singletonMap("intra_op_num_threads", "" + threads)); so.setIntraOpNumThreads(1); so.addConfigEntry("session.intra_op.allow_spinning", "0"); }
            else so.setIntraOpNumThreads(threads);
            long t = System.nanoTime();
            try (OrtSession s = env.createSession(model.getPath(), so)) {
                StringBuilder l = new StringBuilder(String.format(Locale.US, "  load %.1f s, runs", since(t))); double[] ms = new double[runs]; double snr = 0; int n = 0;
                for (int i = 0; i < runs; i++) {
                    if (i > 1 && since(t0) + ms[i - 1] > LIMIT) break;
                    t = System.nanoTime(); try (OrtSession.Result r = s.run(in)) { ms[i] = since(t); n++; if (i == 0) snr = check.of(r); }
                    l.append(String.format(Locale.US, " %.2f", ms[i]));
                }
                double[] q = java.util.Arrays.copyOfRange(ms, n > 1 ? 1 : 0, n); java.util.Arrays.sort(q); double med = q[q.length / 2];
                say(l + " s"); say(String.format(Locale.US, "  same as the server: %.0f dB, memory now %d peak %d MB", snr, kb("VmRSS") / 1024, kb("VmHWM") / 1024));
                double song = med * Math.ceil(SONG / hop); say(String.format(Locale.US, "  => 4-minute song: %.0f s", song));
                String k = name + " " + threads + (xnn ? "x" : ""); median.put(k, song);
            }
        } catch (Throwable e) { Log.e(TAG, name, e); failed.add(name + " " + threads); say("  FAILED " + String.valueOf(e.getMessage()).split("\n")[0]); }
    }

    static void run(Context c) throws Exception {
        phone(c);
        JSONObject ref = json(c, "ref.json"); OrtEnvironment env = OrtEnvironment.getEnvironment(); say("ONNX Runtime " + env.getVersion());
        int cores = Runtime.getRuntime().availableProcessors(), more = Math.max(2, Math.min(6, cores - 1));
        // SCNet: 240 frames of 1024 samples; pieces overlap by 24 frames
        File sc = copy(c, "scnet-drums-q8.onnx"); JSONObject rs = ref.getJSONObject("scnet"); int st = rs.getInt("stride");
        widen(c, "scnet-in.f16", "scnet-in.data"); Map<String, OnnxTensor> si = new HashMap<>(); si.put("x", OnnxTensor.createTensor(env, floats(new File(c.getFilesDir(), "scnet-in.data")), new long[]{1, 4, 2049, 240}));
        Check cs = r -> match(r, rs, new String[]{"y"}, new String[]{"ref"}, new int[]{st}); double sh = 215 * 1024 / 44100.0;
        one(env, "SCNet", sc, si, sh, 4, false, 4, 5, cs);
        one(env, "SCNet", sc, si, sh, more, false, 3, 10, cs);
        // HTDemucs: 7.8 s, pieces overlap by a quarter
        int L = ref.getInt("L"), F = ref.getInt("F"), T = ref.getInt("T"); File hm = copy(c, "htd.onnx"); widen(c, "htd.f16", "htd.data");
        seed = 12345; Map<String, OnnxTensor> hi = new HashMap<>(); hi.put("mix", OnnxTensor.createTensor(env, noise(2 * L, .2f), new long[]{1, 2, L})); hi.put("mag", OnnxTensor.createTensor(env, noise(4 * F * T, 1f), new long[]{1, 4, F, T}));
        JSONObject ix = ref.getJSONObject("ref_idx"), rh = ref.getJSONObject("ref"); int a = ix.getInt("time_stride"), b = ix.getInt("freq_stride");
        Check ch = r -> match(r, rh, new String[]{"time", "freq"}, new String[]{"time", "freq"}, new int[]{a, b}); double hh = L / 44100.0 * 0.75;
        one(env, "HTDemucs", hm, hi, hh, 4, false, 3, 20, ch);
        one(env, "HTDemucs", hm, hi, hh, more, false, 2, 40, ch);
        // does it slow down when it gets warm? the small network again, for as long as a song would take
        if (since(t0) < LIMIT - 45) one(env, "SCNet, warm phone", sc, si, sh, 4, false, 12, 30, cs);
        // another way to do the sums; it keeps more memory, so it goes last
        one(env, "SCNet", sc, si, sh, 4, true, 3, 15, cs);
        one(env, "HTDemucs", hm, hi, hh, 4, true, 2, 50, ch);
        String[] k = median.keySet().toArray(new String[0]); java.util.Arrays.sort(k); say("\n4-MINUTE SONG"); for (String s : k) say(String.format(Locale.US, "  %-20s %4.0f s", s, median.get(s)));
    }
}
