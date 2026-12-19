"""Mac check of native/ios/HtdCore.swift: the drums of a test song by demucs' own apply_model (as
tools/sep/exp_separate.py, without the random shift), and the comparison with the Swift code's.
  python htd_ref.py make SONG.wav IN.f32 REF.f32     (needs torch and demucs)
  python htd_ref.py compare REF.f32 OUT.f32"""
import sys, numpy as np
if sys.argv[1] == 'make':
    import torch
    from scipy.io import wavfile
    from demucs.pretrained import get_model
    from demucs.apply import apply_model
    sr, x = wavfile.read(sys.argv[2]); assert sr == 44100
    x = (x.astype(np.float32) / 32768).T.copy() if x.dtype == np.int16 else x.astype(np.float32).T.copy()
    x = np.round(x * 32768).clip(-32768, 32767) / 32768   # the 16 bits the app sends
    x = x.astype(np.float32); x.tofile(sys.argv[3])
    model = get_model('htdemucs'); model.eval(); di = model.sources.index('drums')
    wav = torch.from_numpy(x); ref = wav.mean(0); m, s = ref.mean(), ref.std() + 1e-8
    with torch.no_grad():
        y = apply_model(model, ((wav - m) / s)[None], device='cpu', shifts=0, split=True, overlap=0.25, progress=False)[0]
    (y[di] * s + m).numpy().astype(np.float32).tofile(sys.argv[4])
    print('reference', x.shape, flush=True)
else:
    r = np.fromfile(sys.argv[2], np.float32).astype(np.float64); o = np.fromfile(sys.argv[3], np.float32).astype(np.float64)
    n = len(r) // 2; r = r.reshape(2, n); o = o.reshape(2, n)
    snr = lambda a, b: 10 * np.log10((b ** 2).sum() / (((a - b) ** 2).sum() + 1e-20))
    print('SNR whole song', round(snr(o, r), 1), 'dB; rms out', round(float(np.sqrt((o ** 2).mean())), 5), 'ref', round(float(np.sqrt((r ** 2).mean())), 5))
    sec = 44100
    print('SNR per 5 s:', [round(snr(o[:, i:i + 5 * sec], r[:, i:i + 5 * sec]), 1) for i in range(0, n, 5 * sec)])
    ok = snr(o, r) > 25
    print('OK' if ok else 'TOO FAR FROM DEMUCS'); sys.exit(0 if ok else 1)
