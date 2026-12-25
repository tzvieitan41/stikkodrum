package com.stikkodrum.bench;

import static org.junit.Assert.assertTrue;

import android.app.Instrumentation;
import android.content.Intent;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Opens the app and waits for it to finish (it stops by itself after about four minutes). */
@RunWith(AndroidJUnit4.class)
public class BenchTest {
    @Test public void speed() throws Exception {
        Instrumentation i = InstrumentationRegistry.getInstrumentation();
        Intent t = new Intent(i.getTargetContext(), MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        i.startActivitySync(t);
        long a = System.currentTimeMillis();
        while (!Bench.done && System.currentTimeMillis() - a < 285000) Thread.sleep(500);
        Thread.sleep(6000);          // the results stay on the screen, for the recording
        assertTrue("finished", Bench.done && Bench.ok);
    }
}
