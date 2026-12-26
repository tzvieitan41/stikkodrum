package com.stikkodrum.bench;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.view.WindowManager;
import android.widget.ScrollView;
import android.widget.TextView;
import java.io.OutputStream;

/** Shows the results as they come in: what matters is readable in the screen recording. */
public class MainActivity extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        TextView t = new TextView(this);
        t.setTextColor(Color.WHITE); t.setBackgroundColor(Color.BLACK); t.setTextSize(13); t.setTypeface(Typeface.MONOSPACE); t.setPadding(28, 90, 20, 40);
        ScrollView s = new ScrollView(this); s.setBackgroundColor(Color.BLACK); s.addView(t); setContentView(s);
        Bench.start(getApplicationContext(), text -> runOnUiThread(() -> { t.setText(text); if (text.startsWith("RESULTS")) t.setTextSize(19); s.post(() -> s.fullScroll(ScrollView.FOCUS_DOWN)); }));
        if ("com.google.intent.action.TEST_LOOP".equals(getIntent().getAction())) new Thread(this::loop, "loop").start();
    }
    /** a Game Loop test: when the numbers are in, leave them on the screen for the recording, save them, and close */
    private void loop() {
        try {
            while (!Bench.done) Thread.sleep(500);
            Thread.sleep(8000);
            Uri u = getIntent().getData();
            if (u != null) try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(Bench.text().getBytes("UTF-8")); }
        } catch (Exception e) { Log.w(Bench.TAG, "no file for the results: " + e); }
        Log.i(Bench.TAG, "CLOSED"); runOnUiThread(this::finish);
    }
}
