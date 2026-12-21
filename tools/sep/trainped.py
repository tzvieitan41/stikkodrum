# A small network of its own for the hi-hat pedal ("chick"): one number per attack, is the left foot closing the
# hi-hat here? Inputs: the song-relative 140 numbers (as the main model) and the 9 drum probabilities of the first
# pass. Trained on the HTDemucs rows with the pedal labels (prep10.py). The main model stays as it is.
# Usage: python3 trainped.py OUT.json FIRST.json HIDDEN sets   e.g.  ped1.json mix-d3p.json 64,32 1,2,3,4,5,6
import numpy as np, json, sys, time
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler
from relfeat import rel
from evalrel import fwd
SPAN = int(__import__("os").environ.get("SPAN", "4"))
KEEP = float(__import__('os').environ.get('KEEP', '1'))
out, first, hidden, sets = sys.argv[1], json.load(open(sys.argv[2])), tuple(int(v) for v in sys.argv[3].split(',')), sys.argv[4].split(',')
CTX = len(sys.argv) > 5 and sys.argv[5] in ("ctx", "wide"); WIDE = len(sys.argv) > 5 and sys.argv[5] == "wide"
def feats(d):
    X = d['X']; P1 = fwd(first, X).astype(np.float32); parts = [rel(d['sid'], X, P1), P1]
    if CTX:   # the attacks before and after (their first-pass drums and 46 numbers) and the gaps to them
        sid, T = d['sid'], d['T']; n = len(X)
        for sh in (tuple(s for k in range(1, SPAN + 1) for s in (k, -k)) if WIDE else (1, -1, 2, -2)):
            j = np.clip(np.arange(n) - sh, 0, n - 1); ok = (sid[j] == sid) & (np.arange(n) - sh >= 0) & (np.arange(n) - sh < n)
            parts.append(np.where(ok[:, None], P1[j], 0)); parts.append(np.where(ok[:, None], np.minimum(1.0, np.abs(T - T[j]))[:, None], 1.0))
            if abs(sh) == 1: parts.append(np.where(ok[:, None], X[j], 0))
    return np.concatenate(parts, 1).astype(np.float32)
Xs, ys = [], []
for k in sets:
    d = np.load(f'htd{k}p-tr.npz'); F = feats(d); y = d['YP']
    keep = (y == 1) | (np.random.default_rng(int(k)).random(len(y)) < KEEP)   # every pedal, a share of the rest (memory)
    Xs.append(F[keep]); ys.append(y[keep]); del F; print(k, len(d['X']), int(d['YP'].sum()), 'pedal', flush=True)
Xtr = np.concatenate(Xs); ytr = np.concatenate(ys); del Xs
rate = ytr.sum() / (ytr.sum() + (ytr == 0).sum() / KEEP)   # the pedal's share before thinning
w = np.where(ytr == 1, min(20.0, 0.1 / max(1e-4, rate)), 1.0 / KEEP)
sc = StandardScaler(copy=False).fit(Xtr); Xtr = sc.transform(Xtr).astype(np.float32, copy=False); t0 = time.time()
clf = MLPClassifier(hidden_layer_sizes=hidden, alpha=1e-4, max_iter=200, early_stopping=True, validation_fraction=0.1, random_state=0,
                    learning_rate_init=1e-3, batch_size=512, n_iter_no_change=10)
clf.fit(Xtr, ytr, sample_weight=w / w.mean()); print('iters', clf.n_iter_, 'secs', int(time.time() - t0), flush=True)
M = {'mean': sc.mean_.tolist(), 'scale': sc.scale_.tolist(), 'W': [w_.round(5).tolist() for w_ in clf.coefs_], 'b': [b.round(5).tolist() for b in clf.intercepts_]}
# threshold: best F1 over all validation sets together
V = [np.load(f'htd{k}p-va.npz') for k in sets]
P = np.concatenate([fwd(M, feats(v))[:, 0] for v in V]); Y = np.concatenate([v['YP'] for v in V]) == 1
best = (0, 0.5)
for t in np.arange(0.1, 0.96, 0.025):
    p = P > t; tp = (p & Y).sum(); f = 2 * tp / max(1, p.sum() + Y.sum())
    if f > best[0]: best = (f, round(float(t), 3))
M['th'] = best[1]; json.dump(M, open(out, 'w'), separators=(',', ':'))
print('th', best[1], 'F1 all val', round(100 * best[0], 1))
for k, v in zip(sets, V):
    p = fwd(M, feats(v))[:, 0] > M['th']; y = v['YP'] == 1; alone = v['Y'].sum(1) == 0
    def f1(m): tp = (p & y & m).sum(); return f'P {100 * tp / max(1, (p & m).sum()):.0f} R {100 * tp / max(1, (y & m).sum()):.0f} n {(y & m).sum()}'
    print(f'set {k}: all [{f1(np.ones_like(y))}]  alone [{f1(alone)}]  with other drums [{f1(~alone)}]  hand hi-hat marked as pedal {(p & (v["Y"][:, 2:4].any(1)) & ~y).sum()}')
