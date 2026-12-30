"""E-GMD's performances played on recorded acoustic kits (packs made by kitpack.py, branch train-kits).

For the hit model to hear more than E-GMD's own 43 kits: every song gets a kit (sometimes put together from two or three),
its own balance (the hi-hat from loud to very quiet, as in real mixes), tuning, stroke dynamics and drum bus.
TEST_KITS are never used in training songs: they measure how the model does on kits it has not heard."""
import json, os
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
import produced
SR = 44100
TEST_KITS = ['drs', 'virtuosity']
CLS = produced.CLS
_cache = {}


def pack(folder, name):
    if name not in _cache:
        x, sr = sf.read(os.path.join(folder, name + '.ogg'), dtype='float32', always_2d=True); assert sr == SR
        _cache[name] = (x, json.load(open(os.path.join(folder, name + '.json')))['pieces'])
    return _cache[name]


def peak(x, f, db, q):
    """a parametric EQ band"""
    from scipy.signal import lfilter
    A = 10 ** (db / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); b = [1 + al * A, -2 * np.cos(w), 1 - al * A]; a = [1 + al / A, -2 * np.cos(w), 1 - al / A]
    return lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0).astype(np.float32)


def available(folder, split):
    names = sorted(f[:-4] for f in os.listdir(folder) if f.endswith('.ogg'))
    return [n for n in names if (n in TEST_KITS) == (split != 'train')]


class Kit:
    """One song's kit. What a pack lacks comes from another one."""

    def __init__(self, folder, names, rnd, vary=False):
        self.rnd = rnd; r = rnd.uniform
        main = names[rnd.randint(len(names))]; self.src = {}
        groups = [['kick'], ['snare'], ['hhc', 'hho', 'chick'], ['t1', 't2', 'ft'], ['ride', 'bell'], ['crash']]; mix = rnd.random_sample() < 0.35
        for g in groups:
            n = names[rnd.randint(len(names))] if mix and rnd.random_sample() < 0.5 else main
            for p in g:
                have = [n] + [q for q in rnd.permutation(names) if q != n]; self.src[p] = next((q for q in have if pack(folder, q)[1].get(p)), None)
        self.src['hhh'] = next((n for n in [self.src['hho']] + names if n and pack(folder, n)[1].get('hhh')), None)     # recorded half-open strokes (no random number: older songs stay the same)
        self.folder = folder; self.name = main + ('+' if mix else '')
        # balance, dB from the pack's own (there a hi-hat is 8 to 15 dB below the snare): the hi-hat is where mixes differ most
        self.bal = dict(kick=r(-2, 3), snare=r(-4, 3), t1=r(-4, 3), t2=r(-4, 3), ft=r(-4, 3), ride=r(-6, 6), crash=r(-6, 6)); self.bal['hhc'] = r(-10, 7); self.bal['hho'] = self.bal['hhc'] + r(-3, 2)
        self.bal['chick'] = self.bal['hhc'] + r(-6, 0); self.bal['bell'] = self.bal['ride']
        self.tune = {p: 2 ** (r(-s, s) / 12) for p, s in dict(kick=2, snare=2, t1=2, t2=2, ft=2, hhc=1, ride=1, crash=1).items()}
        self.tune['hho'] = self.tune['chick'] = self.tune['hhc']; self.tune['bell'] = self.tune['ride']
        self.tune['hhh'] = self.tune['hho']; self.bal['hhh'] = self.bal['hho']
        self.range = {p: r(10, 26) for p in self.src if p != 'hhh'}; self.range['hhh'] = self.range['hho']          # dB between the softest and the hardest stroke
        self.takes, self.last = {}, {}; self.vary = {}
        self.wash = None
        if vary:   # other kits out of these: every drum tuned further, with its own EQ and its own ring
            for p, s in dict(kick=4, snare=4, t1=4, t2=4, ft=4, hhc=3, ride=3, crash=3).items(): self.tune[p] = 2 ** (r(-s, s) / 12)
            self.tune['hho'] = self.tune['chick'] = self.tune['hhc']; self.tune['bell'] = self.tune['ride']
            self.tune['hhh'] = self.tune['hho']
            for g in (['kick'], ['snare'], ['hhc', 'hho', 'hhh', 'chick'], ['t1', 't2', 'ft'], ['ride', 'bell'], ['crash']):
                lo, hi = dict(kick=(45, 5000), snare=(120, 8000), hhc=(500, 12000), t1=(70, 4000), ride=(400, 12000), crash=(400, 12000))[g[0]]
                eq = [(float(np.exp(r(np.log(lo), np.log(hi)))), r(-10, 8), r(.5, 2.5)) for _ in range(rnd.randint(1, 4))]; ring = np.exp(r(-1.2, .3)) if rnd.random_sample() < .6 else 1.0
                for p in g: self.vary[p] = (eq, ring)

    def half(self, v):
        """a stroke on a half-open hi-hat: a recorded one, or the open one dying sooner because the cymbals rub, with some of the closed attack"""
        if self.wash['real'] and self.src['hhh']: o = self.stroke('hhh', v); return None if o is None else o * np.float32(10 ** (self.wash['db'] / 20))
        o = self.stroke('hho', v)
        if o is None: return None
        w = self.wash; m = np.arange(len(o)) / SR; o = peak(o * np.exp(-m / (w['tau'] * self.rnd.uniform(.8, 1.25)))[:, None].astype(np.float32), *w['air']); c = self.stroke('hhc', v)
        if c is not None: k = min(len(o), len(c)); o[:k] += c[:k] * np.float32(w['tick'])
        return o * np.float32(10 ** (w['db'] / 20))

    def stroke(self, p, v):
        if self.src[p] is None: return None
        x, idx = pack(self.folder, self.src[p]); T = idx[p]; k = len(T)
        # soft strokes come from soft recordings; near ones take turns, so two in a row are not the same
        i = int(np.clip(round(v * (k - 1) + self.rnd.normal(0, 0.05 * k + 0.6)), 0, k - 1))
        if i == self.last.get(p) and k > 1: i = i + 1 if i + 1 < k else i - 1
        self.last[p] = i; t = T[i]
        if (p, i) not in self.takes:
            y = x[t['at']:t['at'] + t['n']]; f = self.tune[p]
            if abs(f - 1) > 0.005: up = 200; y = resample_poly(y, up, max(1, int(round(up * f))), axis=0).astype(np.float32)
            if p in self.vary:
                eq, ring = self.vary[p]; e0 = float((y[:2205] ** 2).mean()) + 1e-12
                for q in eq: y = peak(y, *q)
                if ring < 1: m = np.arange(len(y)) / SR; y = y * np.exp(-np.maximum(0, m - .02) * (1 / ring - 1) / .12)[:, None].astype(np.float32)     # drier
                y = y * np.float32(np.sqrt(e0 / (float((y[:2205] ** 2).mean()) + 1e-12)))
            self.takes[(p, i)] = y
        want = T[-1]['db'] - (1 - v) * self.range[p] + self.bal[p] + self.rnd.normal(0, 0.7)
        return self.takes[(p, i)] * 10 ** ((want - t['db']) / 20)


def render(events, n, kit, rnd):
    out = np.zeros((n, 2), np.float32); hats = np.array(sorted(t for t, w, v in events if w in ('hhc', 'hho', 'hhw', 'chick'))); shut = np.array(sorted(t for t, w, v in events if w in ('hhc', 'chick'))); choke = int(rnd.uniform(.01, .03) * SR)
    for t, w, v in events:
        p = 'bell' if w == 'ride' and v > 0.85 and rnd.random_sample() < 0.3 and kit.src['bell'] else w
        x = (kit.half if p == 'hhw' else lambda u: kit.stroke(p, u))(float(np.clip(v, 0.02, 1)))
        if x is None: continue
        if w in ('hho', 'hhc', 'hhw'):     # the next hi-hat sound cuts it; open ones ring on into each other until the hi-hat closes
            cut = hats if w == 'hhc' or not kit.wash else shut; j = np.searchsorted(cut, t + 0.02)
            if j < len(cut):
                k = int((cut[j] - t) * SR)
                if k < len(x): x = x[:k + choke].copy(); m = len(x) - k; x[k:] *= np.linspace(1, 0, m)[:, None]
        s = int(round((t - .0015) * SR)); a = max(0, -s); s = max(0, s); e = min(n, s + len(x) - a)
        if e > s: out[s:e] += x[a:a + e - s]
    return out


def linear(dur, rnd):
    """an exercise or a chop: a short row of single strokes round the kit, one at a time or with the foot between the hands, again and again,
    slow at first and fast later (or the other way), the way drummers film themselves"""
    r = rnd.uniform; T = ['kick', 'snare', 't1', 't2', 'ft', 'hhc', 'hho', 'crash']; W = np.array([.26, .2, .16, .1, .17, .07, .01, .03]) * np.exp(rnd.normal(0, .5, 8)); W /= W.sum()
    row = [T[rnd.choice(8, p=W)] for _ in range(rnd.choice([6, 8, 12, 16]))]; ghost = rnd.random_sample() < .4; vel = [r(.15, .35) if ghost and w == 'snare' and rnd.random_sample() < .5 else r(.55, 1) for w in row]
    hat = rnd.random_sample() < .25; steps = [r(.11, .2), r(.2, .6)]; steps = steps if rnd.random_sample() < .5 else steps[::-1]; at = r(.25, .75) * dur; t = r(.02, .4); k = 0; ev = []
    if rnd.random_sample() < .4: steps = [steps[0]] * 2
    while t < dur - .1:
        w = row[k % len(row)]; ev.append((max(0, t + rnd.normal(0, .005)), w, float(np.clip(vel[k % len(row)] * r(.85, 1.1), .1, 1))))
        if hat and k % 4 == 0: ev.append((max(0, t + rnd.normal(0, .004)), 'chick', .5))
        t += steps[0] if t < at else steps[1]; k += 1
        if k % len(row) == 0 and rnd.random_sample() < .08: t += r(.3, 1.2)
    return ev


def dress(ev, dur, bpm, rnd, crash=0, toms=0):
    """crashes where songs have them (the first beat of a bar, most of all every fourth; sometimes the time is kept on one), and the time kept on the floor tom"""
    r = rnd.uniform; bar = 240 / max(50, min(220, bpm)); keep = ('hhc', 'hho', 'hhw', 'ride'); ev = list(ev)
    if rnd.random_sample() < crash:
        p = r(.05, .4); foot = rnd.random_sample() < .8
        for b in range(int(dur / bar) + 1):
            t = b * bar
            if t > dur - .1 or rnd.random_sample() > (max(p, .8) if b % 4 == 0 else p): continue
            near = [e for e in ev if abs(e[0] - t) < .07]; t1 = near[0][0] if near else t; ev = [e for e in ev if not (abs(e[0] - t) < .07 and e[1] in keep)]; ev.append((t1, 'crash', r(.7, 1)))
            if foot and not any(e[1] in ('kick', 'snare') for e in near): ev.append((t1, 'kick', r(.6, 1)))
        if rnd.random_sample() < .3:
            l = r(.15, .45) * dur; a = r(0, dur - l); q = bar / 4
            ev = [(t, 'crash', min(1, v * r(.8, 1.1))) if a <= t < a + l and w in keep and abs(t / q - round(t / q)) * q < .06 else (t, w, v) for t, w, v in ev if not (a <= t < a + l and w in keep and abs(t / q - round(t / q)) * q >= .06)]
    if rnd.random_sample() < toms:
        l = r(.25, .7) * dur; a = r(0, dur - l); to = 'ft' if rnd.random_sample() < .75 else 't2'; ev = [(t, to if a <= t < a + l and w in keep else w, v) for t, w, v in ev]
    return ev


def play(notes, n, rnd, folder, split, fills=None, vary=False, wash=0, switch=0, bpm=120, extra=None):
    """(drums, labels, what it is). notes: E-GMD's (t, note, velocity); fills: other performances' notes with their lengths,
    [(notes, seconds)], put in place of a piece of the groove."""
    ev = [(t, produced.MIDI_SOUND[m], v / 127) for t, m, v in notes if m in produced.MIDI_SOUND]; dur = n / SR; at = []
    for fn, fd in fills or []:
        t0 = rnd.uniform(.2, .9) * max(0.1, dur - fd)
        ev = [e for e in ev if not t0 <= e[0] < t0 + fd] + [(t + t0, produced.MIDI_SOUND[m], v / 127) for t, m, v in fn if m in produced.MIDI_SOUND and t < fd]; at.append(round(t0, 2))
    # own random stream, so that songs made without it stay the same
    wr = np.random.RandomState(int(sum(t for t, m, v in notes) * 1000) % (2 ** 31)); u = wr.uniform; washed = None
    if wr.random_sample() < wash:       # time kept on a half-open hi-hat, all through or in one long part; sometimes in place of the ride
        l = dur if wr.random_sample() < .5 else u(.35, .7) * dur; a = wr.random_sample() * (dur - l); b = a + l; ride = wr.random_sample() < .5; washed = [round(a, 1), round(b, 1)]
        ev = [(t, 'hhw' if a <= t < b and (w in ('hhc', 'hho') or (ride and w == 'ride')) else w, v) for t, w, v in ev if not (w == 'chick' and a <= t < b)]
    if switch and wr.random_sample() < switch:     # in one long part the right hand moves to the other cymbal, as between a verse and a chorus
        l = u(.3, .65) * dur; a = wr.random_sample() * (dur - l); b = a + l; H = ('hhc', 'hho', 'hhw'); hat = sum(w in H for t, w, v in ev) >= sum(w == 'ride' for t, w, v in ev); foot = wr.random_sample() < .4; into = 'hhw' if wash and wr.random_sample() < .4 else 'hhc'
        o = []
        for t, w, v in ev:
            if not a <= t < b: o.append((t, w, v)); continue
            if hat and w in H: w = 'ride'
            elif not hat and w == 'ride': w = into
            elif not hat and w == 'chick': continue
            o.append((t, w, v))
            if hat and foot and w == 'snare' and v > .35 and not any(abs(t - x) < .05 and y == 'chick' for x, y, _ in ev): o.append((t + float(wr.normal(0, .004)), 'chick', .5))
        ev = o; washed = [washed, round(a, 1), round(b, 1), 'to the ride' if hat else 'to the hi-hat']
    if extra:       # its own random stream again
        xr = np.random.RandomState((int(sum(t for t, m, v in notes) * 1000) + 77) % (2 ** 31))
        if xr.random_sample() < extra.get('linear', 0): ev = linear(dur, xr); washed = [washed, 'linear']; bpm = 100
        else: ev = dress(ev, dur, bpm, xr, extra.get('crash', 0), extra.get('toms', 0))
    ev = sorted(e for e in ev if e[0] < dur); kit = Kit(folder, available(folder, split), rnd, vary)
    # the half-open hi-hat of this song: how long it washes, how much of the closed attack is in it, how bright and how loud
    if wash: kit.wash = dict(tau=float(np.exp(u(np.log(.12), np.log(1.1)))), tick=u(0, .8), real=wr.random_sample() < .5, air=(float(np.exp(u(np.log(4000), np.log(10000)))), u(-4, 7), u(.5, 1.2)), db=u(-1, 6))
    d = render(ev, n, kit, rnd)
    if rnd.random_sample() < 0.8: d = produced.bus(d, rnd)
    labels = [[round(t, 4), CLS['hho' if w == 'hhw' else w], round(v, 3)] for t, w, v in ev if (w in CLS and kit.src[w]) or (w == 'hhw' and kit.src['hho'])]
    return d.astype(np.float32), labels, dict(kit=kit.name, hat=round(kit.bal['hhc'], 1), fills=at, wash=washed)
