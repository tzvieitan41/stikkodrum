"""HTDemucs (MIT, Meta) -> ONNX for onnxruntime-web, with the STFT and inverse STFT left outside the network
(the browser does them), as the phone speed test and a later app version need it.
Usage: python htd_onnx.py OUT_DIR
Writes OUT_DIR/htd.onnx (graph; weights as external data "htd.data"), OUT_DIR/htd.f16 (those weights in 16 bits:
half the download; the page widens them back to 32 bits), OUT_DIR/meta.json (shapes, checks).
Network inputs:  mix (1, 2, L) waveform of one 7.8 s chunk; mag (1, 4, 2048, T) its spectrogram, complex as channels
                 [left real, left imag, right real, right imag] (nfft 4096, hop 1024, as HTDemucs._spec).
Network outputs: time (1, 4, 2, L) time-branch sources; freq (1, 4, 4, 2048, T) frequency-branch sources in the same
                 complex-as-channels layout (inverse STFT as HTDemucs._ispec, then add to time).
"""
import json, os, sys, time
import numpy as np, torch, onnx, onnxruntime as ort
from demucs.pretrained import get_model
from demucs.htdemucs import HTDemucs

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
bag = get_model('htdemucs'); m = bag.models[0] if hasattr(bag, 'models') else bag
m.eval(); assert isinstance(m, HTDemucs), type(m)
L = int(m.segment * m.samplerate); T = -(-L // m.hop_length); F = m.nfft // 2
print('segment', float(m.segment), 'samples', L, 'frames', T, 'sources', m.sources, 'nfft', m.nfft, 'hop', m.hop_length, 'cac', m.cac, flush=True)
assert m.cac and m.audio_channels == 2

class Wrap(torch.nn.Module):
    """HTDemucs.forward with _spec/_magnitude fed from the input and _mask/_ispec returning the raw frequency branch."""
    def __init__(self, net): super().__init__(); self.net = net
    def forward(self, mix, mag):
        net, box = self.net, {}
        def ispec(z, length=None, scale=0):
            box['z'] = z
            return torch.zeros(z.shape[0], z.shape[1], mix.shape[1], length, dtype=mix.dtype)
        net._spec = lambda x: None; net._magnitude = lambda z: mag; net._mask = lambda z, x: x; net._ispec = ispec
        try:
            y = net(mix)
        finally:
            for k in ('_spec', '_magnitude', '_mask', '_ispec'): net.__dict__.pop(k, None)
        return y, box['z']

def finish(net, mix, z, t, f):   # the part the browser does: back to waveforms
    return t + HTDemucs._ispec(net, HTDemucs._mask(net, z, f), L)

g = torch.Generator().manual_seed(0)
# a test signal with drum-like bursts over noise and tones, so the check is not on silence
n = torch.arange(L) / m.samplerate
mix = 0.05 * torch.randn(1, 2, L, generator=g) + 0.2 * torch.sin(2 * np.pi * 220 * n) * (n % 0.5 < 0.3)
mix[..., (n % 0.25 < 0.01)] += 0.5 * torch.randn(1, 2, int((n % 0.25 < 0.01).sum()), generator=g)
with torch.no_grad():
    t0 = time.time(); ref = m(mix); t_ref = time.time() - t0
    z = HTDemucs._spec(m, mix); mag = HTDemucs._magnitude(m, z)
    assert tuple(mag.shape) == (1, 4, F, T), mag.shape
    w = Wrap(m).eval(); yt, zf = w(mix, mag)
    d_wrap = float((finish(m, mix, z, yt, zf) - ref).abs().max())
print('pytorch', round(t_ref, 2), 's per chunk; wrapper vs model max diff', d_wrap, flush=True)
assert d_wrap < 1e-4

full = os.path.join(out, 'full.onnx')
torch.onnx.export(w, (mix, mag), full, opset_version=17, input_names=['mix', 'mag'], output_names=['time', 'freq'], do_constant_folding=True)

def run_check(path, tag):
    s = ort.InferenceSession(path, providers=['CPUExecutionProvider'])
    t0 = time.time(); a, b = s.run(None, {'mix': mix.numpy(), 'mag': mag.numpy()}); dt = time.time() - t0
    y = finish(m, mix, z, torch.from_numpy(a), torch.from_numpy(b))
    di = m.sources.index('drums'); r = ref[0, di]; e = y[0, di] - r
    snr = float(10 * torch.log10((r ** 2).sum() / ((e ** 2).sum() + 1e-12)))
    print(f'{tag}: onnxruntime {dt:.2f} s per chunk, max diff {float((y - ref).abs().max()):.2e}, drums SNR vs PyTorch {snr:.1f} dB', flush=True)
    return dict(seconds=round(dt, 2), max_diff=float((y - ref).abs().max()), drums_snr_db=round(snr, 1))

c32 = run_check(full, 'fp32')
mod = onnx.load(full)
onnx.save_model(mod, os.path.join(out, 'htd.onnx'), save_as_external_data=True, all_tensors_to_one_file=True, location='htd.data', size_threshold=1024)
os.remove(full)
graph = onnx.load(os.path.join(out, 'htd.onnx'), load_external_data=False)
ext = []
for t in graph.graph.initializer:
    if t.data_location == onnx.TensorProto.EXTERNAL:
        kv = {e.key: e.value for e in t.external_data}
        assert t.data_type == onnx.TensorProto.FLOAT, (t.name, t.data_type)
        assert int(kv.get('offset', 0)) % 4 == 0 and int(kv['length']) % 4 == 0, (t.name, kv)
        ext.append(int(kv['length']))
raw = np.fromfile(os.path.join(out, 'htd.data'), '<f4')
assert np.isfinite(raw).all() and np.abs(raw).max() < 60000, np.abs(raw).max()
raw.astype('<f2').tofile(os.path.join(out, 'htd.f16'))
raw.astype('<f2').astype('<f4').tofile(os.path.join(out, 'htd.data'))   # what the phone will have
c16 = run_check(os.path.join(out, 'htd.onnx'), 'fp16 weights')
os.remove(os.path.join(out, 'htd.data'))
params = sum(p.numel() for p in m.parameters())
meta = dict(model='htdemucs', sources=m.sources, samplerate=m.samplerate, L=L, T=T, F=F, nfft=m.nfft, hop=m.hop_length,
            params_m=round(params / 1e6, 1), external_tensors=len(ext), data_bytes_f32=int(raw.nbytes),
            graph_bytes=os.path.getsize(os.path.join(out, 'htd.onnx')), f16_bytes=os.path.getsize(os.path.join(out, 'htd.f16')),
            pytorch_seconds=round(t_ref, 2), check_fp32=c32, check_fp16=c16)
json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1)
print(json.dumps(meta), flush=True)
