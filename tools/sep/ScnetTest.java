package com.stikkodrum.app;

import java.io.DataOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.ShortBuffer;
import java.nio.file.Files;
import java.nio.file.Paths;

/** ScnetCore on a computer: MODEL.onnx SONG.pcm OUT.pcm [THREADS] (16-bit, the left channel then the right) */
public class ScnetTest {
    public static void main(String[] a) throws Exception {
        ShortBuffer s = ByteBuffer.wrap(Files.readAllBytes(Paths.get(a[1]))).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer(); int n = s.remaining() / 2; ByteBuffer o = ByteBuffer.allocate(4 * n).order(ByteOrder.LITTLE_ENDIAN);
        long t0 = System.nanoTime();
        try (ScnetCore c = new ScnetCore(Files.readAllBytes(Paths.get(a[0])), a.length > 3 ? Integer.parseInt(a[3]) : 4)) {
            int[] at = {0};
            c.song((p, k, l, r) -> { for (int i = 0; i < k; i++) { l[i] = s.get(p + i) / 32768f; r[i] = s.get(n + p + i) / 32768f; } }, n, (from, to, l, r) -> {
                if (from != at[0]) throw new IllegalStateException("gap at " + at[0]); at[0] = to;
                for (int i = from; i < to; i++) { o.putShort(2 * i, l[i - from]); o.putShort(2 * (n + i), r[i - from]); } return true;
            });
            if (at[0] != n) throw new IllegalStateException("stopped at " + at[0] + " of " + n);
            System.out.printf("Java: %.1f s of song in %.1f s (network %.1f, the rest %.2f)%n", n / 44100.0, (System.nanoTime() - t0) / 1e9, c.modelSecs, c.dspSecs);
        }
        Files.write(Paths.get(a[2]), o.array());
    }
}
