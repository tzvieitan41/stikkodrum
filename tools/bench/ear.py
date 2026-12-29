"""The ear: a small convolutional network that looks at the sound of every attack itself (36 bands, 60 Hz to 15.5 kHz, 40 ms
before to 220 ms after), on the separated drum track and on the whole song, instead of the 46 numbers of the first model.
Every band is heard against how loud that band gets in this song, so a phone that swallows the highs changes little.
  python ear.py patch SONGS_DIR STEMS_DIR ROWS.csv OUT.npz    pictures of the attacks the app found (rows of songs_eval.js)
  python ear.py train OUT_DIR TRAIN_GLOB HELD_GLOB TEST_GLOB EPOCHS
"""
import sys, json, glob, os
import numpy as np

N, NL, FB, FT, NLOW = 1024, 4096, 36, 16, 24
DT = np.array([-40, -25, -15, -7, 0, 7, 14, 21, 30, 40, 55, 75, 100, 130, 170, 220]) / 1000.0
E = 60 * (15500 / 60) ** (np.arange(FB + 1) / FB)            # band edges, Hz
EL = 40 * (400 / 40) ** (np.arange(NLOW + 1) / NLOW)


def bank(edges, n, sr):
    """every band: the bins inside it, and a share of the ones on its edges, so the narrow bass bands are not empty"""
    w = sr / n; lo = np.arange(n // 2 + 1) * w - w / 2; hi = lo + w
    M = np.stack([np.clip(np.minimum(hi, b) - np.maximum(lo, a), 0, None) / w for a, b in zip(edges[:-1], edges[1:])])
    return (M / np.maximum(M.sum(1, keepdims=True), 1e-9)).astype(np.float32)


def spec(x, sr, starts, n, M):
    """dB of the bands M for windows of n samples that begin at starts"""
    x = np.pad(x, (n, n * 2)); w = np.hanning(n + 1)[:-1].astype(np.float32); out = np.empty((len(starts), M.shape[0]), np.float32)
    s = np.clip(np.round(starts).astype(int) + n, 0, len(x) - n)
    for i in range(0, len(s), 4096):
        P = np.abs(np.fft.rfft(x[s[i:i + 4096, None] + np.arange(n)] * w)) ** 2
        out[i:i + 4096] = 10 * np.log10(P.astype(np.float32) @ M.T + 1e-9)
    return out


def pictures(stem, mix, sr, T):
    """-> pic uint8 (attacks, 2, bands, frames), low uint8 (attacks, 48), ref float32 (2, bands), lref (24): all in quantised dB"""
    M, ML, T = bank(E, N, sr), bank(EL, NL, sr), np.asarray(T, float); q = lambda d, g: np.clip((d - g + 90) / 95 * 255, 0, 255)
    pic, ref, G = [], [], 0
    for c, x in enumerate((stem, mix)):
        S = spec(x, sr, ((T[:, None] + DT) * sr - N / 2).ravel(), N, M).reshape(len(T), FT, FB).transpose(0, 2, 1)
        r = np.percentile(S[:, :, 4:9].max(2), 90, 0); g = r.max(); G = g if c == 0 else G
        pic.append(np.round(q(S, g)).astype(np.uint8)); ref.append(q(r, g))
    a = spec(stem, sr, (T - .010) * sr, NL, ML); b = spec(stem, sr, (T - .100) * sr, NL, ML)
    return np.stack(pic, 1), np.round(q(np.concatenate([a, b], 1), G)).astype(np.uint8), np.array(ref, np.float32), q(np.percentile(a, 90, 0), G).astype(np.float32)


def patch(songs, stems, rows, out):
    import soundfile as sf
    R = {}; order = []
    for l in open(rows):
        r = l.rstrip().split(','); f = r[0].split('|')[0]
        if f not in R: R[f] = []; order.append(f)
        R[f].append([float(v) for v in r[1:]])
    A = dict(T=[], X=[], Y=[], sid=[], pic=[], low=[], ref=[], lref=[]); names, labels = [], []
    for f in order:
        a = np.array(R[f]); wav = os.path.join(songs, f); st = os.path.join(stems, f)
        if len(a) < 12 or not os.path.exists(st): continue
        m, sr = sf.read(wav, dtype='float32', always_2d=True); s, sr2 = sf.read(st, dtype='float32', always_2d=True); assert sr == sr2 == 44100
        p, lo, ref, lref = pictures(s.mean(1), m.mean(1), sr, a[:, 0])
        for k, v in zip(('T', 'X', 'Y', 'pic', 'low'), (a[:, 0].astype(np.float32), a[:, 1:47].astype(np.float16), a[:, 47:56].astype(np.uint8), p, lo)): A[k].append(v)
        A['ref'].append(ref); A['lref'].append(lref); A['sid'].append(np.full(len(a), len(names), np.int32)); names.append(f)
        labels.append(json.load(open(wav[:-4] + '.json'))['labels'])
    A['ref'] = [np.stack(A['ref'])]; A['lref'] = [np.stack(A['lref'])]
    np.savez_compressed(out, names=np.array(names), labels=np.array(json.dumps(labels)), **{k: np.concatenate(v) for k, v in A.items()})
    print(out, len(names), 'songs', sum(len(t) for t in A['T']), 'attacks', os.path.getsize(out) // 10 ** 6, 'MB', flush=True)


STRONG = os.environ.get('STRONG') == '1'
NAMES = ['kick', 'snare', 'hhC', 'hhO', 'tomH', 'tomM', 'tomL', 'ride', 'crash']


def load(files):
    D = dict(pic=[], low=[], ref=[], lref=[], Y=[], sid=[], T=[], src=[]); n = 0; names = []; labels = []
    for k, f in enumerate(files):
        z = np.load(f); s = z['sid'] + n
        for c in ('pic', 'low', 'ref', 'lref', 'Y', 'T'): D[c].append(z[c])
        D['sid'].append(s); D['src'].append(np.full(len(s), k, np.int16)); n += len(z['names']); names += [os.path.basename(f)[:-4] + '/' + str(x) for x in z['names']]; labels += json.loads(str(z['labels']))
    D = {k: np.concatenate(v) for k, v in D.items()}; D['names'] = names; D['labels'] = labels; return D


def make_net(size=(16, 24, 24, 64)):
    import torch.nn as nn, torch
    class Ear(nn.Module):
        def __init__(s, a, b, c, h):
            super().__init__()
            s.c1 = nn.Conv2d(3, a, 3, padding=1); s.c2 = nn.Conv2d(a, b, 3, padding=1); s.c3 = nn.Conv2d(b, c, 3, padding=1)
            s.l = nn.Linear(NLOW * 3, 32); s.f = nn.Linear(c * 9 * 8, h); s.o = nn.Linear(h + 32, 9); s.d = nn.Dropout(.25); s.p1 = nn.MaxPool2d((2, 1)); s.p2 = nn.MaxPool2d((2, 2))
        def forward(s, x, l):
            r = torch.relu; x = s.p1(r(s.c1(x))); x = s.p2(r(s.c2(x))); x = r(s.c3(x)); return s.o(s.d(torch.cat([r(s.f(s.d(x.flatten(1)))), r(s.l(l))], 1)))
    return Ear(*size)


def inputs(D, j, rg=None):
    """the three pictures of attacks j: the drum track, the same against the song's own loudest in every band, and the whole song against its own"""
    import torch
    K = 95 / 255; s = D['sid'][j]; x = D['pic'][j].astype(np.float32) * K; r = D['ref'][s] * K; low = D['low'][j].astype(np.float32) * K; lr = D['lref'][s] * K
    j2 = None
    if rg is not None and STRONG:                              # two attacks of the same song at once: every drum is met together with every other
        n = len(j); first, last = np.searchsorted(D['sid'], s), np.searchsorted(D['sid'], s, 'right'); j2 = first + (rg.random(n) * (last - first)).astype(int); two = rg.random(n) < .3; g = np.where(two, rg.uniform(-14, 4, n), -400).astype(np.float32)
        add = lambda a, b: (10 * np.log10(10 ** (a / 10) + 10 ** (b / 10))).astype(np.float32)
        x = add(x, D['pic'][j2].astype(np.float32) * K + g[:, None, None, None]); low = add(low, D['low'][j2].astype(np.float32) * K + g[:, None]); inputs.y2 = np.where((two & (g > -9))[:, None], D['Y'][j2], 0)
    if rg is not None:                                         # another phone and a noisier hall: what lies under a floor is not heard, and the colour of the sound changes
        n = len(j); k = np.linspace(0, 1, FB); 
        def curve(lo, hi):
            p = rg.uniform(lo, hi, (n, 5)).astype(np.float32); u = k * 4; i = np.minimum(u.astype(int), 3); return p[:, i] * (1 - (u - i)) + p[:, i + 1] * (u - i)
        on = rg.random((n, 2)) < (.6 if STRONG else .45)
        for c in (0, 1): F = np.where(on[:, c, None], r[:, c] + curve(-55, -8), -200)[:, :, None]; x[:, c] = 10 * np.log10(10 ** (x[:, c] / 10) + 10 ** (F / 10)).astype(np.float32)
        if STRONG: x += rg.normal(0, rg.uniform(0, 3.5, (n, 1, 1, 1)), x.shape).astype(np.float32)
        eq = (curve(-18, 18) if STRONG else curve(-14, 14)) * (rg.random((n, 1)) < .6); x0 = x[:, 0] + eq[:, :, None].astype(np.float32)
    else: x0 = x[:, 0]
    X = np.stack([(x0 - 60) / 25, (x[:, 0] - r[:, 0, :, None]) / 20 + 1, (x[:, 1] - r[:, 1, :, None]) / 20 + 1], 1)
    a, b = low[:, :NLOW], low[:, NLOW:]; L = np.concatenate([(a - 60) / 25, (a - b) / 20, (a - lr) / 20 + 1], 1)
    return torch.from_numpy(np.maximum(X, -3.5).astype(np.float32)), torch.from_numpy(np.maximum(L, -3.5).astype(np.float32))


def predict(m, D):
    import torch
    m.eval(); P = []
    with torch.no_grad():
        for i in range(0, len(D['Y']), 4096): P.append(torch.sigmoid(m(*inputs(D, np.arange(i, min(i + 4096, len(D['Y'])))))).numpy())
    return np.concatenate(P)


def curve(P, D, pick, target=(.95, .93, .85, .8, .7, .6, .65, .85, .65)):
    """found at a fixed share of right hits, and the best F1, against every label (30 ms), attack by attack"""
    o = []; S = np.nonzero(pick)[0]; tot = np.zeros(9)
    for s in S:
        for t, c, *_ in D['labels'][s]: tot[c] += 1
    ok = pick[D['sid']]
    for d in range(9):
        q, y = P[ok, d], D['Y'][ok, d] > 0; i = np.argsort(-q); c = np.cumsum(y[i]); n = np.arange(1, len(c) + 1); f = 2 * c / (n + tot[d] + 1e-9); g = np.nonzero(c / n >= target[d])[0]; g = g[g > 20]
        o.append('%s %2.0f F%2.0f' % (NAMES[d], 100 * c[g[-1]] / tot[d] if len(g) else 0, 100 * f.max()))
    return ' '.join(o)


def train(out, tr, held, te, epochs, size=(16, 24, 24, 64)):
    import torch, time
    torch.manual_seed(0); torch.set_num_threads(os.cpu_count() or 4); rg = np.random.default_rng(1); os.makedirs(out, exist_ok=True)
    D = load(sorted(glob.glob(tr))); V = load(sorted(glob.glob(te))); print(len(D['Y']), 'attacks to learn from,', len(V['Y']), 'to test on', flush=True)
    m = make_net(size); avg = {k: v.clone() for k, v in m.state_dict().items()}; opt = torch.optim.AdamW(m.parameters(), 2e-3, weight_decay=.02); BS = 512; steps = len(D['Y']) // BS; sch = torch.optim.lr_scheduler.OneCycleLR(opt, 3e-3, total_steps=epochs * steps, pct_start=.15); bce = torch.nn.BCEWithLogitsLoss()
    sets = sorted({n.split('/')[0] for n in V['names']}); sel = {s: np.array([n.split('/')[0] == s for n in V['names']]) for s in sets}
    for ep in range(epochs):
        m.train(); p = rg.permutation(len(D['Y'])); t0 = time.time(); L = 0
        for i in range(steps):
            j = np.sort(p[i * BS:(i + 1) * BS]); x, l = inputs(D, j, rg); y = D['Y'][j]; y = torch.from_numpy((np.maximum(y, inputs.y2) if STRONG else y).astype(np.float32)); opt.zero_grad(); e = bce(m(x, l), y); e.backward(); opt.step(); sch.step(); L += float(e)
            with torch.no_grad():
                for k, v in m.state_dict().items(): avg[k].lerp_(v, .001 if ep else .01)
            if i % 500 == 0: print(ep, i, steps, '%.4f' % (L / (i + 1)), '%.0fs' % (time.time() - t0), flush=True)
        own = {k: v.clone() for k, v in m.state_dict().items()}; m.load_state_dict(avg)            # the average of the last few thousand steps is steadier
        P = predict(m, V); yv = V['Y'] > 0; print('epoch', ep, 'loss %.4f' % (L / steps), 'test loss %.4f' % float(-(yv * np.log(P + 1e-6) + (1 - yv) * np.log(1 - P + 1e-6)).mean()), flush=True)
        for k in ('htd', 'scn', 'umx'):
            pk = np.array([n.split('/')[0].startswith(k) for n in V['names']])
            if pk.any(): print('  ', k, curve(P, V, pk), flush=True)
        json.dump({k: np.round(v.numpy().astype(float), 5).tolist() for k, v in m.state_dict().items()}, open(os.path.join(out, 'ear.json'), 'w'), separators=(',', ':'))
        if ep < epochs - 1: m.load_state_dict(own)
    for s in sets: print(s, curve(P, V, sel[s]), flush=True)
    for g, name in ((te, 'test'), (held, 'held')):
        for f in sorted(glob.glob(g)):
            Q = load([f]); z = np.load(f); np.savez_compressed(os.path.join(out, name + '-' + os.path.basename(f)), P=np.round(predict(m, Q), 3).astype(np.float16), T=z['T'], X=z['X'], Y=z['Y'], sid=z['sid'], names=z['names'], labels=z['labels'])


def apply(model, files, out):
    import torch
    W = json.load(open(model)); m = make_net((len(W['c1.bias']), len(W['c2.bias']), len(W['c3.bias']), len(W['f.bias']))); m.load_state_dict({k: torch.tensor(v) for k, v in W.items()}); os.makedirs(out, exist_ok=True)
    for f in sorted(glob.glob(files)):
        Q = load([f]); z = np.load(f); np.savez_compressed(os.path.join(out, os.path.basename(f)), P=np.round(predict(m, Q), 3).astype(np.float16), T=z['T'], X=z['X'], Y=z['Y'], sid=z['sid'], names=z['names'], labels=z['labels']); print(f, len(z['T']), flush=True)


def embed(model, files, out, K):
    """what the ear makes of every attack before it answers: 64 + 32 numbers, 8 bits each. K versions of every song: as it is, and as another
    phone in another hall would have heard it (one floor of noise and one colour for the whole song)"""
    import torch
    W = json.load(open(model)); m = make_net((len(W['c1.bias']), len(W['c2.bias']), len(W['c3.bias']), len(W['f.bias']))); m.load_state_dict({k: torch.tensor(v) for k, v in W.items()}); m.eval(); os.makedirs(out, exist_ok=True); rg = np.random.default_rng(7); r = torch.relu
    def run(X, L):
        with torch.no_grad(): x = m.p1(r(m.c1(X))); x = m.p2(r(m.c2(x))); x = r(m.c3(x)); e = torch.cat([r(m.f(x.flatten(1))), r(m.l(L))], 1); return e.numpy(), torch.sigmoid(m.o(e)).numpy()
    def bend(D):                                               # the same for all attacks of a song
        n = len(D['names']); k = np.linspace(0, 1, FB) * 4; i = np.minimum(k.astype(int), 3); w = (k - i).astype(np.float32)
        c = lambda lo, hi: (lambda p: p[:, i] * (1 - w) + p[:, i + 1] * w)(rg.uniform(lo, hi, (n, 5)).astype(np.float32))
        return [np.where(rg.random((n, 1)) < .75, c(-50, -10), -200) for _ in range(2)] + [c(-14, 14) * (rg.random((n, 1)) < .7)]
    for f in sorted(glob.glob(files)):
        D = load([f]); z = np.load(f); n = len(D['Y']); G = 95 / 255; E, P = [], []; test = os.path.basename(f).startswith('test')
        for v in range(1 if test else K):
            B = bend(D) if v else None; e_, p_ = [], []
            for i in range(0, n, 4096):
                j = np.arange(i, min(i + 4096, n)); s = D['sid'][j]; x = D['pic'][j].astype(np.float32) * G; q = D['ref'][s] * G; low = D['low'][j].astype(np.float32) * G; lr = D['lref'][s] * G; x0 = x[:, 0]
                if v:
                    for c in (0, 1): x[:, c] = 10 * np.log10(10 ** (x[:, c] / 10) + 10 ** ((q[:, c] + B[c][s])[:, :, None] / 10))
                    x0 = x[:, 0] + B[2][s][:, :, None]
                X = np.stack([(x0 - 60) / 25, (x[:, 0] - q[:, 0, :, None]) / 20 + 1, (x[:, 1] - q[:, 1, :, None]) / 20 + 1], 1); a, b = low[:, :NLOW], low[:, NLOW:]; L = np.concatenate([(a - 60) / 25, (a - b) / 20, (a - lr) / 20 + 1], 1)
                e, p = run(torch.from_numpy(np.maximum(X, -3.5).astype(np.float32)), torch.from_numpy(np.maximum(L, -3.5).astype(np.float32))); e_.append(np.clip(np.round(e * 16), 0, 255).astype(np.uint8)); p_.append(np.round(p, 3).astype(np.float16))
            E.append(np.concatenate(e_)); P.append(np.concatenate(p_))
        np.savez_compressed(os.path.join(out, os.path.basename(f)), E=np.stack(E), P=np.stack(P), T=z['T'], Y=z['Y'], sid=z['sid'], names=z['names'], labels=z['labels']); print(f, n, 'attacks, over the top', '%.4f' % (np.stack(E) == 255).mean(), os.path.getsize(os.path.join(out, os.path.basename(f))) // 10 ** 6, 'MB', flush=True)


if __name__ == '__main__':
    if sys.argv[1] == 'embed': embed(*sys.argv[2:5], int(sys.argv[5]))
    if sys.argv[1] == 'apply': apply(*sys.argv[2:5])
    if sys.argv[1] == 'patch': patch(*sys.argv[2:6])
    if sys.argv[1] == 'train': train(*sys.argv[2:6], int(sys.argv[6]), tuple(int(v) for v in sys.argv[7].split(',')) if len(sys.argv) > 7 else (16, 24, 24, 64))
