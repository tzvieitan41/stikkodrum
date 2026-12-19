"""HTDemucs (MIT, Meta) -> Core ML (mlprogram, 16-bit) for the iPhone app, the STFT outside the network as in
htd_onnx.py (same inputs mix (1,2,L) and mag (1,4,2048,T), outputs time and freq).
Usage: python htd_coreml.py OUT_DIR   -> OUT_DIR/htd.mlpackage and OUT_DIR/coreml-meta.json (shapes and reference
numbers for a made-up chunk the app makes itself, to check the phone's result).
"""
import json, os, sys, time
import numpy as np, torch
from demucs.pretrained import get_model
from demucs.htdemucs import HTDemucs

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
bag = get_model('htdemucs'); m = bag.models[0] if hasattr(bag, 'models') else bag
m.eval(); assert isinstance(m, HTDemucs), type(m)
L = int(m.segment * m.samplerate); T = -(-L // m.hop_length); F = m.nfft // 2
print('segment', float(m.segment), 'samples', L, 'frames', T, 'sources', m.sources, 'nfft', m.nfft, 'hop', m.hop_length, 'cac', m.cac, flush=True)
assert m.cac and m.audio_channels == 2

torch_std = torch.Tensor.std
def safe_std(self, dim=None, keepdim=False, unbiased=True, correction=None):
    # the same standard deviation, from means instead of a sum and a count: torch's own export divides a sum by the
    # number of values (2,752,512 for the spectrogram), which a 16-bit graph cannot hold (65504 at most)
    dims = tuple(range(self.dim())) if dim is None else tuple(dim) if isinstance(dim, (tuple, list)) else (dim,)
    n = 1
    for d in dims: n *= self.shape[d]
    c = (1 if unbiased else 0) if correction is None else correction
    m = self.mean(dim=dims, keepdim=True)
    return torch.sqrt(((self - m) * (self - m)).mean(dim=dims, keepdim=keepdim) * (n / max(n - c, 1)))

class Wrap(torch.nn.Module):
    """HTDemucs.forward with _spec/_magnitude fed from the input and _mask/_ispec returning the raw frequency branch."""
    def __init__(self, net): super().__init__(); self.net = net
    def forward(self, mix, mag):
        net, box = self.net, {}
        def ispec(z, length=None, scale=0):
            box['z'] = z
            return torch.zeros(z.shape[0], z.shape[1], mix.shape[1], length, dtype=mix.dtype)
        net._spec = lambda x: None; net._magnitude = lambda z: mag; net._mask = lambda z, x: x; net._ispec = ispec
        torch.Tensor.std = safe_std
        try:
            y = net(mix)
        finally:
            torch.Tensor.std = torch_std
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


import coremltools as ct
def page_inputs():   # the same numbers as lab/htd-speed.html (Math.imul LCG); the app makes them in Swift
    x = 12345; a = np.empty(2 * L + 4 * F * T, np.float64)
    for i in range(len(a)):
        x = (x * 1103515245 + 12345) & 0xFFFFFFFF; a[i] = x / 4294967296 - 0.5
    return (0.2 * a[:2 * L]).astype(np.float32).reshape(1, 2, L), a[2 * L:].astype(np.float32).reshape(1, 4, F, T)
pmix, pmag = page_inputs()
with torch.no_grad():
    pt, pf = [v.numpy() for v in w(torch.from_numpy(pmix), torch.from_numpy(pmag))]
    torch.Tensor.std = safe_std
    torch.backends.mha.set_fastpath_enabled(False)   # plain attention ops (Core ML has no _native_multi_head_attention)
    traced = torch.jit.trace(w, (mix, mag), check_trace=False)
    torch.Tensor.std = torch_std
if os.environ.get('BISECT'):   # on a Mac: which kind of op gives wrong numbers in 16 bits (prints, saves nothing)
    from collections import Counter
    args = dict(inputs=[ct.TensorType(name='mix', shape=(1, 2, L)), ct.TensorType(name='mag', shape=(1, 4, F, T))],
                outputs=[ct.TensorType(name='time'), ct.TensorType(name='freq')], convert_to='mlprogram',
                minimum_deployment_target=ct.target.iOS17, compute_units=ct.ComputeUnit.CPU_ONLY)
    def snr(a, b): return round(float(10 * np.log10((b.astype(np.float64) ** 2).sum() / (((a.astype(np.float64) - b) ** 2).sum() + 1e-20))), 1)
    def run(tag, sel):
        try:
            mm = ct.convert(traced, compute_precision=ct.transform.FP16ComputePrecision(op_selector=sel), **args)
            t0 = time.time(); o = mm.predict({'mix': pmix, 'mag': pmag}); dt = time.time() - t0
            print(f'BISECT {tag}: SNR time {snr(np.asarray(o["time"]).reshape(pt.shape), pt)} freq {snr(np.asarray(o["freq"]).reshape(pf.shape), pf)} dB, {dt:.2f} s', flush=True)
        except Exception as ex:
            print('BISECT', tag, 'failed:', str(ex)[:200], flush=True)
    m32 = ct.convert(traced, compute_precision=ct.precision.FLOAT32, **args)
    kinds = Counter()
    def walk(block):
        for op in block.operations:
            kinds[op.op_type] += 1
            for b in getattr(op, 'blocks', []): walk(b)
    walk(m32._mil_program.functions['main'])
    print('BISECT op kinds', dict(kinds.most_common()), flush=True)
    run('all16', lambda op: True)
    ELEM = {'mul', 'sub', 'add', 'square', 'pow', 'real_div'}
    def feeds_reduce(op, depth=2):
        for o in op.outputs:
            for c in o.child_ops:
                if c.op_type.startswith('reduce') or (depth > 1 and c.op_type in ELEM and feeds_reduce(c, depth - 1)): return True
        return False
    run('norms32', lambda op: not (op.op_type.startswith('reduce') or op.op_type in {'sqrt', 'rsqrt', 'real_div', 'inverse'}
                                   or (op.op_type in ELEM and feeds_reduce(op))))
    for k in kinds:
        if k not in ('const', 'conv', 'conv_transpose', 'linear', 'matmul'):
            run('all16_but_' + k, lambda op, k=k: op.op_type != k)
    sys.exit(0)
# all in 16 bits gives wrong numbers (checked on a Mac: the 32-bit model matches PyTorch, the 16-bit one does not);
# sums, means, norms and roots stay 32-bit, everything else 16-bit
KEEP32 = {'reduce_mean', 'reduce_sum', 'reduce_sum_square', 'reduce_l2_norm', 'sqrt', 'rsqrt', 'pow', 'real_div', 'inverse',
          'layer_norm', 'instance_norm', 'batch_norm', 'l2_norm', 'softmax'}
mlm = ct.convert(traced, inputs=[ct.TensorType(name='mix', shape=(1, 2, L)), ct.TensorType(name='mag', shape=(1, 4, F, T))],
                 outputs=[ct.TensorType(name='time'), ct.TensorType(name='freq')], convert_to='mlprogram',
                 compute_precision=ct.transform.FP16ComputePrecision(op_selector=lambda op: op.op_type not in KEEP32),
                 minimum_deployment_target=ct.target.iOS17)
mlm.short_description = 'HTDemucs (Meta, MIT), STFT outside; for StikkoDrum'
mlm.save(os.path.join(out, 'htd.mlpackage'))
if os.environ.get('VARIANTS'):   # for finding which kind of op breaks in 16 bits (Mac check only)
    CONV = {'conv', 'conv_transpose'}; LIN = {'linear', 'matmul'}
    for tag, sel in (('A_only_conv16', lambda op: op.op_type in CONV), ('B_only_lin16', lambda op: op.op_type in LIN),
                     ('C_conv32', lambda op: op.op_type not in CONV), ('D_lin32', lambda op: op.op_type not in LIN)):
        ct.convert(traced, inputs=[ct.TensorType(name='mix', shape=(1, 2, L)), ct.TensorType(name='mag', shape=(1, 4, F, T))],
                   outputs=[ct.TensorType(name='time'), ct.TensorType(name='freq')], convert_to='mlprogram',
                   compute_precision=ct.transform.FP16ComputePrecision(op_selector=sel),
                   minimum_deployment_target=ct.target.iOS17).save(os.path.join(out, f'htd{tag}.mlpackage'))
        print('variant', tag, flush=True)
if os.environ.get('FP32'):   # for checking on a Mac only: the same network in 32-bit numbers
    ct.convert(traced, inputs=[ct.TensorType(name='mix', shape=(1, 2, L)), ct.TensorType(name='mag', shape=(1, 4, F, T))],
               outputs=[ct.TensorType(name='time'), ct.TensorType(name='freq')], convert_to='mlprogram',
               compute_precision=ct.precision.FLOAT32, minimum_deployment_target=ct.target.iOS17).save(os.path.join(out, 'htd32.mlpackage'))
NS = 4000
meta = dict(model='htdemucs', L=L, T=T, F=F, sources=m.sources, time_stride=pt.size // NS, freq_stride=pf.size // NS,
            ref_time=[float('%.6g' % v) for v in pt.reshape(-1)[::pt.size // NS][:NS]],
            ref_freq=[float('%.6g' % v) for v in pf.reshape(-1)[::pf.size // NS][:NS]])
np.save(os.path.join(out, 'page_time.npy'), pt); np.save(os.path.join(out, 'page_freq.npy'), pf)
json.dump(meta, open(os.path.join(out, 'coreml-meta.json'), 'w'))
print('saved', sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(os.path.join(out, 'htd.mlpackage')) for f in fs), 'bytes', flush=True)
