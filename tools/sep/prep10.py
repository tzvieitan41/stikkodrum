# htdK.csv.gz rows + the songs' labels with the hi-hat pedal (branch pedal-labels, pSEED.tar.gz) ->
# htdKp-tr.npz / htdKp-va.npz: as prep9 (every 9th song is validation) plus YP, 1 where the hi-hat pedal sounds
# within 30 ms of the attack (as songs_eval.js labels the other drums). Checks first that the songs' labels
# rebuilt with the pedal give the same 9 labels the rows have (same songs).
import gzip, io, json, sys, tarfile, numpy as np
PED = sys.argv[1]   # folder with pSEED.tar.gz
cache = {}
def song(key):   # 'p101-song-train-000.wav' -> its json
    seed, name = key[1:4], key[5:].replace('.wav', '.json')
    if seed not in cache:
        tf = tarfile.open(f'{PED}/p{seed}.tar.gz'); cache.clear()
        cache[seed] = {m.name.split('/')[-1]: json.load(tf.extractfile(m)) for m in tf.getmembers() if m.name.endswith('.json')}
    return cache[seed].get(name)
for k in sys.argv[2:]:
    S, T, X, Y, YP = [], [], [], [], []; same = diff = miss = 0
    with gzip.open(f'htd{k}.csv.gz', 'rt') as f:
        for line in f:
            r = line.rstrip('\n').split(',')
            if len(r) < 57: continue
            key = r[0].split('|')[0]; t = float(r[1]); y = [int(float(v)) for v in r[48:57]]
            m = song(key)
            if m is None: miss += 1; p = 0
            else:
                y2 = [0] * 9
                for lt, c, v in m['labels']:
                    if abs(lt - t) < 0.03: y2[c] = 1
                same += y2 == y; diff += y2 != y
                p = int(any(abs(pt - t) < 0.03 for pt, pv in m['pedal']))
            S.append(r[0]); T.append(t); X.append([float(v) for v in r[2:48]]); Y.append(y); YP.append(p)
    print(k, 'rows', len(S), 'labels as in the rows:', same, 'differ:', diff, 'songs missing:', miss, 'pedal rows:', sum(YP), flush=True)
    T = np.array(T, np.float32); X = np.array(X, np.float32); Y = np.array(Y, np.int8); YP = np.array(YP, np.int8)
    sid = np.zeros(len(S), np.int32)
    for i in range(1, len(S)): sid[i] = sid[i - 1] + (S[i] != S[i - 1] or T[i] < T[i - 1])
    va = (sid % 9) == 4
    for name, msk in (('tr', ~va), ('va', va)):
        s = sid[msk]; s = np.r_[0, np.cumsum(np.diff(s) != 0)].astype(np.int32)
        np.savez(f'htd{k}p-{name}.npz', sid=s, T=T[msk], X=X[msk], Y=Y[msk], YP=YP[msk])
        print(k, name, msk.sum(), 'rows', s[-1] + 1 if len(s) else 0, 'songs', YP[msk].sum(), 'pedal')
