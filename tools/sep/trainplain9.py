# plain 46-input hit model for HTDemucs drum tracks: E-GMD + synthetic rows + HTDemucs song rows (x2)
import numpy as np, json, sys, time
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler
from evalrel import fwd, tune, decide, runrule, score
out = sys.argv[1]; hidden = tuple(int(v) for v in sys.argv[2].split(',')); sets = sys.argv[3].split(',')
src = [('../exp8/egmd.npz', 1), ('../exp8/synth.npz', 1)] + [(f'htd{k}-tr.npz', 2) for k in sets]
Xs, Ys, Ws = [], [], []
for f, r in src:
    d = np.load(f); Xs.append(d['X']); Ys.append(d['Y']); Ws.append(np.full(len(d['X']), r, np.float32)); print(f, len(d['X']))
X = np.concatenate(Xs); Y = np.concatenate(Ys); wsrc = np.concatenate(Ws); del Xs
freq = Y.mean(0) + 1e-3; w = (1 + (np.clip(0.05 / freq, 1, 8)[None, :] * Y).max(1)) * wsrc
sc = StandardScaler().fit(X); Xs_ = sc.transform(X).astype(np.float32); t0 = time.time()
clf = MLPClassifier(hidden_layer_sizes=hidden, alpha=1e-4, max_iter=200, early_stopping=True, validation_fraction=0.1, random_state=0,
                    learning_rate_init=1e-3, batch_size=512, n_iter_no_change=12)
clf.fit(Xs_, Y, sample_weight=w / w.mean()); print('iters', clf.n_iter_, 'secs', int(time.time() - t0)); sys.stdout.flush()
M = {'eager': True, 'th': [0.5] * 9, 'mean': sc.mean_.tolist(), 'scale': sc.scale_.tolist(),
     'W': [m.round(5).tolist() for m in clf.coefs_], 'b': [b.round(5).tolist() for b in clf.intercepts_]}
V = [np.load(f'htd{k}-va.npz') for k in sets if k != '1']
th = tune(fwd(M, np.concatenate([v['X'] for v in V])), np.concatenate([v['Y'] for v in V])); M['th'] = [float(t) for t in th]
json.dump(M, open(out, 'w'), separators=(',', ':')); print('th', th)
for k in sets:
    te = np.load(f'htd{k}-va.npz'); P = fwd(M, te['X']); D = decide(P, th); score(D, te['Y'], f'htd{k} val')
