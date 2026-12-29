"""The weights of SCNet (drums only) for native/ios/StikkoNet: 16-bit floats, in the order in which stikko_net.c reads them.
usage: python3 scnet_pack.py CHECKPOINT OUT.bin      (needs torch; the checkpoint: see scnet_onnx.py)"""
import sys, torch, numpy as np
c = torch.load(sys.argv[1], map_location='cpu', weights_only=True); c = c.get('state_dict', c.get('best_state', c.get('state', c))); c = {k: v.float().numpy() for k, v in c.items()}
O = []; put = lambda a: O.append(np.ascontiguousarray(a, np.float32).ravel()); D = (3, 2, 1)
for e in range(3):
    p = f'encoder.{e}.'
    for b in range(3): put(c[p + f'SDlayer.convs.{b}.weight'][..., 0].transpose(0, 2, 1)); put(c[p + f'SDlayer.convs.{b}.bias'])          # [out][bin][in]
    for b in range(3):
        for k in range(D[b]):
            q = p + f'conv_modules.{b}.layers.{k}.'; g = lambda i, w: c[q + f'{i}.{w}']
            put(g(0, 'weight')); put(g(0, 'bias')); put(g(1, 'weight').transpose(2, 0, 1)); put(g(1, 'bias')); put(g(3, 'weight')[:, 0]); put(g(3, 'bias')); put(g(4, 'weight')); put(g(4, 'bias')); put(g(6, 'weight')[..., 0]); put(g(6, 'bias'))
    put(c[p + 'globalconv.weight'].transpose(3, 0, 2, 1)); put(c[p + 'globalconv.bias'])                                                # [time][out][bin][in]
for i in range(6):
    p = f'separation_net.dp_modules.{i}.'
    for q in range(2):
        put(c[p + f'norm_layers.{q}.weight']); put(c[p + f'norm_layers.{q}.bias'])
        for s in ('', '_reverse'):
            l = lambda n: c[p + f'lstm_layers.{q}.{n}_l0{s}']
            put(l('weight_ih')); put(l('weight_hh')); put(l('bias_ih') + l('bias_hh'))
        put(c[p + f'linear_layers.{q}.weight']); put(c[p + f'linear_layers.{q}.bias'])
for j in range(3):
    p = f'decoder.{j}.'; w = c[p + '0.conv.weight']; n = w.shape[1] // 2
    put((w[:, :n] + w[:, n:]).transpose(3, 0, 2, 1)); put(c[p + '0.conv.bias'])                                                       # the layer gets the same picture twice
    for b in range(3):
        w = c[p + f'1.convtrs.{b}.weight'][..., 0]; o = c[p + f'1.convtrs.{b}.bias']
        if j == 2: w = w[:, :4]; o = o[:4]                                                                                            # the drums: the first of the four sources
        put(w.transpose(1, 2, 0)[:, ::-1] if b == 0 else w.transpose(2, 1, 0)); put(o)
a = np.concatenate(O); h = a.astype('<f2'); assert np.isfinite(h).all(); h.tofile(sys.argv[2]); print(len(a), 'weights,', len(a) * 2 / 1e6, 'MB; biggest', abs(a).max(), 'error', abs(a - h).max())
