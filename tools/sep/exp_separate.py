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
