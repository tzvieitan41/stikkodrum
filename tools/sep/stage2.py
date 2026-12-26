"""Second look (stage 2): every attack again, now knowing the whole song: how likely each drum looked at the attacks around it,
and how the song's own values are spread (a quiet hi-hat that is always there gives small but steady numbers).
In: the first network's log-odds. Out: new log-odds for all 9 drums (added to the first ones). stage2.py MODEL.json OUT.json"""
import sys, json, numpy as np
from nnfit import *; from relfeat import song_bounds; from evalrel import tune, decide, runrule, score
K = 4; Q = (.1, .3, .5, .7, .9)
def feats(P, T, sid):
    """[own 9, song quantiles of hat, ride, kick, snare (4x5), share of attacks with each of the four > .5 (4), then for 4 attacks
    on each side: gap in seconds (at most 2) and hat, ride, kick, snare log-odds, then the hat at one and two gaps of the
    song's own hat step away]"""
    z = np.clip(np.log(np.clip(P, 1e-5, 1 - 1e-5) / (1 - np.clip(P, 1e-5, 1 - 1e-5))), -9, 9).astype(np.float32); hat = np.maximum(z[:, 2], z[:, 3]); four = np.stack([hat, z[:, 7], z[:, 0], z[:, 1]], 1); out = []
    for a, b in zip(*song_bounds(sid)):
        n = b - a; f, t = four[a:b], T[a:b]; q = np.quantile(f, Q, axis=0).T.ravel(); sh = (f > 0).mean(0); cols = [z[a:b], np.repeat(np.r_[q, sh][None], n, 0)]
        for k in [j for j in range(-K, K + 1) if j]:
            i = np.arange(n) + k; ok = (i >= 0) & (i < n); i = np.clip(i, 0, n - 1); g = np.where(ok, np.minimum(np.abs(t[i] - t), 2), 2); cols.append(np.c_[g, np.where(ok[:, None], f[i], -9)])
        # the step the song's hats go by: the lag (90 ms to 0.7 s) at which the hat numbers of two attacks agree best
        cols.append(step(f[:, 0], t)); out.append(np.concatenate([c.astype(np.float32) for c in cols], 1))
    return np.concatenate(out)
def step(h, t):
    """for lags of the song's own hat step (found from the attacks): the hat log-odds one and two steps before and after (-9: no attack there), and the step"""
    n = len(h); w = 1 / (1 + np.exp(-(h - np.quantile(h, .6)))); best, lag = -1, .25; D = []
    for k in range(1, 7):
        d = t[k:] - t[:-k]; m = (d > .09) & (d < .7); D.append((d[m], (w[k:] * w[:-k])[m]))
    d = np.concatenate([x for x, _ in D]); s = np.concatenate([x for _, x in D])
    if len(d) > 8:
        H = np.zeros(125); np.add.at(H, np.minimum(124, (d / .7 * 122).astype(int)), s); H = np.convolve(H, [.5, 1, .5], 'same'); lag = (np.argmax(H) + .5) / 122 * .7
        m = np.abs(d - lag) < .02; lag = float((d[m] * s[m]).sum() / max(1e-9, s[m].sum())) if m.any() else lag
    o = np.full((n, 5), -9, np.float32); o[:, 4] = lag
    for c, k in enumerate((-2, -1, 1, 2)):
        x = t + k * lag; i = np.clip(np.searchsorted(t, x), 0, n - 1); j = np.clip(i - 1, 0, n - 1); i = np.where(np.abs(t[i] - x) < np.abs(t[j] - x), i, j); ok = np.abs(t[i] - x) < .03; o[ok, c] = h[i][ok]
    return o
def first_probs(M, name):
    r = Rows(np.load(f'{name}-va.npz'), M['first']); return r, chunks(lambda i: fwdM(M, r.inp(np.arange(i.start, i.stop))), len(r.X))
def train2(M, names, hidden=(96, 48), ep=40, seed=0, holdout=5):
    data = []
    for n in names: r, P = first_probs(M, n); data.append((n, r, P, feats(P, r.T, r.sid)))
    class D2:
        first = None
        def __init__(s, X, Y): s.X, s.Y = X, Y
        def inp(s, i): return s.X[i]
    sets = [D2(F[r.sid % holdout != 0], r.Y[r.sid % holdout != 0]) for _, r, _, F in data]; N = fit(sets, [1] * len(sets), hidden, ep, batch=512, lr=1.5e-3, wd=1e-4, seed=seed, note='second look')
    return N, data
if __name__ == '__main__':
    M = json.load(open(sys.argv[1])); names = sys.argv[3].split(',') if len(sys.argv) > 3 else ['htd2','htd3','htd4','htd5','htd6','htd7','htd8','scn2','scn3','scn4','scn5','scn6','scn8']
    N, data = train2(M, names); th1 = np.array(M['th']); hold = lambda r: r.sid % 5 == 0
    P2 = {n: chunks(lambda i, F=F: fwdM(N, F[i]), len(F)) for n, _, _, F in data}
    tr = [(P2[n][~hold(r)], r.Y[~hold(r)]) for n, r, _, _ in data]; th2 = tune(np.concatenate([a for a, _ in tr]), np.concatenate([b for _, b in tr]).astype(int)); print('th', th2)
    N['th'] = [float(x) for x in th2]; json.dump(N, open(sys.argv[2], 'w'), separators=(',', ':'))
    for n, r, P, F in data:
        h = hold(r); Y = r.Y[h] == 1; o = []
        for Q_, th in ((P[h], th1), (P2[n][h], th2)):
            d = runrule(decide(Q_, th), Q_, th, r.sid[h], r.T[h]); a, y = d[:, 2] | d[:, 3], Y[:, 2] | Y[:, 3]; f = lambda p, q: 200 * (p & q).sum() / max(1, p.sum() + q.sum())
            o.append('all %4.1f hat %4.1f ride %4.1f kick %4.1f snare %4.1f crash %4.1f' % (f(d, Y), f(a, y), f(d[:, 7], Y[:, 7]), f(d[:, 0], Y[:, 0]), f(d[:, 1], Y[:, 1]), f(d[:, 8], Y[:, 8])))
        print(n, '|', o[0], '->', o[1], flush=True)
