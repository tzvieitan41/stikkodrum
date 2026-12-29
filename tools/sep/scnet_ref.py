"""Check of native/android/ScnetCore.java: the drums of a song by the same steps in numpy (as exp_separate.py's
scnet-q8 on branch sep-scnet, which the accuracy was measured with), and the comparison with the Java code's.
  python scnet_ref.py make SONG(.mp3/.wav, needs ffmpeg) SONG.pcm REF.pcm [NET.pt]   16-bit, the left channel then the right
      (NET.pt: the same network in 32 bits, from scnet_coreml.py, for the check of native/ios/ScnetCore.swift)
  python scnet_ref.py compare REF.pcm OUT.pcm [DB]     fails below DB (25)
The 8-bit network rounds its numbers by their range, so the slightest change of the sound (1e-7) already moves its answer
by 28 dB below the drums: about 30 dB is as equal as two runs can be."""
import os, subprocess, sys, time, numpy as np
def load(p): a = np.fromfile(p, '<i2').astype(np.float64) / 32768; return a.reshape(2, -1)
if sys.argv[1] == 'make':
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[2], '-ac', '2', '-ar', '44100', '-f', 's16le', '-'], stdout=subprocess.PIPE, check=True).stdout
    pcm = np.frombuffer(raw, '<i2').reshape(-1, 2).T; pcm.tofile(sys.argv[3]); x = pcm.astype(np.float64) / 32768
    if len(sys.argv) > 5:
        import torch; tnet = torch.jit.load(sys.argv[5]).eval()
        def net(z):
            with torch.no_grad(): return tnet(torch.from_numpy(z)).numpy()
    else:
        import onnxruntime as ort
        sess = ort.InferenceSession(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../models/scnet/scnet-drums-q8.onnx'), providers=['CPUExecutionProvider'])
        def net(z): return sess.run(None, {'x': z})[0]
    N, H, T, OV = 4096, 1024, 240, 24
    L, step = (T - 1) * H, (T - 1 - OV) * H; ramp = np.minimum(1, np.minimum(np.arange(1, L + 1), np.arange(L, 0, -1)) / (OV * H)); idx = np.arange(N)[None] + H * np.arange(T)[:, None]
    n = x.shape[1]; out = np.zeros((2, n)); wt = np.zeros(n); i = 0; t0 = time.time()
    while True:
        p = x[:, i:i + L]; k = p.shape[1]; p = np.pad(np.pad(p, ((0, 0), (0, L - k))), ((0, 0), (N // 2, N // 2)), mode='reflect')
        X = (np.fft.rfft(p[:, idx], axis=2) / 64).transpose(0, 2, 1)
        y = net(np.stack([X[0].real, X[0].imag, X[1].real, X[1].imag])[None].astype('f4'))[0]
        fr = np.fft.irfft(np.stack([y[0] + 1j * y[1], y[2] + 1j * y[3]]).transpose(0, 2, 1) * 64, axis=2)
        o = np.zeros((2, N + H * (T - 1))); c = np.zeros(N + H * (T - 1))
        for f in range(T): o[:, f * H:f * H + N] += fr[:, f]; c[f * H:f * H + N] += 1
        o = (o / c)[:, N // 2:N // 2 + L]; out[:, i:i + k] += o[:, :k] * ramp[:k]; wt[i:i + k] += ramp[:k]
        if i + L >= n: break
        i += step
    np.clip(np.round(out / wt * 32768), -32768, 32767).astype('<i2').tofile(sys.argv[4]); print(f'reference: {n / 44100:.1f} s in {time.time() - t0:.1f} s')
else:
    a, b = load(sys.argv[2]), load(sys.argv[3]); assert a.shape == b.shape, (a.shape, b.shape)
    d = 10 * np.log10((a ** 2).sum() / ((a - b) ** 2).sum()); print(f'against the reference: {d:.1f} dB, loudness {20 * np.log10(b.std() / a.std()):+.2f} dB'); sys.exit(int(d < (float(sys.argv[4]) if len(sys.argv) > 4 else 25)))
