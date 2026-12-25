"""SCNet (drums only, without its STFT) as ONNX with 8-bit LSTM and matrix weights, for the browser.

Input: the spectrum of both channels (left re, left im, right re, right im; 4096/1024, no window, divided by 64),
[1, 4, 2049, T]; output: the drums' spectrum in the same form. The FFTs inside the network become matrix products.
Needs torch, onnx, onnxruntime, a clone of github.com/starrytong/SCNet (MIT) and its checkpoint
(github.com/ZFTurbo/Music-Source-Separation-Training, release v.1.0.6, scnet_checkpoint_musdb18.ckpt).
usage: python3 tools/sep/scnet_onnx.py SCNET_CLONE CHECKPOINT T OUT.onnx      (the lab uses T = 240)

Measured on 20 s mixes with known drums (GarageBand drums over a real song's band and voice), against Open-Unmix:
SDR 8.2 -> 15.1 and 5.9 -> 13.3 dB. In a browser on a 2-core cloud machine: 6-8 s for a 5.55 s piece in one worker.
"""
import math, os, sys
import torch, torch.nn as nn
SRC, CK, T, OUT = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]; sys.path.insert(0, SRC)
from scnet.SCNet import SCNet
def load():
    c = torch.load(CK, map_location='cpu', weights_only=True); c = c.get('state_dict', c.get('best_state', c.get('state', c)))
    m = SCNet(); m.load_state_dict(c); return m.eval()
class RF(nn.Module):
    def __init__(s,T):
        super().__init__(); k=torch.arange(T//2+1).double()[:,None]; n=torch.arange(T).double()[None]; a=2*math.pi*k*n/T
        s.register_buffer('c',(torch.cos(a)/math.sqrt(T)).float().T.contiguous()); s.register_buffer('s',(-torch.sin(a)/math.sqrt(T)).float().T.contiguous())
    def forward(s,x): return torch.cat([x@s.c, x@s.s],1)
class IRF(nn.Module):
    def __init__(s,T,ch):
        super().__init__(); s.ch=ch; k=torch.arange(T//2+1).double()[:,None]; n=torch.arange(T).double()[None]; a=2*math.pi*k*n/T; g=torch.full((T//2+1,1),2.).double(); g[0]=1; g[-1]=1
        s.register_buffer('c',(g*torch.cos(a)/math.sqrt(T)).float()); s.register_buffer('s',(-g*torch.sin(a)/math.sqrt(T)).float())
    def forward(s,x): return x[:,:s.ch//2]@s.c + x[:,s.ch//2:]@s.s
m=load(); assert T%2==0
fc=m.separation_net.feature_conversion
for i in range(len(fc)): fc[i]=RF(T) if i%2==0 else IRF(T,fc[i].channels)
# only the drums: the last layer's first 4 of 16 output channels
last=m.decoder[-1][1]
for j,ct in enumerate(last.convtrs):
    n=nn.ConvTranspose2d(ct.in_channels,4,ct.kernel_size,ct.stride); n.weight.data=ct.weight.data[:,:4].clone(); n.bias.data=ct.bias.data[:4].clone(); last.convtrs[j]=n
class Net(nn.Module):
    def __init__(s,m): super().__init__(); s.m=m
    def forward(s,x):                                   # x: 1,4,2049,T (left re, left im, right re, right im)
        m=s.m; mean=x.mean(dim=(1,2,3),keepdim=True); std=((x-mean)**2).mean(dim=(1,2,3),keepdim=True).sqrt(); x=(x-mean)/(1e-5+std); sk=[]
        for e in m.encoder: x,k,l,o=e(x); sk.append((k,l,o))
        x=m.separation_net(x)
        for fu,su in m.decoder: k,l,o=sk.pop(); x=su(fu(x,k),l,o)
        return x*std+mean
net=Net(m).eval(); x=torch.randn(1,4,2049,T)
with torch.no_grad(): y=net(x)
torch.onnx.export(net,(x,),OUT + '.fp32',input_names=['x'],output_names=['y'],opset_version=17,dynamo=False,do_constant_folding=True)
import onnxruntime as ort; s=ort.InferenceSession(OUT + '.fp32',providers=['CPUExecutionProvider']); z=s.run(None,{'x':x.numpy()})[0]; print('T',T,'max diff',abs(z-y.numpy()).max(),'size MB',os.path.getsize(OUT + '.fp32')/1e6)
import onnx; from onnxruntime.quantization import quantize_dynamic, QuantType
g=onnx.load(OUT + '.fp32').graph; init={i.name:tuple(i.dims) for i in g.initializer}; K=T//2+1
dft=[n.name for n in g.node if n.op_type=='MatMul' and any(init.get(i) in ((T,K),(K,T)) for i in n.input)]      # the FFT matrices stay in full
quantize_dynamic(OUT + '.fp32',OUT,weight_type=QuantType.QInt8,per_channel=True,op_types_to_quantize=['MatMul','LSTM'],nodes_to_exclude=dft); os.remove(OUT + '.fp32'); print(OUT,os.path.getsize(OUT)/1e6,'MB')
