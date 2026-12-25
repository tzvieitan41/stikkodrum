"""Experiment: the drum track of every song in a folder, by a bigger separation model than the app's Open-Unmix,
to measure what a better separation would give the detector (tools/bench/songs_eval.js --stem OUT).
Usage: python exp_separate.py MODEL IN_DIR OUT_DIR    MODEL: htdemucs | htdemucs_ft | roformer18
Writes OUT_DIR/<song>.wav (16-bit stereo 44.1 kHz drums) and OUT_DIR/_speed.json (seconds of work per second of audio).
"""
import glob, json, os, sys, time
import numpy as np, soundfile as sf, torch

model_name, src, out = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
torch.set_num_threads(os.cpu_count() or 4)
files = sorted(f for f in glob.glob(os.path.join(src, '*.wav')) if not f.endswith('.drums.wav'))

if model_name.startswith('htdemucs'):
    from demucs.pretrained import get_model
    from demucs.apply import apply_model
    model = get_model(model_name); model.eval()
    di = model.sources.index('drums')
    def separate(x):                      # x: (2, n) float32 at 44.1 kHz
        wav = torch.from_numpy(x); ref = wav.mean(0); m, s = ref.mean(), ref.std() + 1e-8
        with torch.no_grad():
            y = apply_model(model, ((wav - m) / s)[None], device='cpu', shifts=1, split=True, overlap=0.25, progress=False)[0]
        return (y[di] * s + m).numpy()
elif model_name == 'roformer18':
    from transformers import AutoModel
    model = AutoModel.from_pretrained('HiDolen/Mini-BS-RoFormer-18M', trust_remote_code=True); model.eval()
    def separate(x):
        with torch.no_grad():
            y = model.separate(torch.from_numpy(x), batch_size=2)
        y = y.detach().cpu().float().numpy() if torch.is_tensor(y) else np.asarray(y, np.float32)
        y = y.reshape(-1, *y.shape[-2:])   # stems first: bass, drums, other, vocals
        return y[1] if y.shape[0] >= 2 else y[0]
elif model_name == 'scnet-q8':        # the 17 MB file of lab/scnet-speed.html, cut up the same way (240 frames, 24 of them shared)
    import onnxruntime as ort
    sess = ort.InferenceSession(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'scnet-drums-q8.onnx'), providers=['CPUExecutionProvider'])
    N, H, T, OV = 4096, 1024, 240, 24
    L, step = (T - 1) * H, (T - 1 - OV) * H
    ramp = np.minimum(1, np.minimum(np.arange(1, L + 1), np.arange(L, 0, -1)) / (OV * H))
    idx = np.arange(N)[None] + H * np.arange(T)[:, None]
    class model:                       # for the count below
        parameters = staticmethod(lambda: [torch.zeros(10_080_000)])
    def separate(x):
        n = x.shape[1]; out = np.zeros((2, n)); wt = np.zeros(n); i = 0
        while True:
            p = x[:, i:i + L]; k = p.shape[1]; p = np.pad(np.pad(p, ((0, 0), (0, L - k))), ((0, 0), (N // 2, N // 2)), mode='reflect')
            X = (np.fft.rfft(p[:, idx], axis=2) / 64).transpose(0, 2, 1)
            y = sess.run(None, {'x': np.stack([X[0].real, X[0].imag, X[1].real, X[1].imag])[None].astype('f4')})[0][0]
            fr = np.fft.irfft(np.stack([y[0] + 1j * y[1], y[2] + 1j * y[3]]).transpose(0, 2, 1) * 64, axis=2)
            o = np.zeros((2, N + H * (T - 1))); c = np.zeros(N + H * (T - 1))
            for f in range(T): o[:, f * H:f * H + N] += fr[:, f]; c[f * H:f * H + N] += 1
            o = (o / c)[:, N // 2:N // 2 + L]
            out[:, i:i + k] += o[:, :k] * ramp[:k]; wt[i:i + k] += ramp[:k]
            if i + L >= n: break
            i += step
        return (out / wt).astype(np.float32)
else:
    sys.exit('unknown model ' + model_name)

params = sum(p.numel() for p in model.parameters())
print(f'{model_name}: {params / 1e6:.1f} M parameters, {len(files)} songs, {torch.get_num_threads()} threads', flush=True)
work = audio = 0.0
for i, f in enumerate(files):
    x, sr = sf.read(f, dtype='float32', always_2d=True)
    assert sr == 44100, (f, sr)
    x = np.ascontiguousarray((x if x.shape[1] == 2 else np.repeat(x[:, :1], 2, 1)).T)
    t0 = time.time(); y = separate(x); dt = time.time() - t0
    if y.shape[0] != 2: y = y.T
    n = x.shape[1]; y = y[:, :n] if y.shape[1] >= n else np.pad(y, ((0, 0), (0, n - y.shape[1])))
    sf.write(os.path.join(out, os.path.basename(f)), np.clip(y.T, -1, 1), 44100, subtype='PCM_16')
    work += dt; audio += n / 44100
    if i % 10 == 0: print(f'{i + 1}/{len(files)} {os.path.basename(f)} {dt:.1f} s for {n / 44100:.1f} s', flush=True)
json.dump({'model': model_name, 'params_m': round(params / 1e6, 1), 'songs': len(files), 'audio_s': round(audio, 1), 'work_s': round(work, 1),
           'x_realtime': round(audio / max(work, 1e-6), 2), 'threads': torch.get_num_threads()}, open(os.path.join(out, '_speed.json'), 'w'))
print(f'done: {audio:.0f} s of audio in {work:.0f} s ({audio / max(work, 1e-6):.2f}x real time)', flush=True)
