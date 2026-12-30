"""The ear and the whole song, learned together. The ear (ear.py) looks at one attack; a small transformer then lets every attack hear all
the others around it: how they sounded, and how far away they are in beats. One loss for both, so the ear learns to describe a sound
in a way that makes the same drum in the same song easy to recognize.

  python seq.py bars EAR.json GLOB OUT.json              beats and bars of every song, from the present ear's hits (song_bars.js)
  python seq.py train OUT_DIR DATA_DIR BARS_DIR k=v ...  DATA_DIR: the npz files of the "Ear data" runs
The training runs on GitHub: branch sep-scnet, seq-prep.yml and seq-train.yml.
"""
import sys, os, glob, json, math, time, subprocess, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ear
from ear import FB, FT, NLOW, NAMES
TH0 = np.array([.5, .5, .45, .5, .5, .5, .5, .45, .5]); K = 95 / 255; WIN = 80; DT = [-40, -25, -15, -7, 0, 7, 14, 21, 30, 40, 55, 75, 100, 130, 170, 220]


def bars(model, files, out):
    import torch
    W = json.load(open(model)); m = ear.make_net((len(W['c1.bias']), len(W['c2.bias']), len(W['c3.bias']), len(W['f.bias']))); m.load_state_dict({k: torch.tensor(v) for k, v in W.items()}); H, N = [], []
    for f in sorted(glob.glob(files)):
        D = ear.load([f]); P = np.round(ear.predict(m, D), 2); G = P > TH0
        for a, b in ((2, 3), (7, 8)): both = G[:, a] & G[:, b]; G[both & (P[:, a] >= P[:, b]), b] = False; G[both & (P[:, a] < P[:, b]), a] = False
        t = P[:, 4:7]; G[:, 4:7] &= (t == t.max(1, keepdims=True)); h = [[] for _ in D['names']]
        for i, d in zip(*np.nonzero(G)): h[D['sid'][i]].append([round(float(D['T'][i]), 3), int(d)])
        H += h; N += D['names']; print(f, len(h), flush=True)
    json.dump(H, open('hits.tmp.json', 'w')); n = os.cpu_count(); p = [subprocess.Popen(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'song_bars.js'), 'hits.tmp.json', 'bars.tmp', str(k), str(n)]) for k in range(n)]
    assert not any(x.wait() for x in p); B = {}
    for k in range(n): B.update(json.load(open('bars.tmp-%d.json' % k)))
    json.dump({N[int(k)]: v for k, v in B.items() if v}, open(out, 'w'), separators=(',', ':')); print(len(B), 'songs')


def place(T, bar):
    """where in the song every attack is, in beats (u), and 24 numbers about it"""
    T = T.astype(float); n = len(T); ok = 0.
    if bar and len(bar[0]) >= 4: b = np.array(bar[0], float); i = np.clip(np.searchsorted(b, T, side='right') - 1, 0, len(b) - 2); u = i + (T - b[i]) / (b[i + 1] - b[i]); ok = 1.; down = bar[1] or 0
    else: u = (T - T[0]) * 2; down = 0
    q = (u - down) % 4; s = np.round(q * 4).astype(int) % 16; one = np.zeros((n, 16), np.float32); one[np.arange(n), s] = ok
    d = np.diff(T, prepend=T[0] - 1); d2 = np.append(d[1:], 1); e = np.diff(u, prepend=u[0] - 1); e2 = np.append(e[1:], 1)
    return u, np.concatenate([one, np.stack([np.abs(q * 4 - np.round(q * 4)) * 2 * ok, np.full(n, ok), np.minimum(d, 1), np.minimum(d2, 1), np.minimum(e, 1) * ok, np.minimum(e2, 1) * ok, np.exp(-d / .08), np.exp(-d2 / .08)], 1).astype(np.float32)], 1)


def buckets(u):
    d = np.round((u[None, :] - u[:, None]) * 4).astype(int); return np.where(np.abs(d) <= 64, d + 64, 129 + (d % 16)).astype(np.uint8)


def nets(size, d, L, h, ff, dp):
    import torch, torch.nn as nn
    class Block(nn.Module):
        def __init__(s):
            super().__init__(); s.n1 = nn.LayerNorm(d); s.n2 = nn.LayerNorm(d); s.q = nn.Linear(d, 3 * d); s.o = nn.Linear(d, d); s.f1 = nn.Linear(d, ff); s.f2 = nn.Linear(ff, d); s.b = nn.Embedding(145, h); nn.init.zeros_(s.b.weight); s.dp = nn.Dropout(dp)
        def forward(s, x, B, M):
            n, t, _ = x.shape; q, k, v = s.q(s.n1(x)).view(n, t, 3, h, d // h).permute(2, 0, 3, 1, 4); a = (q @ k.transpose(-1, -2)) / math.sqrt(d // h) + s.b(B).permute(0, 3, 1, 2); a = a.masked_fill(M[:, None], -1e4).softmax(-1)
            x = x + s.dp(s.o((s.dp(a) @ v).transpose(1, 2).reshape(n, t, d))); return x + s.dp(s.f2(torch.relu(s.f1(s.n2(x)))))
    class Song(nn.Module):
        def __init__(s):
            super().__init__(); s.ear = ear.make_net(size); ne = size[3] + 32; s.i = nn.Linear(ne + 9 + 24, d); s.bl = nn.ModuleList([Block() for _ in range(L)]); s.n = nn.LayerNorm(d); s.o = nn.Linear(d, 9); s.k = nn.Parameter(torch.ones(9) * .6); s.dp = nn.Dropout(dp); nn.init.zeros_(s.o.weight); nn.init.zeros_(s.o.bias)
        def hear(s, x, l):
            m = s.ear; r = torch.relu; x = m.p1(r(m.c1(x))); x = m.p2(r(m.c2(x))); x = r(m.c3(x)); e = torch.cat([r(m.f(m.d(x.flatten(1)))), r(m.l(l))], 1); return e, m.o(m.d(e))
        def forward(s, x, l, F, at, B, M):            # x, l: the pictures of all attacks of the batch in a row; at: where each goes (song, place)
            e, p = s.hear(x, l); n, t = M.shape[:2]; X = torch.zeros(n, t, e.shape[1] + 33); own = torch.zeros(n, t, 9); own = own.index_put((at[0], at[1]), p); X = X.index_put((at[0], at[1]), torch.cat([e / 4, p.detach() / 3, F], 1)); x = s.dp(s.i(X))
            for b in s.bl: x = b(x, B, M)
            return own * s.k + s.o(s.n(x)), p
    return Song()


class Songs:
    def __init__(s, files, B):
        s.S = []
        for f in files:
            z = np.load(f); n = len(z['names']); st = np.searchsorted(z['sid'], np.arange(n + 1)); L = json.loads(str(z['labels'])); A = {k: z[k] for k in ('pic', 'low', 'ref', 'lref', 'Y', 'T')}; t = os.path.basename(f)[:-4]
            for k in range(n):
                a, e = st[k], st[k + 1]
                if e - a < 12: continue
                q = t + '/' + str(z['names'][k]); u, F = place(A['T'][a:e], B.get(q)); s.S.append(dict(name=q, pic=A['pic'][a:e], low=A['low'][a:e], ref=A['ref'][k], lref=A['lref'][k], Y=A['Y'][a:e] > 0, T=A['T'][a:e], L=[(x[0], x[1], x[2] if len(x) > 2 else 1) for x in L[k]], u=u, F=F))
    def batch(s, ix, rg=None, c={}):
        import torch
        n = len(ix); t = max(len(s.S[i]['T']) for i in ix); X, L, F, Y, a0, a1 = [], [], [], [], [], []; B = np.zeros((n, t, t), np.int64); M = np.ones((n, t, t), bool)
        for a, i in enumerate(ix):
            o = s.S[i]; k = len(o['T']); x, l = pictures(o, rg, c); f = o['F']
            if rg is not None and rg.random() < .1: f = f.copy(); f[:, :18] = 0; f[:, 20:22] = 0           # no beats found
            X.append(x); L.append(l); F.append(f); Y.append(o['Y']); a0.append(np.full(k, a)); a1.append(np.arange(k)); B[a, :k, :k] = buckets(o['u']); j = np.arange(k); M[a, :k, :k] = np.abs(j[:, None] - j[None]) > WIN; M[a, np.arange(k, t), np.arange(k, t)] = False
        T = torch.from_numpy; return T(np.concatenate(X)), T(np.concatenate(L)), T(np.concatenate(F)), (T(np.concatenate(a0)), T(np.concatenate(a1))), T(B), T(M), T(np.concatenate(Y).astype(np.float32))


def pictures(o, rg=None, c={}):
    """ear.inputs, for one song: another phone, another hall, another drum kit colour, the same for all of its attacks"""
    x = o['pic'].astype(np.float32) * K; r = o['ref'].astype(np.float32) * K; low = o['low'].astype(np.float32) * K; lr = o['lref'].astype(np.float32) * K; n = len(x); x0 = x[:, 0]
    if rg is not None:
        g = np.linspace(0, 1, FB) * 4; i = np.minimum(g.astype(int), 3); w = (g - i).astype(np.float32); s = float(c.get('aug', 1))
        curve = lambda lo, hi: (lambda p: p[i] * (1 - w) + p[i + 1] * w)(rg.uniform(lo, hi, 5).astype(np.float32)); x = x.copy()
        if rg.random() < .3 * s:                               # a hall: what sounded at the attack stays longer
            q = rg.uniform(.02, .12) * (np.array(DT, np.float32) - DT[4])                                 # dB lost after so many ms
            for ch in (0, 1): top = x[:, ch, :, 4:7].max(2, keepdims=True); x[:, ch, :, 5:] = np.maximum(x[:, ch, :, 5:], top - 6 - q[None, None, 5:])
        if rg.random() < .35 * s: z = rg.uniform(.55, 1); x = r[None, :, :, None] + (x - r[None, :, :, None]) * z; low = low * 1.          # a phone that evens out the loudness
        for ch in (0, 1):
            if rg.random() < .6 * s: x[:, ch] = 10 * np.log10(10 ** (x[:, ch] / 10) + 10 ** ((r[ch] + curve(-50, -8))[None, :, None] / 10))   # noise
        x += rg.normal(0, rg.uniform(0, 3), (n, 1, 1, 1)).astype(np.float32) + rg.normal(0, .8, x.shape).astype(np.float32); x0 = x[:, 0]
        if rg.random() < .7: x0 = x0 + curve(-16, 16)[None, :, None]
        low = low + rg.normal(0, 1, low.shape).astype(np.float32)
    X = np.stack([(x0 - 60) / 25, (x[:, 0] - r[0][None, :, None]) / 20 + 1, (x[:, 1] - r[1][None, :, None]) / 20 + 1], 1); a, b = low[:, :NLOW], low[:, NLOW:]
    return np.maximum(X, -3.5).astype(np.float32), np.maximum(np.concatenate([(a - 60) / 25, (a - b) / 20, (a - lr) / 20 + 1], 1), -3.5).astype(np.float32)


def predict(m, D):
    import torch
    m.eval(); ix = np.argsort([len(o['T']) for o in D.S]); R = [None] * len(ix)
    with torch.no_grad():
        for i in range(0, len(ix), 16):
            j = ix[i:i + 16]; X, L, F, at, B, M, Y = D.batch(j); z, p = m(X, L, F, at, B, M); z = torch.sigmoid(z).numpy(); p = torch.sigmoid(p).numpy(); q = 0
            for a, k in enumerate(j): t = len(D.S[k]['T']); R[k] = (z[a, :t], p[q:q + t]); q += t
    return R


def match(a, b, w=.03):
    i = j = n = 0
    while i < len(a) and j < len(b):
        if abs(a[i] - b[j]) <= w: n += 1; i += 1; j += 1
        elif a[i] < b[j]: i += 1
        else: j += 1
    return n


def decode(p, th):
    H = p > th; q = p / th
    for a, b in ((2, 3), (7, 8)): both = H[:, a] & H[:, b]; H[both & (q[:, a] >= q[:, b]), b] = False; H[both & (q[:, a] < q[:, b]), a] = False
    t = q[:, 4:7]; H[:, 4:7] &= (t == t.max(1, keepdims=True)); return H


def tune(S, P):
    p = np.concatenate(P); y = np.concatenate([o['Y'] for o in S]); th = []
    for d in range(9): n = sum(1 for o in S for l in o['L'] if l[1] == d); i = np.argsort(-p[:, d]); c = np.cumsum(y[i, d]); f = 2 * c / (np.arange(1, len(c) + 1) + n); th.append(float(np.clip(p[i[int(f.argmax())], d], .2, .8)))
    return np.array(th)


def score(S, P, th):
    R = np.zeros((9, 3))
    for o, p in zip(S, P):
        H = decode(p, th)
        for d in range(9): l = sorted(x[0] for x in o['L'] if x[1] == d); R[d] += (match(o['T'][H[:, d]], l), H[:, d].sum(), len(l))
    f = lambda s: 200 * s[0] / max(1, s[1] + s[2]); a = R.sum(0); return 'all F%.2f (%.1f/%.1f) | ' % (f(a), 100 * a[0] / max(1, a[1]), 100 * a[0] / max(1, a[2])) + ' '.join('%s %.1f(%.0f/%.0f)' % (NAMES[d], f(R[d]), 100 * R[d, 0] / max(1, R[d, 1]), 100 * R[d, 0] / max(1, R[d, 2])) for d in range(9))


def train(out, data, barsdir, **c):
    import torch, torch.nn as nn
    os.makedirs(out, exist_ok=True); torch.manual_seed(int(c.get('seed', 0))); rg = np.random.default_rng(int(c.get('seed', 0))); torch.set_num_threads(os.cpu_count() or 4); t00 = time.time(); LIMIT = float(c.get('minutes', 300)) * 60
    B = {}; seps = c.get('seps', 'scn').split(',')
    for s in seps: B.update(json.load(open(os.path.join(barsdir, 'bars-%s.json' % s))))
    val = ('1030', '1044', '1064', '1084', '1102'); F = sorted(sum([glob.glob(os.path.join(data, '*-%s-*.npz' % s)) for s in seps], [])); tr = [f for f in F if not os.path.basename(f).startswith('test') and f[:-4][-4:] not in val]
    if c.get('few'): tr = tr[:int(c['few'])]
    if c.get('only') == 'eval': tr = tr[:1]
    D = Songs(tr, B); V = {s: Songs([f for f in F if f[:-4][-4:] in val and '-%s-' % s in f], B) for s in seps}; U = {s: Songs([f for f in F if os.path.basename(f).startswith('test-' + s)], B) for s in seps}
    print(c, len(D.S), 'songs,', sum(len(o['T']) for o in D.S), 'attacks;', {s: (len(V[s].S), len(U[s].S)) for s in seps}, '%.0fs' % (time.time() - t00), flush=True)
    size = tuple(int(v) for v in c.get('size', '16.24.24.64').split('.')); m = nets(size, int(c.get('d', 96)), int(c.get('L', 3)), int(c.get('h', 6)), int(c.get('ff', 192)), float(c.get('dp', .15)))
    if c.get('ear') and size == (16, 24, 24, 64): m.ear.load_state_dict({k: torch.tensor(v) for k, v in json.load(open(c['ear'])).items()})
    if c.get('init'): z = json.load(open(c['init'])); m.load_state_dict({k: torch.tensor(v) for k, v in z['w'].items()}); print('goes on from', c['init'], flush=True)
    print(sum(p.numel() for p in m.parameters()), 'numbers', flush=True); avg = {k: v.clone() for k, v in m.state_dict().items()}; EP = int(c.get('ep', 12)); BS = int(c.get('bs', 12)); st = len(D.S) // BS; e_ = [p for n, p in m.named_parameters() if n.startswith('ear.')]; o_ = [p for n, p in m.named_parameters() if not n.startswith('ear.')]
    lr = float(c.get('lr', 1.5e-3)); el = float(c.get('elr', .4)); opt = torch.optim.AdamW([dict(params=o_, lr=lr), dict(params=e_, lr=lr * el)], weight_decay=.03); tw = float(c.get('tw', 1.5)); W = torch.tensor([1, 1, 1, 1.3, tw, tw, tw, 1, 1.5]); bce = lambda z, y: (nn.functional.binary_cross_entropy_with_logits(z, y, reduction='none') * W).mean(); ln = np.array([len(o['T']) for o in D.S]); G = 0; TOT = EP * st
    def save(ev):
        json.dump(dict(cfg=dict(c), w={k: np.round(v.numpy().astype(float), 5).tolist() for k, v in m.state_dict().items()}), open(os.path.join(out, 'seq.json'), 'w'), separators=(',', ':')); Q = {}
        for s in seps:
            pv = predict(m, V[s]); th = tune(V[s].S, [p[0] for p in pv]); print(' ', s, 'th', np.round(th, 2).tolist()); print('   val ', score(V[s].S, [p[0] for p in pv], th), flush=True)
            if ev: pu = predict(m, U[s]); print('   test', score(U[s].S, [p[0] for p in pu], th)); te = tune(V[s].S, [p[1] for p in pv]); print('   ear alone, test', score(U[s].S, [p[1] for p in pu], te), flush=True); np.savez_compressed(os.path.join(out, 'test-%s.npz' % s), th=th, names=np.array([o['name'] for o in U[s].S]), n=np.array([len(o['T']) for o in U[s].S]), T=np.concatenate([o['T'] for o in U[s].S]), Y=np.concatenate([o['Y'] for o in U[s].S]), labels=np.array(json.dumps([o['L'] for o in U[s].S])), beats=np.array(json.dumps([B.get(o['name']) for o in U[s].S])), P=np.concatenate([p[0] for p in pu]).astype(np.float16)); np.savez_compressed(os.path.join(out, 'val-%s.npz' % s), th=th, names=np.array([o['name'] for o in V[s].S]), n=np.array([len(o['T']) for o in V[s].S]), T=np.concatenate([o['T'] for o in V[s].S]), Y=np.concatenate([o['Y'] for o in V[s].S]), labels=np.array(json.dumps([o['L'] for o in V[s].S])), beats=np.array(json.dumps([B.get(o['name']) for o in V[s].S])), P=np.concatenate([p[0] for p in pv]).astype(np.float16))
    if c.get('only') == 'eval': save(True); return
    for ep in range(EP):
        t0 = time.time(); Ls = 0; ix = np.argsort(ln + rg.normal(0, 25, len(ln))); bs = [ix[i * BS:(i + 1) * BS] for i in range(st)]; rg.shuffle(bs); m.train(); late = False
        for q, j in enumerate(bs):
            f = max(G / TOT, (time.time() - t00) / LIMIT); f = min(f, 1); a = (G + 1) / (.08 * TOT) if G < .08 * TOT else .5 * (1 + math.cos(math.pi * f)) + .01
            for g, z in zip(opt.param_groups, (lr, lr * el)): g['lr'] = z * min(a, 1)
            X, L, Fe, at, Bk, M, Y = D.batch(j, rg, c); z, p = m(X, L, Fe, at, Bk, M); l = bce(z[at[0], at[1]], Y); l2 = bce(p, Y); opt.zero_grad(); (l + .4 * l2).backward(); nn.utils.clip_grad_norm_(m.parameters(), 1.); opt.step(); Ls += l.item(); G += 1
            with torch.no_grad():
                for k, v in m.state_dict().items(): avg[k].lerp_(v, .002 if G > 1500 else .01)
            if q % 200 == 0: print(ep, q, st, '%.4f' % (Ls / (q + 1)), '%.0fs' % (time.time() - t0), flush=True)
            if time.time() - t00 > LIMIT: late = True; break
        own = {k: v.clone() for k, v in m.state_dict().items()}; m.load_state_dict(avg); last = late or ep == EP - 1; print('epoch', ep, 'train %.4f' % (Ls / (q + 1)), '%.0fs' % (time.time() - t0), flush=True); save(last)
        if last: break
        m.load_state_dict(own)


def pack(src, base, out, th, any_='.65,.8', first=''):
    """the trained model as the app reads it: base (hits.json, or MODEL of index.html) with the new ear, the song model and the thresholds.
    th: nine numbers; any_: how sure of a tom, whichever, away from a kick or a snare and on one; first: the ear's own thresholds, for the beats.
    A number takes 16 bits; in the big matrices 8, with a scale for every row"""
    import base64
    m = json.load(open(src)); M = json.load(open(base)); M['ear'] = {}; M['song'] = {}; f = lambda x: float('%.6g' % x)
    for k, v in m['w'].items():
        v = np.array(v, float)
        if v.ndim == 2 and v.size > 2000: g = np.maximum(np.abs(v).max(1) / 127, 1e-12); o = [list(v.shape), [f(x) for x in g], base64.b64encode(np.round(v / g[:, None]).astype(np.int8).tobytes()).decode(), 8]
        else: g = max(np.abs(v).max() / 32767, 1e-12); o = [list(v.shape), float('%.8g' % g), base64.b64encode(np.round(v / g).astype('<i2').tobytes()).decode()]
        if k.startswith('ear.'): M['ear'][k[4:]] = o
        else: M['song'][k] = o
    M['second'] = {'th': [float(x) for x in th.split(',')], 'any': [float(x) for x in any_.split(',')], 'one': M['second']['one'], 'loose': .7}
    if first: M['th'] = [float(x) for x in first.split(',')]
    json.dump(M, open(out, 'w'), separators=(',', ':')); print(out, os.path.getsize(out) // 1024, 'KB')


def reference(model, out, n=48, seed=3):
    """made-up attacks and what the packed song model (hits.json) answers, for test/song.js: the app has to answer the same"""
    import torch, base64
    M = json.load(open(model)); W = {}
    for pre, D in (('ear.', M['ear']), ('', M['song'])):
        for k, o in D.items(): b = base64.b64decode(o[2]); W[pre + k] = torch.tensor((np.frombuffer(b, np.int8).reshape(o[0]) * np.array(o[1])[:, None] if len(o) > 3 else np.frombuffer(b, '<i2').reshape(o[0]) * o[1]).astype(np.float32))
    L = 1 + max(int(k.split('.')[1]) for k in W if k.startswith('bl.')); d = len(W['n.bias']); h = W['bl.0.b.weight'].shape[1]; size = tuple(len(W['ear.%s.bias' % k]) for k in ('c1', 'c2', 'c3', 'f'))
    m = nets(size, d, L, h, len(W['bl.0.f1.bias']), 0.); m.load_state_dict(W); m.eval(); rg = np.random.default_rng(seed); ne = size[3] + 32
    T = np.round(np.cumsum(rg.choice([.125, .25, .5], n) + rg.normal(0, .006, n)), 3); beats = np.round(np.arange(.2, T[-1] + 1, .5), 3).tolist(); E = np.round(np.maximum(0, rg.normal(0, 3, (n, ne))), 1).astype(np.float32); R = np.round(rg.normal(-2, 2.5, (n, 9)), 2).astype(np.float32); Z = []
    for bar in ([beats, 2], None):
        u, F = place(T, bar); t = torch.from_numpy; x = torch.cat([t(E) / 4, t(R) / 3, t(F)], 1)[None]; B = t(buckets(u).astype(np.int64))[None]; j = np.arange(n); K_ = t(np.abs(j[:, None] - j[None]) > WIN)[None]
        with torch.no_grad():
            y = m.i(x)
            for b in m.bl: y = b(y, B, K_)
            Z.append(np.round(torch.sigmoid(t(R)[None] * m.k + m.o(m.n(y)))[0].numpy(), 4).tolist())
    json.dump(dict(T=T.tolist(), beats=beats, down=2, E=np.round(E, 1).astype(float).round(1).tolist(), R=R.astype(float).round(2).tolist(), P=Z[0], nobeats=Z[1]), open(out, 'w'), separators=(',', ':')); print(out, os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    if sys.argv[1] == 'reference': reference(*sys.argv[2:4])
    if sys.argv[1] == 'pack': pack(*sys.argv[2:])
    if sys.argv[1] == 'bars': bars(*sys.argv[2:5])
    if sys.argv[1] == 'train': train(*sys.argv[2:5], **dict(a.split('=', 1) for a in sys.argv[5:]))
