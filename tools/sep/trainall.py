# trainall.py OUT HIDDEN SETS EPOCHS [low]    SETS: name:weight,...   e.g. scn1:2,scn8:2,egmd:1  -> OUT.json (with its first pass)
import sys, json, numpy as np
from nnfit import *; from evalrel import tune, decide, runrule, score
out, hidden, sets, ep = sys.argv[1], tuple(int(v) for v in sys.argv[2].split(',')), [s.split(':') for s in sys.argv[3].split(',')], int(sys.argv[4]); low = 'low' in sys.argv[5:]
path = lambda n, w='tr': {'egmd': '../exp8/egmd.npz', 'synth': '../exp8/synth.npz'}.get(n, f'{n}-{w}.npz'); D = [np.load(path(n)) for n, _ in sets]; wt = [float(w) for _, w in sets]; vn = [n for n, _ in sets if n not in ('egmd', 'synth', 'scn1', 'htd1')]
first = fit([Rows(d) for d in D], wt, (128, 64), ep, note='plain'); first['th'] = [.5] * 9
R = [Rows(d, first, .2, k, low) for k, d in enumerate(D)]; M = fit(R, wt, hidden, ep, note='rel')
M = dict(eager=True, rel=True, tomRun=dict(w=1.0, a=.5, k=1), th=[.5] * 9, **M, first=first)
V = [Rows(np.load(path(n, 'va')), first, 0, 0, low) for n in vn]; P = [chunks(lambda i, r=r: fwdM(M, r.inp(np.arange(i.start, i.stop))), len(r.X)) for r in V]
th = tune(np.concatenate(P), np.concatenate([r.Y for r in V]).astype(int)); M['th'] = [float(t) for t in th]; json.dump(M, open(out + '.json', 'w'), separators=(',', ':')); print('th', M['th'])
def rep(Q, r, name): d = runrule(decide(Q, th), Q, th, r.sid, r.T); score(d, r.Y.astype(int), name); print('    overall %.1f' % (200 * (d & (r.Y == 1)).sum() / (d.sum() + r.Y.sum())))
for n, r, Q in zip(vn, V, P): rep(Q, r, n)
