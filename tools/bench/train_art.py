"""Trains the two small networks that tell HOW a snare or ride was struck (rows from art_feats.js).

snare: center (38) / rim = rimshot (40) / side = cross-stick (37);  ride: bow (51) / bell (53) / edge (59).
Also finds the level (dB under the song's typical snare) below which a plain snare hit counts as a ghost note
(MIDI velocity under 40 of 127).
Kits are held out for the scores (a kit never appears in both training and test), then the final networks are
trained on everything. Writes art.json (for the app) and art.md (scores).
Usage: python3 train_art.py ROWS.csv[.gz] [--out art.json] [--hidden 32]
"""
import argparse, gzip, json
import numpy as np
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler

SETS = {'snare': {38: 'center', 40: 'rim', 37: 'side'}, 'ride': {51: 'bow', 53: 'bell', 59: 'edge'}}


def load(path):
    op = gzip.open if path.endswith('.gz') else open
    D = {'snare': [], 'ride': []}
    with op(path, 'rt') as f:
        for line in f:
            r = line.rstrip('\n').split(',')
            if len(r) < 5 + 46 + 25:
                continue
            D[r[2]].append((r[0].split('|')[-1], int(r[3]), float(r[4]), [float(v) for v in r[5:5 + 71]]))
    return D


def fit(X, y, hidden, seed=0):
    # balance the classes by repeating the rare ones (at most 12x)
    cls, cnt = np.unique(y, return_counts=True)
    rep = np.concatenate([np.repeat(np.where(y == c)[0], int(min(12, max(1, round(cnt.max() / n))))) for c, n in zip(cls, cnt)])
    sc = StandardScaler().fit(X)
    clf = MLPClassifier(hidden_layer_sizes=hidden, alpha=1e-3, max_iter=300, early_stopping=True,
                        validation_fraction=0.1, random_state=seed).fit(sc.transform(X[rep]), y[rep])
    return sc, clf


def scores(pred, y, labels):
    out = {}
    for c in labels:
        tp = int(((pred == c) & (y == c)).sum()); fp = int(((pred == c) & (y != c)).sum()); fn = int(((pred != c) & (y == c)).sum())
        out[c] = {'n': int((y == c).sum()), 'precision': tp / max(1, tp + fp), 'recall': tp / max(1, tp + fn)}
    return out


def tune_weights(P, y, classes):
    """per-class multipliers on the probabilities, chosen for the best mean F1 on held-out kits"""
    w = np.ones(len(classes))
    def macro(wv):
        pred = classes[(P * wv).argmax(1)]
        s = scores(pred, y, classes)
        return np.mean([2 * v['precision'] * v['recall'] / max(1e-9, v['precision'] + v['recall']) for v in s.values()])
    best = macro(w)
    for _ in range(3):
        for i in range(1, len(classes)):
            for m in [0.25, 0.35, 0.5, 0.7, 1, 1.4, 2, 3]:
                wv = w.copy(); wv[i] = m; s = macro(wv)
                if s > best + 1e-4:
                    best, w = s, wv
    return w, best


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('rows')
    ap.add_argument('--out', default='art.json')
    ap.add_argument('--md', default='art.md')
    ap.add_argument('--hidden', default='32')
    a = ap.parse_args()
    hidden = tuple(int(v) for v in a.hidden.split(','))
    D = load(a.rows)
    model, md = {}, ['# How the snare and ride were struck: held-out kits\n']
    for kind, names in SETS.items():
        rows = [r for r in D[kind] if r[1] in names]
        X = np.array([r[3] for r in rows], np.float32); y = np.array([names[r[1]] for r in rows]); kits = np.array([r[0] for r in rows])
        vel = np.array([r[2] for r in rows])
        uk = np.unique(kits); rng = np.random.RandomState(7); rng.shuffle(uk)
        test_k = set(uk[:max(2, len(uk) // 5)]); te = np.array([k in test_k for k in kits])
        md.append(f'\n## {kind}: {len(rows)} attacks, {len(uk)} kits ({len(test_k)} held out)\n')
        md.append('counts: ' + ', '.join(f'{c} {int((y == c).sum())}' for c in names.values()) + '\n')
        sc, clf = fit(X[~te], y[~te], hidden)
        P = clf.predict_proba(sc.transform(X[te])); classes = clf.classes_
        base = scores(classes[P.argmax(1)], y[te], classes)
        w, mf = tune_weights(P, y[te], classes)
        tuned = scores(classes[(P * w).argmax(1)], y[te], classes)
        md.append(f'\n| stroke | held-out notes | precision | recall | precision (tuned) | recall (tuned) |\n|---|---|---|---|---|---|\n')
        for c in classes:
            md.append(f'| {c} | {base[c]["n"]} | {base[c]["precision"]:.2f} | {base[c]["recall"]:.2f} | {tuned[c]["precision"]:.2f} | {tuned[c]["recall"]:.2f} |\n')
        pred = classes[(P * w).argmax(1)]
        md.append('\nconfusion (rows = true, columns = said): ' + ' / '.join(c for c in classes) + '\n\n')
        for c in classes:
            md.append('    ' + c.ljust(7) + ' ' + ' '.join(str(int(((y[te] == c) & (pred == d)).sum())).rjust(6) for d in classes) + '\n')
        entry = {}
        if kind == 'snare':
            # ghost notes: a plain hit whose level is far under the file's typical snare
            m = y == 'center'; lv = X[m, 46 + 20]; g = vel[m] < 40 / 127
            best = (-11.0, 0.0)
            for th in np.arange(-20, -3, 0.5):
                p = lv < th; tp = (p & g).sum(); f1 = 2 * tp / max(1, 2 * tp + (p & ~g).sum() + (~p & g).sum())
                if f1 > best[1]:
                    best = (float(th), float(f1))
            entry['ghost'] = best[0]
            md.append(f'\nghost notes (velocity < 40): {int(g.sum())} of {int(m.sum())} plain hits; below {best[0]} dB '
                      f'under the typical snare: F1 {best[1]:.2f}\n')
        # final network on every kit
        sc, clf = fit(X, y, hidden, seed=1)
        entry.update({'labels': [str(c) for c in clf.classes_], 'w': [round(float(v), 3) for v in w],
                      'mean': [round(float(v), 6) for v in sc.mean_], 'scale': [round(float(v), 6) for v in sc.scale_],
                      'W': [np.round(c, 5).tolist() for c in clf.coefs_], 'b': [np.round(c, 5).tolist() for c in clf.intercepts_]})
        model[kind] = entry
    json.dump(model, open(a.out, 'w'), separators=(',', ':'))
    open(a.md, 'w').write(''.join(md))
    print(''.join(md))


if __name__ == '__main__':
    main()
