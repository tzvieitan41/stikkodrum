package com.stikkodrum.bench;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.WindowManager;
import android.widget.ScrollView;
import android.widget.TextView;

/** Shows the results as they come in: what matters is readable in the screen recording. */
public class MainActivity extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        TextView t = new TextView(this);
        t.setTextColor(Color.WHITE); t.setBackgroundColor(Color.BLACK); t.setTextSize(13); t.setTypeface(Typeface.MONOSPACE); t.setPadding(28, 90, 20, 40);
        ScrollView s = new ScrollView(this); s.setBackgroundColor(Color.BLACK); s.addView(t); setContentView(s);
        Bench.start(getApplicationContext(), text -> runOnUiThread(() -> { t.setText(text); if (text.startsWith("RESULTS")) t.setTextSize(19); s.post(() -> s.fullScroll(ScrollView.FOCUS_DOWN)); }));
    }
}
