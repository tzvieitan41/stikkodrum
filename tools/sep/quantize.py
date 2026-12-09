"""8-bit versions of the drum separation model (Open-Unmix UMX-HQ drums, MIT), and how close they stay to it.

Weights of the LSTM and matrix layers stored as 8-bit integers (dynamic quantization, onnxruntime): a quarter
of the size, and less work on the phone. Writes OUT/q8-*.onnx (matrix layers only, LSTMs only, both, both with
one scale per output channel) and OUT/quant.md: sizes, how far each one's drum estimate is from the original on real song
material (dB, higher = closer), and speed on one CPU thread.
usage: python3 tools/sep/quantize.py SONGS_DIR OUT
       python3 tools/sep/quantize.py --long SONGS_DIR long4.wav   (8 songs in a row, for timing)
"""
import os, sys, time, glob
import numpy as np, onnxruntime as ort
from onnxruntime.quantization import quantize_dynamic, QuantType
from scipy.io import wavfile
from scipy.signal import resample_poly

SRC = 'models/umxhq-drums.onnx'
NFFT, HOP, BINS, FRAMES = 4096, 1024, 2049, 284

def mags(path):
    sr, x = wavfile.read(path)
    x = x.astype(np.float32) / (32768.0 if x.dtype == np.int16 else 1.0)
    if x.ndim == 1: x = np.stack([x, x], 1)
    if sr != 44100: x = resample_poly(x, 44100, sr, axis=0).astype(np.float32)
    n = HOP * 280
    x = x[:n] if len(x) >= n else np.pad(x, ((0, n - len(x)), (0, 0)))
    w = 0.5 - 0.5 * np.cos(2 * np.pi * np.arange(NFFT) / NFFT)
    out = []
    for ch in range(2):
        s = np.pad(x[:, ch], (NFFT // 2, NFFT // 2), mode='reflect')
        fr = np.stack([s[i * HOP:i * HOP + NFFT] * w for i in range(1 + (len(s) - NFFT) // HOP)])
        out.append(np.abs(np.fft.rfft(fr, axis=1)).T)          # [bins, frames]
    return np.stack(out)[None].astype(np.float32)               # [1, 2, bins, frames]

def session(path):
    o = ort.SessionOptions(); o.intra_op_num_threads = 1; o.inter_op_num_threads = 1
    return ort.InferenceSession(path, o, providers=['CPUExecutionProvider'])

def main(songs, out):
    os.makedirs(out, exist_ok=True)
    variants = {'fp32': SRC}
    for name, ops, pc in (('q8-mm', ['MatMul'], False), ('q8-lstm', ['LSTM'], False),
                          ('q8-all', ['MatMul', 'LSTM'], False), ('q8-all-pc', ['MatMul', 'LSTM'], True)):
        p = os.path.join(out, name + '.onnx')
        try:
            quantize_dynamic(SRC, p, weight_type=QuantType.QInt8, op_types_to_quantize=ops, per_channel=pc)
            variants[name] = p
        except Exception as e:
            print('could not make', name, e)
    files = sorted(glob.glob(os.path.join(songs, '*.wav')))[:6]
    inputs = [mags(f) for f in files]
    sess = {k: session(v) for k, v in variants.items()}
    name_in = sess['fp32'].get_inputs()[0].name
    ref = [sess['fp32'].run(None, {name_in: x})[0] for x in inputs]
    md = ['# Drum separation model in 8 bits', '',
          f'{len(files)} pieces of song-like material (6.5 s each). Closeness = drum estimate vs the original model, dB (higher = closer; 30+ is inaudible in practice).', '',
          '| model | size MB | closeness dB | ms per piece (1 thread) |', '|---|---|---|---|']
    for k, s in sess.items():
        outs = [s.run(None, {name_in: x})[0] for x in inputs]
        num = sum(float((r ** 2).sum()) for r in ref); den = sum(float(((r - o) ** 2).sum()) for r, o in zip(ref, outs))
        close = 10 * np.log10(num / den) if den > 0 else float('inf')
        t = time.perf_counter()
        for x in inputs: s.run(None, {name_in: x})
        ms = (time.perf_counter() - t) * 1000 / len(inputs)
        md.append(f'| {k} | {os.path.getsize(variants[k]) / 1e6:.1f} | {close:.1f} | {ms:.0f} |')
    open(os.path.join(out, 'quant.md'), 'w').write('\n'.join(md) + '\n')
    print('\n'.join(md))



def long_song(songs, out, n=8):
    """n benchmark songs in a row, as one file (a 4-minute song for timing)"""
    parts, sr0 = [], None
    for f in sorted(glob.glob(os.path.join(songs, '*.wav')))[:n]:
        sr, x = wavfile.read(f); sr0 = sr0 or sr; parts.append(x)
    wavfile.write(out, sr0, np.concatenate(parts))

if __name__ == '__main__':
    if sys.argv[1] == '--long': long_song(sys.argv[2], sys.argv[3])
    else: main(sys.argv[1], sys.argv[2])
