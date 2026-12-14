package com.stikkodrum.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.channels.FileChannel;
import java.util.ArrayList;

/**
 * Listen: records the song playing near the phone ("Listen to a song playing", "Play from Spotify / YouTube")
 * without stopping the music another app plays, and keeps recording while the user is in that app (a foreground
 * service of type microphone, ListenService, with its notification). The same calls as the iPhone's
 * (native/ios/StikkoNative.swift: Listen):
 *   start()                -> {sampleRate}; codes DENIED, NO_INPUT, BUSY, FAILED
 *   status()               -> {samples, sampleRate, db: [levels of the 4096-sample blocks since the last call], peak, stopped}
 *   stop({keep, from, to}) -> {path} of a mono 16-bit WAV with seconds from..to when keep, else {}
 * Also "Share" from Spotify, YouTube or any app (a link as text, MainActivity hands it over): kept until the page
 * takes it with takeShared() -> {text, subject} or {} (the page asks when it starts and whenever it comes back), and
 * also announced as the event "shared".
 */
@CapacitorPlugin(name = "Listen", permissions = { @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone") })
public class ListenPlugin extends Plugin {
    static ListenPlugin instance;
    static JSObject pendingShare;
    static final int BLOCK = 4096;
    static final double MAX_SECONDS = 600;

    private AudioRecord rec;
    private Thread loop;
    private volatile boolean on = false;
    private volatile boolean failed = false;
    private File pcm;
    private int rate = 48000;
    private final Object lock = new Object();
    private long samples = 0;
    private ArrayList<Double> levels = new ArrayList<>();
    private double peak = 0, acc = 0;
    private int accN = 0;

    @Override
    public void load() { instance = this; }

    // a link shared to the app ("Share" -> StikkoDrum in Spotify or YouTube)
    static void shared(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        if (text == null || text.isEmpty()) return;
        JSObject o = new JSObject();
        o.put("text", text);
        String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        if (subject != null) o.put("subject", subject);
        intent.setAction(Intent.ACTION_MAIN);           // handled: not again after a rotation
        pendingShare = o;
        if (instance != null) instance.notifyListeners("shared", o, false);
    }

    @PluginMethod
    public void takeShared(PluginCall call) {
        JSObject o = pendingShare; pendingShare = null;
        call.resolve(o != null ? o : new JSObject());
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) { requestPermissionForAlias("microphone", call, "afterPermission"); return; }
        begin(call);
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) begin(call);
        else call.reject("No microphone access", "DENIED");
    }

    private void begin(PluginCall call) {
        if (on) { call.reject("Already listening", "BUSY"); return; }
        Context ctx = getContext();
        int min = -1;
        for (int r : new int[] { 48000, 44100 }) {
            min = AudioRecord.getMinBufferSize(r, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
            if (min > 0) { rate = r; break; }
        }
        if (min <= 0) { call.reject("No microphone input", "NO_INPUT"); return; }
        // the sound as it is: no noise suppression or level control when the phone offers that
        AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        int source = "true".equals(am.getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED))
            ? MediaRecorder.AudioSource.UNPROCESSED : MediaRecorder.AudioSource.MIC;
        try {
            rec = new AudioRecord(source, rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min * 4, BLOCK * 8));
        } catch (Exception e) { rec = null; }
        if (rec == null || rec.getState() != AudioRecord.STATE_INITIALIZED) {
            if (rec != null) rec.release();
            rec = null; call.reject("No microphone input", "NO_INPUT"); return;
        }
        final BufferedOutputStream out;
        try {
            pcm = new File(ctx.getCacheDir(), "listen-" + System.currentTimeMillis() + ".pcm");
            out = new BufferedOutputStream(new FileOutputStream(pcm), 1 << 16);
        } catch (IOException e) {
            rec.release(); rec = null; call.reject("Recording file: " + e.getMessage(), "FAILED"); return;
        }
        try { rec.startRecording(); } catch (Exception e) { /* checked below */ }
        if (rec.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) {
            rec.release(); rec = null; try { out.close(); } catch (IOException e) { } pcm.delete();
            call.reject("Microphone busy or unavailable", "NO_INPUT"); return;
        }
        // the service only once the microphone works: a service stopped before it is in the foreground crashes the app
        try {
            ContextCompat.startForegroundService(ctx, new Intent(ctx, ListenService.class));
        } catch (Exception e) {
            try { rec.stop(); } catch (Exception x) { } rec.release(); rec = null; try { out.close(); } catch (IOException x) { } pcm.delete();
            call.reject("Cannot keep listening in the background: " + e.getMessage(), "FAILED"); return;
        }
        synchronized (lock) { samples = 0; levels = new ArrayList<>(); peak = 0; acc = 0; accN = 0; }
        failed = false; on = true;
        final AudioRecord r = rec;
        loop = new Thread(() -> {
            short[] buf = new short[BLOCK];
            ByteBuffer bb = ByteBuffer.allocate(BLOCK * 2).order(ByteOrder.LITTLE_ENDIAN);
            long max = (long) (MAX_SECONDS * rate);
            while (on) {
                int n = r.read(buf, 0, buf.length);
                if (n < 0) { failed = true; break; }
                if (n == 0) continue;
                synchronized (lock) {
                    if (samples >= max) continue;
                    bb.clear();
                    double pk = peak;
                    for (int i = 0; i < n; i++) {
                        short s = buf[i]; bb.putShort(s);
                        double v = s / 32768.0; acc += v * v; accN++;
                        if (Math.abs(v) > pk) pk = Math.abs(v);
                        if (accN == BLOCK) { levels.add(10 * Math.log10(acc / BLOCK + 1e-12)); acc = 0; accN = 0; }
                    }
                    peak = pk; samples += n;
                }
                try { out.write(bb.array(), 0, n * 2); } catch (IOException e) { failed = true; break; }
            }
            try { out.close(); } catch (IOException e) { }
        }, "StikkoDrum listen");
        loop.start();
        JSObject res = new JSObject();
        res.put("sampleRate", rate);
        call.resolve(res);
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject res = new JSObject();
        JSArray db = new JSArray();
        synchronized (lock) {
            for (Double d : levels) db.put(d);
            levels = new ArrayList<>();
            res.put("samples", samples);
            res.put("peak", peak);
            peak = 0;
            res.put("stopped", !on || failed || samples >= (long) (MAX_SECONDS * rate));
        }
        res.put("sampleRate", rate);
        res.put("db", db);
        call.resolve(res);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        final boolean keep = Boolean.TRUE.equals(call.getBoolean("keep", false));
        final double from = call.getDouble("from", 0.0);
        final double to = call.getDouble("to", -1.0);
        on = false;
        new Thread(() -> {
            try { if (loop != null) loop.join(2000); } catch (InterruptedException e) { }
            if (rec != null) { try { rec.stop(); } catch (Exception e) { } rec.release(); rec = null; }
            stopService();
            File src = pcm; pcm = null;
            if (src == null) { call.resolve(); return; }
            if (!keep) { src.delete(); call.resolve(); return; }
            try {
                File wav = new File(src.getParentFile(), src.getName().replace(".pcm", ".wav"));
                long total = src.length() / 2;
                long a = Math.max(0, Math.min(total, (long) (from * rate)));
                long b = to > from ? Math.max(a, Math.min(total, (long) (to * rate))) : total;
                writeWav(src, wav, a, b, rate);
                src.delete();
                JSObject res = new JSObject();
                res.put("path", "file://" + wav.getAbsolutePath());
                call.resolve(res);
            } catch (IOException e) {
                src.delete();
                call.reject("Saving failed: " + e.getMessage(), "EXPORT");
            }
        }).start();
    }

    private void stopService() {
        Context ctx = getContext();
        ctx.stopService(new Intent(ctx, ListenService.class));
    }

    // samples a..b of the raw 16-bit file, as a mono WAV
    static void writeWav(File pcm, File wav, long a, long b, int rate) throws IOException {
        long n = b - a;
        ByteBuffer h = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN);
        h.put("RIFF".getBytes()).putInt((int) (36 + 2 * n)).put("WAVE".getBytes()).put("fmt ".getBytes()).putInt(16)
         .putShort((short) 1).putShort((short) 1).putInt(rate).putInt(rate * 2).putShort((short) 2).putShort((short) 16)
         .put("data".getBytes()).putInt((int) (2 * n));
        h.flip();
        try (RandomAccessFile in = new RandomAccessFile(pcm, "r"); FileOutputStream os = new FileOutputStream(wav)) {
            FileChannel oc = os.getChannel();
            oc.write(h);
            FileChannel ic = in.getChannel();
            long pos = 2 * a, left = 2 * n;
            while (left > 0) { long t = ic.transferTo(pos, left, oc); if (t <= 0) break; pos += t; left -= t; }
        }
    }
}
