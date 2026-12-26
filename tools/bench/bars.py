"""BARS in index.html: how often each drum is hit at every 1/24 beat of a 4/4 bar, for three kinds of bars.

  python3 tools/bench/bars.py grooves.json bars.json      (grooves.json: tools/bench/grooves.py)

A mixture of three patterns fitted (EM) to every bar of the training drummers of the Groove MIDI Dataset (CC BY 4.0), which
were played to a metronome, so where each bar starts is known. trackBars uses it to find beats, bars and tempo together.
Measured (26 Dec 2026) on 105 performances by other takes of the dataset and 30 songs put together from three of them at
different tempos, with hits missing and added as a detector would: beats right 76% -> 88% and bar lines 52% -> 77% in the
first, 58% -> 90% and 34% -> 86% in the songs that change their tempo (before: one tempo per song, from the sound alone)."""
import json, sys, numpy as np
CL = {36: 0, 35: 0, 38: 1, 37: 1, 40: 1, 42: 2, 22: 2, 46: 2, 26: 2, 51: 2, 59: 2, 53: 2, 50: 3, 48: 3, 45: 3, 47: 3, 43: 3, 58: 3, 41: 3, 49: 4, 55: 4, 57: 4, 52: 4}
B, NC, K = 24, 5, 3      # kick, snare, time-keeping cymbal, tom, crash


def bars(p):
    n = [(t, CL[m], v) for t, m, v in p['notes'] if m in CL]; P = 60 / p['bpm']; nb = int(n[-1][0] / P / 4); Z = np.zeros((nb, NC, 4 * B), np.float32)
    for t, c, v in n:
        if v < 22 and c: continue            # what a detector would not hear
        b = int(np.floor((t / P + .5 / B) / 4)); q = int(round((t / P - 4 * b) * B)) % (4 * B)
        if 0 <= b < nb: Z[b, c, q] += 1
    return Z


X, W = [], []
for p in json.load(open(sys.argv[1]))['sets']:
    if p['split'] == 'train' and p['ts'] == '4-4': Z = bars(p); X.append(Z); W.append(np.full(len(Z), min(1, 40 / len(Z))))
X, W = np.concatenate(X), np.concatenate(W); keep = X.sum((1, 2)) > 2; X, W = X[keep], W[keep]
k = np.exp(-.5 * (np.arange(-4, 5) / 1.2) ** 2); k /= k.sum(); R = np.random.RandomState(0).dirichlet(np.ones(K) * .3, len(X))
for _ in range(60):
    L = np.einsum('nk,ncb->kcb', R * W[:, None], X) / (R * W[:, None]).sum(0)[:, None, None]
    L = sum(np.roll(L, s, axis=-1) * k[i] for i, s in enumerate(range(-4, 5))) + .004; pi = (R * W[:, None]).sum(0); pi /= pi.sum()
    ll = np.einsum('ncb,kcb->nk', X, np.log(L)) - L.sum((1, 2)) + np.log(pi + 1e-9); R = np.exp(ll - ll.max(1, keepdims=True)); R /= R.sum(1, keepdims=True)
json.dump([max(0, round(float(v) * 1000)) for v in (L - .004).ravel()], open(sys.argv[2], 'w'), separators=(',', ':')); print(len(X), 'bars', np.round(pi, 2))
