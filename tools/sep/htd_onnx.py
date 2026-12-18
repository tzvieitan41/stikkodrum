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

def page_inputs():   # the same numbers lab/htd-speed.html makes (Math.imul LCG)
    x = 12345; a = np.empty(2 * L + 4 * F * T, np.float64)
    for i in range(len(a)):
        x = (x * 1103515245 + 12345) & 0xFFFFFFFF; a[i] = x / 4294967296 - 0.5
    return (0.2 * a[:2 * L]).astype(np.float32).reshape(1, 2, L), a[2 * L:].astype(np.float32).reshape(1, 4, F, T)
pmix, pmag = page_inputs()
pt, pf = ort.InferenceSession(full, providers=['CPUExecutionProvider']).run(None, {'mix': pmix, 'mag': pmag})
NS = 4000
ref_idx = dict(time_stride=pt.size // NS, freq_stride=pf.size // NS)
ref_val = dict(time=[float('%.6g' % v) for v in pt.reshape(-1)[::ref_idx['time_stride']][:NS]],
               freq=[float('%.6g' % v) for v in pf.reshape(-1)[::ref_idx['freq_stride']][:NS]])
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

from onnxruntime.transformers import float16   # onnxruntime's converter: puts the casts around the 32-bit nodes
from onnx.external_data_helper import set_external_data
where = {}
for t in graph.graph.initializer:
    if t.data_location == onnx.TensorProto.EXTERNAL:
        kv = {e.key: e.value for e in t.external_data}; where[t.name] = (int(kv.get('offset', 0)), int(kv['length']))
# 16 bits hold numbers up to 65504 only. Find the nodes whose output or input passes 10000 on song-like input (in 32 bits,
# all node outputs exposed, a few hundred at a time) and keep those 32-bit, with the sums and group norms.
def node_peaks(model, feeds):
    inf = onnx.shape_inference.infer_shapes(model)
    types = {v.name: v.type.tensor_type.elem_type for v in list(inf.graph.value_info) + list(inf.graph.output)}
    outs = [o for n in model.graph.node for o in n.output if o and types.get(o) == onnx.TensorProto.FLOAT]
    peak = {}
    for i in range(0, len(outs), 150):
        mm = onnx.ModelProto(); mm.CopyFrom(model); del mm.graph.output[:]
        mm.graph.output.extend([onnx.helper.make_tensor_value_info(o, onnx.TensorProto.FLOAT, None) for o in outs[i:i + 150]])
        r = ort.InferenceSession(mm.SerializeToString(), providers=['CPUExecutionProvider']).run(None, feeds)
        for o, v in zip(outs[i:i + 150], r): peak[o] = float(np.abs(v).max()) if v.size else 0.0
    return peak
m32 = onnx.load(os.path.join(out, 'htd.onnx'))
peaks = {}
for fd in ({'mix': mix.numpy(), 'mag': mag.numpy()}, {'mix': pmix, 'mag': pmag}):
    for k, v in node_peaks(m32, fd).items(): peaks[k] = max(v, peaks.get(k, 0.0))
KEEP32 = ['ReduceSum', 'ReduceMean', 'Pow', 'Sqrt', 'InstanceNormalization']
hot = [n.name for n in m32.graph.node if any(peaks.get(o, 0) > 1e4 for o in list(n.output) + list(n.input))]   # making or using such a number
print('nodes passing 10000:', len(hot), sorted({n.op_type for n in m32.graph.node if n.name in hot}), 'largest', max(peaks.values()), flush=True)
def convert(block):
    return float16.convert_float_to_float16(m32, min_positive_val=5.96e-08, max_finite_val=65504.0, keep_io_types=True,
                                            op_block_list=float16.DEFAULT_OP_BLOCK_LIST + KEEP32, node_block_list=block)
def sources(model, feeds):   # nodes whose output is not finite while all their inputs are (where it starts)
    inf = onnx.shape_inference.infer_shapes(model)
    types = {v.name: v.type.tensor_type.elem_type for v in list(inf.graph.value_info) + list(inf.graph.output)}
    FL = (onnx.TensorProto.FLOAT, onnx.TensorProto.FLOAT16)
    outs = [o for n in model.graph.node for o in n.output if o and types.get(o) in FL]
    bad = {t.name for t in model.graph.initializer
           if t.data_type in FL and not np.isfinite(onnx.numpy_helper.to_array(t).astype(np.float32)).all()}
    for i in range(0, len(outs), 250):
        mm = onnx.ModelProto(); mm.CopyFrom(model); del mm.graph.output[:]
        mm.graph.output.extend([onnx.helper.make_tensor_value_info(o, types[o], None) for o in outs[i:i + 250]])
        r = ort.InferenceSession(mm.SerializeToString(), providers=['CPUExecutionProvider']).run(None, feeds)
        bad |= {o for o, v in zip(outs[i:i + 250], r) if not np.isfinite(v.astype(np.float32)).all()}
    if bad & {t.name for t in model.graph.initializer}: print('non-finite weights:', sorted(bad & {t.name for t in model.graph.initializer})[:5], flush=True)
    return [n for n in model.graph.node if any(o in bad for o in n.output) and not any(x in bad for x in n.input)]
orig = {n.name: n for n in m32.graph.node}
block = list(hot)
for it in range(25):
    m16 = convert(block); src = []
    for fd in ({'mix': mix.numpy(), 'mag': mag.numpy()}, {'mix': pmix, 'mag': pmag}):
        src = sources(m16, fd)
        if src: break
    if not src: break
    prod16 = {o: n for n in m16.graph.node for o in n.output}; cons16 = {}
    for n in m16.graph.node:
        for x in n.input: cons16.setdefault(x, []).append(n)
    add = []
    for n in src:
        if n.name in orig: add.append(n.name)
        add += [prod16[x].name for x in n.input if x in prod16]          # the original node that made the big number
        add += [c.name for o in n.output for c in cons16.get(o, [])]      # and the ones that use it
    add = sorted({a for a in add if a in orig and a not in block})
    print('round', it, 'starts at', [(n.name, n.op_type) for n in src][:6], '-> 32-bit:', add, flush=True)
    if not add: break
    block += add
print('32-bit nodes:', len(block), flush=True)
hot = block
f16 = np.fromfile(os.path.join(out, 'htd.f16'), '<u2'); big = 0; x32 = open(os.path.join(out, 'htd16x.data'), 'wb'); n32 = 0
for t in m16.graph.initializer:
    if t.data_type == onnx.TensorProto.FLOAT and len(t.raw_data) >= 1 << 16:   # a large weight of a 32-bit node
        off = x32.tell(); x32.write(t.raw_data); set_external_data(t, location='htd16x.data', offset=off, length=len(t.raw_data))
        t.ClearField('raw_data'); t.data_location = onnx.TensorProto.EXTERNAL; n32 += 1; continue
    if t.name in where and t.data_type == onnx.TensorProto.FLOAT:
        continue   # a small weight of a 32-bit node: stays in the graph
    if t.name in where:
        assert t.data_type == onnx.TensorProto.FLOAT16, ('stayed 32-bit', t.name)
        off, ln = where[t.name]; mine = np.frombuffer(t.raw_data, '<f2').astype(np.float32)
        theirs = f16[off // 4: off // 4 + ln // 4].view('<f2').astype(np.float32)   # numpy's rounding; tiny values may differ by 1e-7
        assert len(mine) == ln // 4 and np.abs(mine - theirs).max() <= 2e-7, ('differs from htd.f16', t.name, float(np.abs(mine - theirs).max()))
        set_external_data(t, location='htd.f16', offset=off // 2, length=ln // 2); t.ClearField('raw_data')
        t.data_location = onnx.TensorProto.EXTERNAL; big += 1
    else:
        assert len(t.raw_data) < 1 << 20, ('large tensor not in htd.f16', t.name, len(t.raw_data))
x32.close()
if not n32: os.remove(os.path.join(out, 'htd16x.data'))
onnx.save_model(m16, os.path.join(out, 'htd16.onnx'))
print('16-bit graph:', big, 'weights read from htd.f16,', n32, 'stay 32-bit,', os.path.getsize(os.path.join(out, 'htd16.onnx')), 'bytes', flush=True)
try:   # onnxruntime on this CPU may lack 16-bit kernels; the phone page checks the numbers itself
    s16 = ort.InferenceSession(os.path.join(out, 'htd16.onnx'), providers=['CPUExecutionProvider'])
    def snr(a, b, ra, rb):
        e = np.concatenate([(a - ra).ravel(), (b - rb).ravel()]); r = np.concatenate([ra.ravel(), rb.ravel()])
        v = 10 * np.log10((r ** 2).sum() / ((e ** 2).sum() + 1e-12)); return round(float(v), 1) if np.isfinite(v) else None
    a, b = s16.run(None, {'mix': pmix, 'mag': pmag})
    a2, b2 = s16.run(None, {'mix': mix.numpy(), 'mag': mag.numpy()})
    y = finish(m, mix, z, torch.from_numpy(a2), torch.from_numpy(b2)); di = m.sources.index('drums'); r_ = ref[0, di]; e_ = y[0, di] - r_
    c16b = dict(page_chunk_snr_db=snr(a, b, pt, pf), nonfinite=int((~np.isfinite(a)).sum() + (~np.isfinite(b)).sum()),
                song_like_drums_snr_db=round(float(10 * torch.log10((r_ ** 2).sum() / ((e_ ** 2).sum() + 1e-12))), 1))
except Exception as ex:
    c16b = dict(error=str(ex)[:300])
print('16-bit graph on this CPU:', c16b, flush=True)
assert 'error' not in c16b and c16b['nonfinite'] == 0 and c16b['song_like_drums_snr_db'] > 30, ('16-bit graph not usable', c16b)
os.remove(os.path.join(out, 'htd.data'))
params = sum(p.numel() for p in m.parameters())
meta = dict(model='htdemucs', sources=m.sources, samplerate=m.samplerate, L=L, T=T, F=F, nfft=m.nfft, hop=m.hop_length,
            params_m=round(params / 1e6, 1), external_tensors=len(ext), data_bytes_f32=int(raw.nbytes),
            graph_bytes=os.path.getsize(os.path.join(out, 'htd.onnx')), f16_bytes=os.path.getsize(os.path.join(out, 'htd.f16')),
            pytorch_seconds=round(t_ref, 2), check_fp32=c32, check_fp16=c16, check_graph16_cpu=c16b,
            graph16_bytes=os.path.getsize(os.path.join(out, 'htd16.onnx')), graph16_files=['htd.f16'] + (['htd16x.data'] if n32 else []),
            graph16_kept32_nodes=len(hot), ref_idx=ref_idx, ref=ref_val)
json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1)
print(json.dumps({k: v for k, v in meta.items() if k != 'ref'}), flush=True)
