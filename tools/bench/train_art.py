"""Trains the two small networks that tell HOW a snare or ride was struck (rows from art_feats.js).

snare: center (38) / rim = rimshot (40) / side = cross-stick (37);  ride: bow (51) / bell (53) / edge (59).
Also finds the level (dB under the song's typical snare) below which a plain snare hit counts as a ghost note
(MIDI velocity under 40 of 127).
Scores come from 5 folds with kits held out (a kit is never in both training and test); a stroke other than the
plain one is said only above a threshold chosen there for precision. Then the final networks are trained on everything. Writes art.json (for the app) and art.md (scores).
Usage: python3 train_art.py ROWS.csv[.gz] [--out art.json] [--hidden 32]
"""
import argparse, gzip, json
import numpy as np
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import GroupKFold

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


def thresholds(P, y, classes, default, target=0.7, fallback=0.9):
    """A stroke other than the plain one is said only when the network is sure enough: per stroke, the lowest
    threshold whose precision on held-out kits reaches TARGET (or FALLBACK, the most careful, if none does)."""
    th = []
    for ci, c in enumerate(classes):
        if c == default:
            th.append(0.0); continue
        pick = fallback
        for t in np.arange(0.3, 0.991, 0.01):
            pred = P[:, ci] >= t; tp = (pred & (y == c)).sum()
            if pred.sum() >= 5 and tp / pred.sum() >= target:
                pick = float(t); break
        th.append(round(pick, 2))
    return np.array(th)


def decide(P, classes, th, default):
    di = list(classes).index(default); out = np.full(len(P), default, dtype=object)
    best = np.zeros(len(P))
    for ci, c in enumerate(classes):
        if ci == di: continue
        r = np.where(P[:, ci] >= th[ci], P[:, ci] / th[ci], 0)
        m = r > best; out[m] = c; best[m] = r[m]
    return out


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
        default = 'center' if kind == 'snare' else 'bow'
        uk = np.unique(kits)
        md.append(f'\n## {kind}: {len(rows)} attacks, {len(uk)} kits, 5-fold with kits held out\n')
        md.append('counts: ' + ', '.join(f'{c} {int((y == c).sum())}' for c in names.values()) + '\n')
        P = None
        for tr, te in GroupKFold(5).split(X, y, kits):
            sc, clf = fit(X[tr], y[tr], hidden)
            p = clf.predict_proba(sc.transform(X[te]))
            if P is None: P = np.zeros((len(X), p.shape[1])); classes = clf.classes_
            P[te] = p
        th = thresholds(P, y, classes, default)
        pred = decide(P, classes, th, default)
        sc_ = scores(pred, y, classes)
        md.append(f'\n| stroke | notes | precision | recall | threshold |\n|---|---|---|---|---|\n')
        for ci, c in enumerate(classes):
            md.append(f'| {c} | {sc_[c]["n"]} | {sc_[c]["precision"]:.2f} | {sc_[c]["recall"]:.2f} | {th[ci]} |\n')
        md.append('\nconfusion (rows = true, columns = said): ' + ' / '.join(c for c in classes) + '\n\n')
        for c in classes:
            md.append('    ' + c.ljust(7) + ' ' + ' '.join(str(int(((y == c) & (pred == d)).sum())).rjust(6) for d in classes) + '\n')
        entry = {}
        if kind == 'snare':
            # ghost notes: a plain hit whose level is far under the file's typical snare
            m = y == 'center'; lv = X[m, 46 + 20]; g = vel[m] < 40 / 127
            # careful here too: the loudest threshold whose precision reaches 0.6, at most -6 dB
            best = (-12.0, 0.0, 0.0)
            for th_ in np.arange(-6, -16, -0.5):
                p = lv < th_; tp = (p & g).sum(); pr = tp / max(1, p.sum())
                if pr >= 0.6:
                    best = (float(th_), float(pr), float(tp / max(1, g.sum()))); break
            entry['ghost'] = best[0]
            md.append(f'\nghost notes (velocity < 40): {int(g.sum())} of {int(m.sum())} plain hits; below {best[0]} dB '
                      f'under the typical snare: precision {best[1]:.2f}, recall {best[2]:.2f}\n')
        # final network on every kit
        sc, clf = fit(X, y, hidden, seed=1)
        entry.update({'labels': [str(c) for c in clf.classes_], 'th': [float(v) for v in th], 'default': default,
                      'mean': [round(float(v), 6) for v in sc.mean_], 'scale': [round(float(v), 6) for v in sc.scale_],
                      'W': [np.round(c, 5).tolist() for c in clf.coefs_], 'b': [np.round(c, 5).tolist() for c in clf.intercepts_]})
        model[kind] = entry
    json.dump(model, open(a.out, 'w'), separators=(',', ':'))
    open(a.md, 'w').write(''.join(md))
    print(''.join(md))


if __name__ == '__main__':
    main()
