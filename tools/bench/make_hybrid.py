"""Joins two hit models into one for the app: the song-relative model (train_rel.py) decides most drums, and a plain
46-number model (train_egmd.py) decides the drums listed with --use, each with its own threshold (index.html: MODEL.base).

Usage: python3 make_hybrid.py REL.json PLAIN.json --use 2,3,7 --out mix-h7b.json
mix-h7b (app 0.19.1): mix-v7r for kick, snare, toms (with the fill rule) and crash; mix-v6at for both hi-hats and the
ride. The relative model alone drew some songs' hi-hats as ride and lost ride hits on held-out drummers.
"""
import argparse, json
ap = argparse.ArgumentParser()
ap.add_argument('rel'); ap.add_argument('plain'); ap.add_argument('--use', default='2,3,7'); ap.add_argument('--out', required=True)
a = ap.parse_args()
R, B = json.load(open(a.rel)), json.load(open(a.plain)); use = [int(c) for c in a.use.split(',')]
H = dict(R); H['th'] = list(R['th'])
for c in use:
    H['th'][c] = B['th'][c]
H['base'] = {'mean': B['mean'], 'scale': B['scale'], 'W': B['W'], 'b': B['b'], 'use': use}
json.dump(H, open(a.out, 'w'), separators=(',', ':'))
print('wrote', a.out, 'thresholds', H['th'])
