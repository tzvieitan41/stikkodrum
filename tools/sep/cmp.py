# cmp.py MODEL.json ... : every validation set, the overall F1 and the hats
import sys, json, numpy as np
from nnfit import *; from evalrel import decide, runrule
SETS = ['htd2','htd3','htd4','htd5','htd6','htd7','htd8','htd9','scn2','scn4','scn5','scn6','scn8','scn9']
print('%-28s' % '', *['%11s' % s for s in SETS])
for f in sys.argv[1:]:
    M = json.load(open(f)); th = np.array(M['th']); low = len(M['mean']) > 140; o = []
    for n in SETS:
        r = Rows(np.load(f'{n}-va.npz'), M['first'], 0, 0, low); P = chunks(lambda i: fwdM(M, r.inp(np.arange(i.start, i.stop))), len(r.X)); d = runrule(decide(P, th), P, th, r.sid, r.T); Y = r.Y == 1; h = d[:, 2] | d[:, 3]; y = Y[:, 2] | Y[:, 3]
        o.append('%4.1f/%4.1f' % (200 * (d & Y).sum() / (d.sum() + Y.sum()), 200 * (h & y).sum() / (h.sum() + y.sum())))
    print('%-28s' % f.split('/')[-1], *['%11s' % s for s in o])
