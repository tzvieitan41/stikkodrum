"""The hit networks, trained in numpy: the plain one (46 numbers) and the song-relative one (46 + differences from the song's
own snare and kick + flags). Rows stay as 46 numbers; the differences are made batch by batch, so all sets fit in memory."""
import numpy as np, time, json
from relfeat import templates, song_bounds
def fwdM(M, X):
    a = (X - np.array(M['mean'], np.float32)) / np.array(M['scale'], np.float32); n = len(M['W'])
    for l in range(n):
        a = a @ np.asarray(M['W'][l], np.float32) + np.asarray(M['b'][l], np.float32); a = np.maximum(a, 0) if l < n - 1 else 1 / (1 + np.exp(-np.clip(a, -30, 30)))
    return a
def chunks(f, n, k=100000): return np.concatenate([f(slice(i, min(n, i + k))) for i in range(0, n, k)]).astype(np.float32)
def lowkick(sid, X, P):
    """per song: the 20th percentile of the sure kicks (what a kick is with nothing on top)"""
    n = len(X); L = np.zeros_like(X); f = np.zeros(n, np.float32); ck = (P[:, 0] > .7) & (P[:, 1] < .3) & (P[:, 4:7].max(1) < .15)
    for a, b in zip(*song_bounds(sid)):
        m = ck[a:b]
        if m.sum() >= 4: L[a:b] = np.percentile(X[a:b][m], 20, axis=0); f[a:b] = 1
    return L, f
class Rows:
    """one set; rel(i): the inputs of rows i"""
    def __init__(s, d, first=None, drop=0.0, seed=0, low=False):
        s.X, s.Y, s.sid, s.T, s.first, s.low = d['X'].astype(np.float32), d['Y'].astype(np.float32), d['sid'], d['T'], first, low
        if first is not None:
            P = chunks(lambda i: fwdM(first, s.X[i]), len(s.X)); TS, TK, fS, fK = templates(s.sid, s.X, P); b = song_bounds(s.sid); st = b[0]; g = np.random.default_rng(seed)
            s.song = np.repeat(np.arange(len(st)), b[1] - b[0]); s.TS, s.TK, s.fS, s.fK = TS[st], TK[st], fS[st].copy(), fK[st].copy()
            if low: L, fl = lowkick(s.sid, s.X, P); s.TL = L[st]
            if drop > 0: k = g.random(len(st)) < drop; s.fS[k] = 0; s.fK[k] = 0
    def inp(s, i):
        x = s.X[i]
        if s.first is None: return x
        k = s.song[i]; fS, fK = s.fS[k][:, None], s.fK[k][:, None]; p = [x, (x - s.TS[k]) * fS, (x - s.TK[k]) * fK]
        if s.low: p.append((x - s.TL[k]) * fK)
        return np.concatenate(p + [fS, fK], 1)
def fit(sets, weights, hidden, epochs=16, batch=1024, lr=2e-3, wd=2e-5, seed=0, note='', val=None):
    g = np.random.default_rng(seed); n = [len(r.X) for r in sets]; off = np.r_[0, np.cumsum(n)]; N = off[-1]
    smp = [r.inp(np.sort(g.choice(len(r.X), min(len(r.X), 60000), replace=False))) for r in sets]; S = np.concatenate(smp); mean, sd = S.mean(0), S.std(0); sd[sd < 1e-6] = 1; del S, smp
    fr = sum(r.Y.sum(0) * w for r, w in zip(sets, weights)) / sum(len(r.Y) * w for r, w in zip(sets, weights)) + 1e-3; boost = np.clip(.05 / fr, 1, 8)
    W0 = np.concatenate([(1 + (boost[None] * r.Y).max(1)) * w for r, w in zip(sets, weights)]).astype(np.float32); W0 /= W0.mean()
    sz = [len(mean), *hidden, 9]; W = [(g.standard_normal((a, b)) * np.sqrt(2 / a)).astype(np.float32) for a, b in zip(sz[:-1], sz[1:])]; B = [np.zeros(b, np.float32) for b in sz[1:]]
    par = W + B; m = [np.zeros_like(p) for p in par]; v = [np.zeros_like(p) for p in par]; ema = [p.copy() for p in par]; step = 0; total = epochs * (N // batch); t0 = time.time(); L = len(W)
    which = np.concatenate([np.full(k, i, np.int16) for i, k in enumerate(n)])
    for ep in range(epochs):
        order = g.permutation(N).astype(np.int64); loss = 0
        # big mixed blocks, so that every set is read in order inside a block
        for q in range(0, N - batch + 1, batch * 64):
            blk = np.sort(order[q:q + batch * 64]); parts, ys = [], []
            for i, r in enumerate(sets):
                k = blk[(blk >= off[i]) & (blk < off[i + 1])] - off[i]
                if len(k): parts.append(r.inp(k)); ys.append(r.Y[k])
            X = (np.concatenate(parts) - mean) / sd; Y = np.concatenate(ys); w = W0[blk]; p2 = g.permutation(len(blk))
            for z in range(0, len(blk) - batch + 1, batch):
                i = p2[z:z + batch]; a = [X[i].astype(np.float32)]
                for l in range(L): h = a[-1] @ W[l] + B[l]; a.append(np.maximum(h, 0) if l < L - 1 else h)
                pr = 1 / (1 + np.exp(-np.clip(a[-1], -30, 30))); d = (pr - Y[i]) * w[i][:, None] / batch; loss += float((d * d).sum())
                gW, gB = [None] * L, [None] * L
                for l in range(L - 1, -1, -1):
                    gW[l] = a[l].T @ d + wd * W[l]; gB[l] = d.sum(0)
                    if l: d = (d @ W[l].T) * (a[l] > 0)
                step += 1; e = lr * (min(1, step / 1000) * .5 * (1 + np.cos(np.pi * step / total)) + 1e-3); c1, c2 = 1 - .9 ** step, 1 - .999 ** step
                for p, gr, mm, vv in zip(par, gW + gB, m, v):
                    mm *= .9; mm += .1 * gr; vv *= .999; vv += .001 * gr * gr; p -= e * (mm / c1) / (np.sqrt(vv / c2) + 1e-8)
                if step % 10 == 0:
                    for p, q2 in zip(par, ema): q2 += .02 * (p - q2)
        if ep % 4 == 3 or ep == epochs - 1: print(note, 'epoch', ep + 1, 'secs', int(time.time() - t0), 'loss %.2f' % loss, flush=True)
    k = len(W); return dict(mean=mean.astype(float).round(6).tolist(), scale=sd.astype(float).round(6).tolist(), W=[p.round(5).astype(float).tolist() for p in ema[:k]], b=[p.round(5).astype(float).tolist() for p in ema[k:]])
