"""SCNet (drums only, without its STFT) as Core ML for the iPhone app: the same network as scnet_onnx.py makes for Android.

Input x: the spectrum of both channels (left re, left im, right re, right im; 4096/1024, no window, divided by 64),
[1, 4, 2049, 240]; output y: the drums' spectrum in the same form. The FFTs inside the network become matrix products.
Weights and most of the sums in 16 bits (the LSTMs too, from iOS 17 on); what goes into means, roots and divisions stays in 32
(as htd_coreml.py found).
Needs torch, coremltools, a clone of github.com/starrytong/SCNet (MIT) and its checkpoint
(github.com/ZFTurbo/Music-Source-Separation-Training, release v.1.0.6, scnet_checkpoint_musdb18.ckpt).
usage: python3 tools/sep/scnet_coreml.py SCNET_CLONE CHECKPOINT OUT_DIR     -> OUT_DIR/scnet.mlpackage, and scnet.pt: the
       same network for torch, in 32 bits (what scnet_ref.py compares the Mac's answer with, .github/workflows/scnet-swift.yml)
"""
import math, os, sys
import numpy as np, torch, torch.nn as nn
SRC, CK, OUT, T = sys.argv[1], sys.argv[2], sys.argv[3], 240
sys.path.insert(0, SRC); os.makedirs(OUT, exist_ok=True)
from scnet.SCNet import SCNet
c = torch.load(CK, map_location='cpu', weights_only=True); c = c.get('state_dict', c.get('best_state', c.get('state', c)))
m = SCNet(); m.load_state_dict(c); m.eval()
class RF(nn.Module):
    def __init__(s, T):
        super().__init__(); k = torch.arange(T//2+1).double()[:, None]; n = torch.arange(T).double()[None]; a = 2*math.pi*k*n/T
        s.register_buffer('c', (torch.cos(a)/math.sqrt(T)).float().T.contiguous()); s.register_buffer('s', (-torch.sin(a)/math.sqrt(T)).float().T.contiguous())
    def forward(s, x): return torch.cat([x@s.c, x@s.s], 1)
class IRF(nn.Module):
    def __init__(s, T, ch):
        super().__init__(); s.ch = ch; k = torch.arange(T//2+1).double()[:, None]; n = torch.arange(T).double()[None]; a = 2*math.pi*k*n/T
        g = torch.full((T//2+1, 1), 2.).double(); g[0] = 1; g[-1] = 1
        s.register_buffer('c', (g*torch.cos(a)/math.sqrt(T)).float()); s.register_buffer('s', (-g*torch.sin(a)/math.sqrt(T)).float())
    def forward(s, x): return x[:, :s.ch//2]@s.c + x[:, s.ch//2:]@s.s
fc = m.separation_net.feature_conversion
for i in range(len(fc)): fc[i] = RF(T) if i % 2 == 0 else IRF(T, fc[i].channels)
last = m.decoder[-1][1]          # only the drums: the last layer's first 4 of 16 output channels
for j, ctr in enumerate(last.convtrs):
    n = nn.ConvTranspose2d(ctr.in_channels, 4, ctr.kernel_size, ctr.stride); n.weight.data = ctr.weight.data[:, :4].clone(); n.bias.data = ctr.bias.data[:4].clone(); last.convtrs[j] = n
class Net(nn.Module):
    def __init__(s, m): super().__init__(); s.m = m
    def forward(s, x):
        m = s.m; mean = x.mean(dim=(1, 2, 3), keepdim=True); std = ((x-mean)**2).mean(dim=(1, 2, 3), keepdim=True).sqrt(); x = (x-mean)/(1e-5+std); sk = []
        for e in m.encoder: x, k, l, o = e(x); sk.append((k, l, o))
        x = m.separation_net(x)
        for fu, su in m.decoder: k, l, o = sk.pop(); x = su(fu(x, k), l, o)
        return x*std+mean
net = Net(m).eval()
# a made-up piece like music: falling with frequency, with bursts
g = torch.Generator().manual_seed(3); f = torch.arange(2049).float()
x = torch.randn(1, 4, 2049, T, generator=g) * (3.0 / (1 + f / 40))[None, None, :, None] * (0.2 + (torch.arange(T) % 21 < 3).float())[None, None, None]
with torch.no_grad():
    y = net(x); tr = torch.jit.trace(net, (x,), check_trace=False); tr.save(os.path.join(OUT, 'scnet.pt')); print('traced, max diff', float((tr(x) - y).abs().max()), 'y rms', float(y.pow(2).mean().sqrt()), flush=True)
import coremltools as ct
ELEM = {'mul', 'sub', 'add', 'square', 'pow', 'real_div'}
def feeds_reduce(op, depth=2):
    for o in op.outputs:
        for ch in o.child_ops:
            if ch.op_type.startswith('reduce') or (depth > 1 and ch.op_type in ELEM and feeds_reduce(ch, depth - 1)): return True
    return False
def fp16_ok(op):
    return not (op.op_type.startswith('reduce') or op.op_type in {'sqrt', 'rsqrt', 'real_div', 'inverse'} or (op.op_type in ELEM and feeds_reduce(op)))
mlm = ct.convert(tr, inputs=[ct.TensorType(name='x', shape=(1, 4, 2049, T), dtype=np.float32)], outputs=[ct.TensorType(name='y', dtype=np.float32)],
                 convert_to='mlprogram', compute_precision=ct.transform.FP16ComputePrecision(op_selector=fp16_ok), minimum_deployment_target=getattr(ct.target, os.environ.get('TARGET', 'iOS17')))
from collections import Counter
kinds = Counter()
def walk(b):
    for op in b.operations:
        kinds[op.op_type] += 1
        for q in getattr(op, 'blocks', []): walk(q)
walk(mlm._mil_program.functions['main']); print(dict(kinds.most_common()))
mlm.short_description = 'SCNet (starrytong, MIT), drums only, STFT outside; for StikkoDrum'
mlm.author = 'starrytong'; mlm.license = 'MIT, Copyright (c) 2024 starrytong'
P = os.path.join(OUT, 'scnet.mlpackage'); mlm.save(P)
print('saved', sum(os.path.getsize(os.path.join(d, q)) for d, _, fs in os.walk(P) for q in fs) / 1e6, 'MB')
