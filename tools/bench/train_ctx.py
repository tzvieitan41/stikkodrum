"""Hit classifier that also hears the attacks around each attack (context model).

The plain model (train_egmd.py) decides each attack from its own 46 numbers. Here each attack's input also
holds the 46 numbers of the attack before it and the one after it, and the time gaps to the two attacks on
each side: 46 * 3 + 6 = 144 numbers. A tom in a fill, a ride pattern or a crash on a downbeat is easier to
tell from its neighbours than alone.

Rows come in time order, one song after another (the training-row CSVs: id, time, 46 numbers, 9 labels); a
new song starts where the id changes or the time goes back.

Usage: python3 tools/bench/train_ctx.py TRAIN VAL [--synthetic F] [--extra F:N ...] [--extra-rows F:N ...] [--hidden 128,64] --out ctx.json
--extra-rows: rows that already hold the 144 numbers (testers' corrections: corrections_rows.py --ctx).
The JSON is the same shape as the plain model's, with "context": 1, so the app knows to build the 144 inputs.
"""
import argparse, gzip, json
import numpy as np
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler

NAMES = ['kick', 'snare', 'hhC', 'hhO', 'tomH', 'tomM', 'tomL', 'ride', 'crash']
GAP_CAP = 1.0   # seconds; a gap longer than this (or no neighbour) counts as this


def load_ctx(path, span=1):
    op = gzip.open if path.endswith('.gz') else open
    ids, T, X, Y = [], [], [], []
    with op(path, 'rt') as f:
        for line in f:
            r = line.rstrip('\n').split(',')
            if len(r) < 57:
                continue
            ids.append(r[0]); T.append(float(r[1]))
            X.append([float(v) for v in r[2:48]]); Y.append([int(float(v)) for v in r[48:57]])
    X = np.array(X, np.float32); Y = np.array(Y, np.int8); T = np.array(T)
    return context(ids, T, X, span), Y


def context(ids, T, X, span=1):
    n = len(X)
    new = np.ones(n, bool)
    new[1:] = (np.array(ids[1:]) != np.array(ids[:-1])) | (T[1:] <= T[:-1])
    seg = np.cumsum(new)
    def shifted(k):   # index of the attack k places away in the same song, or -1
        idx = np.arange(n) + k
        ok = (idx >= 0) & (idx < n)
        idx = np.where(ok, idx, 0)
        ok &= seg[idx] == seg
        return np.where(ok, idx, -1)
    p1, n1, p2, n2 = shifted(-1), shifted(1), shifted(-2), shifted(2)
    def gap(j, sign):
        return np.where(j >= 0, np.minimum(GAP_CAP, sign * (T[np.maximum(j, 0)] - T)), GAP_CAP).astype(np.float32)
    near = lambda j: np.where((j >= 0)[:, None], X[np.maximum(j, 0)], 0)
    parts = [X, near(p1), near(n1)] + ([near(p2), near(n2)] if span >= 2 else [])
    g = np.stack([gap(p1, -1), gap(n1, 1), gap(p2, -1), gap(n2, 1), (p1 >= 0).astype(np.float32), (n1 >= 0).astype(np.float32)], 1)
    return np.concatenate(parts + [g], 1).astype(np.float32)


def f1(p, y):
    tp = (p & y).sum(); return 2 * tp / max(1, p.sum() + y.sum())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('train'); ap.add_argument('val')
    ap.add_argument('--synthetic', default=None)
    ap.add_argument('--extra', action='append', default=[])
    ap.add_argument('--extra-rows', action='append', default=[])
    ap.add_argument('--hidden', default='128,64')
    ap.add_argument('--span', type=int, default=1, help='attacks heard on each side: 1 (144 inputs) or 2 (236)')
    ap.add_argument('--out', default='ctx.json')
    a = ap.parse_args()
    Xtr, Ytr = load_ctx(a.train, a.span)
    Xva, Yva = load_ctx(a.val, a.span)
    print('train rows', len(Xtr), 'val rows', len(Xva), 'inputs', Xtr.shape[1], flush=True)
    if a.synthetic:
        Xs, Ys = load_ctx(a.synthetic, a.span); Xtr = np.concatenate([Xtr, Xs]); Ytr = np.concatenate([Ytr, Ys]); print('plus synthetic rows', len(Xs), flush=True)
    for spec in a.extra:
        f, k = spec.rsplit(':', 1) if ':' in spec else (spec, '1')
        Xe, Ye = load_ctx(f, a.span); Xtr = np.concatenate([Xtr] + [Xe] * int(k)); Ytr = np.concatenate([Ytr] + [Ye] * int(k))
        print('plus', len(Xe), 'rows from', f, 'x', k, flush=True)
    for spec in a.extra_rows:
        f, k = spec.rsplit(':', 1) if ':' in spec else (spec, '1')
        nin = Xtr.shape[1]
        R = [l.rstrip('\n').split(',') for l in open(f) if l.count(',') == 1 + nin + 9]
        if R:
            Xe = np.array([[float(v) for v in r[2:2 + nin]] for r in R], np.float32); Ye = np.array([[int(v) for v in r[2 + nin:11 + nin]] for r in R], np.int8)
            Xtr = np.concatenate([Xtr] + [Xe] * int(k)); Ytr = np.concatenate([Ytr] + [Ye] * int(k))
        print('plus', len(R), 'ready rows from', f, 'x', k, flush=True)
    freq = Ytr.mean(0) + 1e-3
    w = 1 + (np.clip(0.05 / freq, 1, 8)[None, :] * Ytr).max(1)
    rep = np.repeat(np.arange(len(Xtr)), np.round(w).astype(int))
    sc = StandardScaler().fit(Xtr)
    Xtr = sc.transform(Xtr).astype(np.float32)   # scaled once, in float32: the repeated copy below is the big one
    hidden = tuple(int(v) for v in a.hidden.split(','))
    clf = MLPClassifier(hidden_layer_sizes=hidden, alpha=1e-4, max_iter=200, early_stopping=True, validation_fraction=0.1,
                        random_state=0, learning_rate_init=1e-3, batch_size=512, n_iter_no_change=12)
    clf.fit(Xtr[rep], Ytr[rep])
    P = clf.predict_proba(sc.transform(Xva))
    th = []
    for c in range(9):
        y = Yva[:, c] == 1
        best = max(((f1(P[:, c] > t, y), t) for t in np.arange(0.15, 0.86, 0.05)), default=(0, 0.5))
        th.append(round(float(best[1]), 2))
    print('row-level F1 on validation (threshold):')
    for c, n in enumerate(NAMES):
        y = Yva[:, c] == 1
        print(f'  {n:6s} {f1(P[:, c] > th[c], y) * 100:5.1f}%  at {th[c]:.2f}  positives {int(y.sum())}')
    json.dump({'eager': True, 'context': a.span, 'gapCap': GAP_CAP, 'th': th, 'mean': sc.mean_.tolist(), 'scale': sc.scale_.tolist(),
               'W': [w.round(5).tolist() for w in clf.coefs_], 'b': [b.round(5).tolist() for b in clf.intercepts_]},
              open(a.out, 'w'), separators=(',', ':'))
    print('wrote', a.out)


if __name__ == '__main__':
    main()
