"""Trains the song-relative hit model: each attack's 46 numbers, plus how they differ from this song's own snare
and its own kick (the medians of the attacks a first pass is sure about), plus two flags: 140 inputs.

Why: a song is one recording, so its snare sounds the same every time. A tom in a fill differs from that snare
even where it resembles snares of other recordings (snare wires buzzing along, a mix that cuts the lows), and
hi-hats and cymbals likewise stand out against the song's own sound rather than all songs' sound.

One network serves both passes: a fifth of the songs are shown without the comparison (zeros, flags 0), so the
app first runs it that way, takes the attacks it is sure are snare alone or kick alone, and runs it again with
the comparison (index.html: relVecs). While training, the first pass is an existing 46-input model (--first).

Usage: python3 train_rel.py --first mix-v6at.json --val VAL.csv --out mix-v7r.json ROWS.csv[:REPEAT] ...
Rows are the usual training rows (id, time, 46 numbers, 9 labels), one song (or E-GMD take) after another, in
time order: a new song starts where the id changes or the time goes back.
Thresholds are tuned on --val the way the app runs it (first pass by the network itself), weighted for
precision on rare drums like tune_th.py. The model also gets "tomRun" (see index.html: tomRun).
"""
import argparse, gzip, json
import numpy as np
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler

NAMES = ['kick', 'snare', 'hhC', 'hhO', 'tomH', 'tomM', 'tomL', 'ride', 'crash']
BETA = {0: 1, 1: 1, 2: 1, 3: 0.6, 4: 0.5, 5: 0.5, 6: 0.5, 7: 0.8, 8: 0.6}


def load(path):
    op = gzip.open if path.endswith('.gz') else open
    S, T, X, Y = [], [], [], []
    with op(path, 'rt') as f:
        for line in f:
            r = line.rstrip('\n').split(',')
            if len(r) < 57:
                continue
            S.append(r[0]); T.append(float(r[1])); X.append([float(v) for v in r[2:48]]); Y.append([int(float(v)) for v in r[48:57]])
    sid = np.zeros(len(S), np.int32)
    for i in range(1, len(S)):
        sid[i] = sid[i - 1] + (S[i] != S[i - 1] or T[i] < T[i - 1])
    return sid, np.array(T, np.float32), np.array(X, np.float32), np.array(Y, np.int8)


def forward(M, X):
    a = (X - np.array(M['mean'])) / np.where(np.array(M['scale']) == 0, 1, np.array(M['scale']))
    for l, (W, b) in enumerate(zip(M['W'], M['b'])):
        a = a @ np.array(W) + np.array(b)
        a = np.maximum(0, a) if l < len(M['W']) - 1 else 1 / (1 + np.exp(-np.clip(a, -30, 30)))
    return a


def songs(sid):
    b = np.flatnonzero(np.diff(sid)) + 1
    return zip(np.r_[0, b], np.r_[b, len(sid)])


def rel(sid, X, P, drop=0.0, seed=0):
    """the 140 inputs; P = first-pass probabilities. drop: share of songs shown without the comparison"""
    n = len(X); TS = np.zeros_like(X); TK = np.zeros_like(X); fS = np.zeros(n, np.float32); fK = np.zeros(n, np.float32)
    tom = P[:, 4:7].max(1)
    sure_snare = (P[:, 1] > 0.7) & (tom < 0.15) & (P[:, 0] < 0.55)
    sure_kick = (P[:, 0] > 0.7) & (P[:, 1] < 0.3) & (tom < 0.15)
    rng = np.random.default_rng(seed)
    for a, b in songs(sid):
        if drop and rng.random() < drop:
            continue
        if sure_snare[a:b].sum() >= 4: TS[a:b] = np.median(X[a:b][sure_snare[a:b]], 0); fS[a:b] = 1
        if sure_kick[a:b].sum() >= 4: TK[a:b] = np.median(X[a:b][sure_kick[a:b]], 0); fK[a:b] = 1
    return np.concatenate([X, (X - TS) * fS[:, None], (X - TK) * fK[:, None], fS[:, None], fK[:, None]], 1).astype(np.float32)


def as_app(M, sid, X):
    """probabilities as the app gets them: the network without the comparison first, then with it"""
    P1 = forward(M, np.concatenate([X, np.zeros((len(X), 94), np.float32)], 1))
    return forward(M, rel(sid, X, P1))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('rows', nargs='+'); ap.add_argument('--first', required=True); ap.add_argument('--val', required=True)
    ap.add_argument('--out', default='mix-rel.json'); ap.add_argument('--hidden', default='128,64'); ap.add_argument('--drop', type=float, default=0.2)
    a = ap.parse_args()
    first = json.load(open(a.first)); Xs, Ys, Ws = [], [], []
    for k, spec in enumerate(a.rows):
        f, r = (spec.rsplit(':', 1) if ':' in spec else (spec, '1'))
        sid, _, X, Y = load(f); P = np.concatenate([forward(first, X[i:i + 50000]) for i in range(0, len(X), 50000)])
        Xs.append(rel(sid, X, P, a.drop, k)); Ys.append(Y); Ws.append(np.full(len(X), float(r), np.float32))
        print(f, len(X), 'rows x', r)
    X = np.concatenate(Xs); Y = np.concatenate(Ys); wsrc = np.concatenate(Ws); del Xs
    freq = Y.mean(0) + 1e-3
    w = (1 + (np.clip(0.05 / freq, 1, 8)[None, :] * Y).max(1)) * wsrc   # rare drums count more, as in train_egmd.py
    sc = StandardScaler().fit(X); X = sc.transform(X).astype(np.float32)
    clf = MLPClassifier(hidden_layer_sizes=tuple(int(v) for v in a.hidden.split(',')), alpha=1e-4, max_iter=200, early_stopping=True,
                        validation_fraction=0.1, random_state=0, learning_rate_init=1e-3, batch_size=512, n_iter_no_change=12)
    clf.fit(X, Y, sample_weight=w / w.mean())
    M = {'eager': True, 'rel': True, 'tomRun': {'w': 1.0, 'a': 0.5}, 'th': [0.5] * 9, 'mean': sc.mean_.tolist(), 'scale': sc.scale_.tolist(),
         'W': [m.round(5).tolist() for m in clf.coefs_], 'b': [b.round(5).tolist() for b in clf.intercepts_]}
    sid, _, Xv, Yv = load(a.val); Pv = as_app(M, sid, Xv); th = []
    for c, n in enumerate(NAMES):
        y = Yv[:, c] == 1; best = (0, 0.5)
        for t in np.arange(0.15, 0.96, 0.025):
            p = Pv[:, c] > t; tp = (p & y).sum(); P = tp / max(1, p.sum()); R = tp / max(1, y.sum()); b2 = BETA[c] ** 2
            fb = (1 + b2) * P * R / max(1e-9, b2 * P + R)
            if fb > best[0]: best = (fb, t)
        th.append(round(float(best[1]), 3)); p = Pv[:, c] > th[-1]; tp = (p & y).sum()
        print(f'  {n:6s} th {th[-1]:.3f}  precision {tp / max(1, p.sum()) * 100:4.0f}%  recall {tp / max(1, y.sum()) * 100:4.0f}%')
    M['th'] = th
    json.dump(M, open(a.out, 'w'), separators=(',', ':'))
    print('wrote', a.out)


if __name__ == '__main__':
    main()
