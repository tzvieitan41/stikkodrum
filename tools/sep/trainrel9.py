# song-relative 140-input hit model for HTDemucs drum tracks (recipe of mix-v7r); first pass = the plain model
import numpy as np, json, sys, time
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler
from relfeat import rel
from evalrel import fwd, tune, decide, runrule, score
out, first, hidden, drop, sets = sys.argv[1], json.load(open(sys.argv[2])), tuple(int(v) for v in sys.argv[3].split(',')), float(sys.argv[4]), sys.argv[5].split(',')
def withP(d):
    X = d['X']; return dict(sid=d['sid'], T=d['T'], X=X, Y=d['Y'], P=np.concatenate([fwd(first, X[i:i + 50000]) for i in range(0, len(X), 50000)]).astype(np.float32))
src = [('../exp8/egmd.npz', 1), ('../exp8/synth.npz', 1)] + [(f'htd{k}-tr.npz', 2) for k in sets]
Xs, Ys, Ws = [], [], []
for k, (f, r) in enumerate(src):
    d = withP(np.load(f)); Xs.append(rel(d['sid'], d['X'], d['P'], drop=drop, seed=k)); Ys.append(d['Y']); Ws.append(np.full(len(d['X']), r, np.float32)); print(f, len(d['X']))
Xtr = np.concatenate(Xs); Ytr = np.concatenate(Ys); wsrc = np.concatenate(Ws); del Xs
freq = Ytr.mean(0) + 1e-3; w = (1 + (np.clip(0.05 / freq, 1, 8)[None, :] * Ytr).max(1)) * wsrc
sc = StandardScaler().fit(Xtr); Xtr = sc.transform(Xtr).astype(np.float32); t0 = time.time()
clf = MLPClassifier(hidden_layer_sizes=hidden, alpha=1e-4, max_iter=200, early_stopping=True, validation_fraction=0.1, random_state=0,
                    learning_rate_init=1e-3, batch_size=512, n_iter_no_change=12)
clf.fit(Xtr, Ytr, sample_weight=w / w.mean()); print('iters', clf.n_iter_, 'secs', int(time.time() - t0)); sys.stdout.flush()
M = {'eager': True, 'rel': True, 'tomRun': {'w': 1.0, 'a': 0.5}, 'th': [0.5] * 9, 'mean': sc.mean_.tolist(), 'scale': sc.scale_.tolist(),
     'W': [w_.round(5).tolist() for w_ in clf.coefs_], 'b': [b.round(5).tolist() for b in clf.intercepts_]}
def selfprobs(M, d):
    X = d['X']; n = len(X); P1 = fwd(M, np.concatenate([X, np.zeros((n, 94), np.float32)], 1)); return fwd(M, rel(d['sid'], X, P1))
V = [np.load(f'htd{k}-va.npz') for k in sets if k != '1']
Pv = np.concatenate([selfprobs(M, v) for v in V]); th = tune(Pv, np.concatenate([v['Y'] for v in V])); M['th'] = th.tolist()
json.dump(M, open(out, 'w'), separators=(',', ':')); print('th', th)
for k in sets:
    te = np.load(f'htd{k}-va.npz'); P = selfprobs(M, te); D = decide(P, th); score(D, te['Y'], f'htd{k} val'); score(runrule(D, P, th, te['sid'], te['T']), te['Y'], ' +run')
