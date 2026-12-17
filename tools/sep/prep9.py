# htdK.csv.gz rows -> htdK-tr.npz / htdK-va.npz (every 9th song is validation), with sid, T, X, Y
import gzip, sys, numpy as np
for k in sys.argv[1:]:
    S, T, X, Y = [], [], [], []
    with gzip.open(f'htd{k}.csv.gz', 'rt') as f:
        for line in f:
            r = line.rstrip('\n').split(',')
            if len(r) < 57: continue
            S.append(r[0]); T.append(float(r[1])); X.append([float(v) for v in r[2:48]]); Y.append([int(float(v)) for v in r[48:57]])
    T = np.array(T, np.float32); X = np.array(X, np.float32); Y = np.array(Y, np.int8)
    sid = np.zeros(len(S), np.int32)
    for i in range(1, len(S)): sid[i] = sid[i - 1] + (S[i] != S[i - 1] or T[i] < T[i - 1])
    va = (sid % 9) == 4
    for name, m in (('tr', ~va), ('va', va)):
        s = sid[m]; s = np.r_[0, np.cumsum(np.diff(s) != 0)].astype(np.int32)
        np.savez(f'htd{k}-{name}.npz', sid=s, T=T[m], X=X[m], Y=Y[m])
        print(k, name, m.sum(), 'rows', s[-1] + 1 if len(s) else 0, 'songs')
