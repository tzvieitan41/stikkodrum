# row-level F1 per drum on HTDemucs validation rows, models as the app runs them (plain, relative, hybrid)
import json, sys, numpy as np
from relfeat import rel
from evalrel import fwd, decide, runrule, score
def app_probs(M, d):
    X = d['X']; n = len(X)
    if M.get('rel'):
        P1 = fwd(M, np.concatenate([X, np.zeros((n, 94), np.float32)], 1)); P = fwd(M, rel(d['sid'], X, P1))
    else: P = fwd(M, X)
    if 'base' in M:
        B = M['base']; Pb = fwd(B, X)
        for c in B['use']: P[:, c] = Pb[:, c]
    return P
sets = sys.argv[1].split(','); V = [np.load(f'htd{k}-va.npz') for k in sets]
for path in sys.argv[2:]:
    M = json.load(open(path)); th = np.array(M['th'])
    for k, v in zip(sets, V):
        P = app_probs(M, v); D = decide(P, th)
        if M.get('tomRun'): D = runrule(D, P, th, v['sid'], v['T'])
        score(D, v['Y'], f"{path.split('/')[-1][:9]} h{k}")
