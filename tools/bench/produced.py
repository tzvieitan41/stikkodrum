"""Produced drums for training songs: drum sounds made here from scratch (drum-machine and sample-like kits:
808/909-style kicks, electronic snares, metallic or noise hi-hats, open hi-hats choked by the pedal, synth toms,
rides and crashes), a "production" on the drum bus (EQ, compression, saturation, a little reverb), and dance and
pop grooves written out note by note (disco with an open hi-hat on every off-beat, pop eighths and sixteenths,
dembow, half-time). Pop songs are mostly made like that, and the hit model had only learned from drummers playing
kits (E-GMD): in a disco song it heard one hi-hat of four, and a mid tom on every electronic kick (December 2026).

Labels are the classes of egmd_fetch.NOTE_CLASS (0 kick, 1 snare, 2 closed hi-hat, 3 open hi-hat, 4 high tom,
5 mid tom, 6 floor tom, 7 ride, 8 crash); the hi-hat pedal's "chick" sounds but gets no label, as in E-GMD.
Nothing here comes from a recording.
"""
import numpy as np
from scipy.signal import butter, lfilter, fftconvolve

SR = 44100


def _bp(x, lo, hi, order=2):
    b, a = butter(order, [max(20, lo) / (SR / 2), min(hi, SR / 2 - 300) / (SR / 2)], 'band'); return lfilter(b, a, x)


def _hp(x, f, order=2):
    b, a = butter(order, min(f, SR / 2 - 300) / (SR / 2), 'high'); return lfilter(b, a, x)


def _lp(x, f, order=2):
    b, a = butter(order, min(f, SR / 2 - 300) / (SR / 2), 'low'); return lfilter(b, a, x)


def _env(n, decay, attack=0.0005):
    t = np.arange(n) / SR
    e = np.exp(-t / max(decay, 1e-4))
    na = max(1, int(attack * SR)); e[:na] *= np.linspace(0, 1, na)
    return e


def _norm(x):
    return x / (np.abs(x).max() + 1e-9)


class Kit:
    """One song's drum kit: every sound made with this song's own settings, a few takes of each (round robin)."""

    def __init__(self, rnd):
        self.rnd = rnd
        self.kind = rnd.choice(['808', '909', 'pop', 'lofi', 'sample'])
        r = rnd.uniform
        k = self.kind
        self.p = dict(
            # kicks: a sine falling from 90-260 Hz to 38-65 Hz, with or without a click and saturation (a clean
            # sine kick is the one most like a tom: the network needs many of them)
            kick_f0=r(90, 180) if k == '808' else r(90, 260), kick_f1=r(38, 65), kick_sweep=r(0.012, 0.06) if k == '808' else r(0.006, 0.04),
            kick_decay=r(0.3, 1.1) if k == '808' else r(0.08, 0.5), kick_click=r(0, 0.5) if rnd.random_sample() < 0.6 else 0.0,
            kick_drive=r(1, 4) if rnd.random_sample() < 0.6 else 0.0,
            sn_f=r(150, 260), sn_tone=r(0.2, 0.8), sn_tone_decay=r(0.03, 0.11), sn_noise_lo=r(1200, 4000), sn_noise_hi=r(7000, 14000),
            sn_decay=r(0.07, 0.25), sn_clap=r(0, 0.7) if rnd.random_sample() < 0.5 else 0.0,
            hat_metal=r(0.2, 1.0) if k in ('808', '909') else r(0, 0.6), hat_f0=r(280, 450), hat_lo=r(5000, 9000), hat_hi=r(11000, 18000),
            hat_closed=r(0.015, 0.07), hat_open=r(0.25, 0.9), choke=r(0.008, 0.03),
            tom_f=[r(170, 260), r(115, 170), r(70, 115)], tom_decay=r(0.18, 0.55), tom_sweep=r(0.02, 0.12), tom_noise=r(0, 0.3),
            ride_decay=r(1.0, 2.5), ride_bright=r(4000, 9000), crash_decay=r(1.2, 3.0), crash_lo=r(2500, 5000),
            pitch=r(0.9, 1.12),
        )
        self.cache = {}

    def _take(self, name, make, n_takes=3):
        if name not in self.cache:
            self.cache[name] = [make(i) for i in range(n_takes)]
        return self.cache[name][self.rnd.randint(len(self.cache[name]))]

    def _metal(self, n, f0, partials=6):
        # 808-style: six square waves at fixed, unrelated ratios
        t = np.arange(n) / SR
        ratios = np.array([1.0, 1.4826, 1.8004, 2.5464, 2.6305, 3.8963]) * (1 + self.rnd.uniform(-0.02, 0.02, 6))
        return sum(np.sign(np.sin(2 * np.pi * f0 * q * t + self.rnd.uniform(0, 6.28))) for q in ratios[:partials]) / partials

    def kick(self):
        p = self.p

        def make(i):
            n = int((p['kick_decay'] * 3 + 0.05) * SR); t = np.arange(n) / SR
            f = p['kick_f1'] + (p['kick_f0'] * p['pitch'] - p['kick_f1']) * np.exp(-t / p['kick_sweep'])
            x = np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(n, p['kick_decay'], 0.0008)
            if p['kick_click'] > 0:
                m = int(0.004 * SR); c = _hp(self.rnd.uniform(-1, 1, m), 1500) * np.linspace(1, 0, m)
                x[:m] += p['kick_click'] * c
            if p['kick_drive'] > 0:
                x = np.tanh(p['kick_drive'] * x) / np.tanh(p['kick_drive'])
            return _norm(x)
        return self._take('kick', make)

    def snare(self):
        p = self.p

        def make(i):
            n = int((p['sn_decay'] * 4 + 0.05) * SR); t = np.arange(n) / SR
            f = p['sn_f'] * p['pitch']
            tone = (np.sin(2 * np.pi * f * t) + 0.6 * np.sin(2 * np.pi * f * 1.62 * t)) * _env(n, p['sn_tone_decay'])
            noise = _bp(self.rnd.uniform(-1, 1, n), p['sn_noise_lo'], p['sn_noise_hi']) * _env(n, p['sn_decay'])
            x = p['sn_tone'] * _norm(tone) + (1 - p['sn_tone'] * 0.5) * _norm(noise)
            if p['sn_clap'] > 0:
                for kk in range(3):
                    s = int(kk * self.rnd.uniform(0.007, 0.011) * SR); m = int(0.012 * SR)
                    x[s:s + m] += p['sn_clap'] * _norm(_bp(self.rnd.uniform(-1, 1, m), 900, 2600))[:max(0, n - s)] * np.exp(-np.arange(m) / SR / 0.004)[:max(0, n - s)]
            return _norm(x)
        return self._take('snare', make)

    def _hat(self, decay):
        p = self.p
        n = int((decay * 4 + 0.02) * SR)
        x = p['hat_metal'] * self._metal(n, p['hat_f0'] * p['pitch']) + (1 - p['hat_metal'] * 0.6) * self.rnd.uniform(-1, 1, n)
        x = _bp(x, p['hat_lo'], p['hat_hi'], 2) if p['hat_hi'] < 17000 else _hp(x, p['hat_lo'], 3)
        return _norm(x * _env(n, decay, 0.0003))

    def hat_closed(self):
        return self._take('hhc', lambda i: self._hat(self.p['hat_closed']))

    def hat_open(self):
        return self._take('hho', lambda i: self._hat(self.p['hat_open']))

    def chick(self):
        return self._take('chick', lambda i: 0.35 * self._hat(0.012))

    def tom(self, which):
        p = self.p

        def make(i):
            n = int((p['tom_decay'] * 3 + 0.05) * SR); t = np.arange(n) / SR
            f0 = p['tom_f'][which] * p['pitch']
            f = f0 * (1 + 0.5 * np.exp(-t / p['tom_sweep']))
            x = np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(n, p['tom_decay'], 0.001)
            if p['tom_noise'] > 0:
                m = int(0.02 * SR); x[:m] += p['tom_noise'] * _bp(self.rnd.uniform(-1, 1, m), 800, 6000) * np.linspace(1, 0, m)
            return _norm(x)
        return self._take(f'tom{which}', make)

    def ride(self):
        p = self.p

        def make(i):
            n = int(p['ride_decay'] * 3 * SR); t = np.arange(n) / SR
            fs = self.rnd.uniform(300, 9000, 24)
            x = sum(np.sin(2 * np.pi * f * t + self.rnd.uniform(0, 6.28)) * np.exp(-t / (p['ride_decay'] * self.rnd.uniform(0.3, 1))) for f in fs) / 6
            x += 0.5 * _hp(self.rnd.uniform(-1, 1, n), p['ride_bright']) * _env(n, p['ride_decay'] * 0.5)
            x[:int(0.003 * SR)] += _hp(self.rnd.uniform(-1, 1, int(0.003 * SR)), 3000)
            return _norm(x * _env(n, p['ride_decay'], 0.0005))
        return self._take('ride', make, 2)

    def crash(self):
        p = self.p

        def make(i):
            n = int(p['crash_decay'] * 3 * SR); t = np.arange(n) / SR
            x = _bp(self.rnd.uniform(-1, 1, n), p['crash_lo'], 16000) + 0.4 * self._metal(n, self.rnd.uniform(400, 700))
            x = _bp(x, p['crash_lo'] * 0.6, 17000)
            return _norm(x * _env(n, p['crash_decay'], 0.002))
        return self._take('crash', make, 2)


def render(events, n, kit, rnd):
    """events: [(time_s, what, velocity 0..1)], what in kick, snare, hhc, hho, chick, t1, t2, ft, ride, crash.
    An open hi-hat stops (choked by the pedal) at the next hi-hat sound. Returns the stereo drum track."""
    L = np.zeros(n); R = np.zeros(n)
    pan = {'kick': 0, 'snare': rnd.uniform(-0.1, 0.1), 'hhc': rnd.uniform(-0.45, -0.1), 'hho': None, 'chick': None,
           't1': rnd.uniform(-0.4, -0.1), 't2': rnd.uniform(0, 0.2), 'ft': rnd.uniform(0.2, 0.5), 'ride': rnd.uniform(0.2, 0.5), 'crash': rnd.uniform(-0.5, 0.5)}
    pan['hho'] = pan['chick'] = pan['hhc']
    gain = {'kick': 1.0, 'snare': rnd.uniform(0.6, 0.9), 'hhc': rnd.uniform(0.25, 0.5), 'hho': rnd.uniform(0.25, 0.5), 'chick': rnd.uniform(0.1, 0.25),
            't1': 0.7, 't2': 0.7, 'ft': 0.75, 'ride': rnd.uniform(0.2, 0.4), 'crash': rnd.uniform(0.3, 0.5)}
    hat_times = sorted(t for t, w, v in events if w in ('hhc', 'hho', 'chick'))
    for t, w, v in events:
        x = {'kick': kit.kick, 'snare': kit.snare, 'hhc': kit.hat_closed, 'hho': kit.hat_open, 'chick': kit.chick,
             't1': lambda: kit.tom(0), 't2': lambda: kit.tom(1), 'ft': lambda: kit.tom(2), 'ride': kit.ride, 'crash': kit.crash}[w]()
        if w == 'hho':   # choked by the next hi-hat sound (the pedal closing it)
            nxt = [h for h in hat_times if h > t + 0.02]
            if nxt:
                k = int((nxt[0] - t) * SR); c = int(kit.p['choke'] * SR)
                if k < len(x):
                    x = x.copy(); x[k:k + c] *= np.linspace(1, 0, len(x[k:k + c])); x[k + c:] = 0
        s = int(round(t * SR)); e = min(n, s + len(x))
        if s < 0 or s >= n: continue
        g = gain[w] * (0.25 + 0.75 * v ** 1.3); p = pan[w]
        L[s:e] += x[:e - s] * g * (1 - p); R[s:e] += x[:e - s] * g * (1 + p)
    return np.stack([L, R], 1)


def bus(d, rnd):
    """A mix engineer's drum bus: EQ (low and high shelf), compression, saturation, sometimes a lo-fi top cut,
    sometimes a short reverb."""
    x = d.copy()
    if rnd.random_sample() < 0.7:     # shelves, by mixing in filtered copies
        x = x + rnd.uniform(-0.4, 0.8) * _lp(x, rnd.uniform(80, 200), 1).astype(x.dtype)
        x = x + rnd.uniform(-0.3, 0.6) * _hp(x, rnd.uniform(5000, 10000), 1).astype(x.dtype)
    if rnd.random_sample() < 0.7:     # compressor: fast attack, the level above the threshold divided by the ratio
        lvl = np.sqrt(_lp(x.mean(1) ** 2, 30, 1).clip(1e-9))
        th = np.percentile(lvl, rnd.uniform(60, 90)); ratio = rnd.uniform(2, 6)
        g = np.where(lvl > th, (th / lvl) ** (1 - 1 / ratio), 1.0)
        x = x * g[:, None]
    if rnd.random_sample() < 0.5:
        drive = rnd.uniform(1.2, 3); x = np.tanh(drive * x / (np.abs(x).max() + 1e-9)) / np.tanh(drive)
    if rnd.random_sample() < 0.15:    # lo-fi
        x = _lp(x.T, rnd.uniform(5000, 9000), 2).T
    if rnd.random_sample() < 0.5:     # a short room or plate
        rt = rnd.uniform(0.2, 1.2); m = int(rt * SR); t = np.arange(m) / SR
        ir = rnd.standard_normal((m, 2)) * np.exp(-6.9 * t / rt)[:, None]; ir = _lp(ir.T, rnd.uniform(4000, 9000), 1).T
        ir *= rnd.uniform(0.05, 0.25) / np.sqrt((ir ** 2).sum(0, keepdims=True) + 1e-12)
        wet = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in range(2)], 1)
        x = x + wet
    return x.astype(np.float32)


CLS = {'kick': 0, 'snare': 1, 'hhc': 2, 'hho': 3, 't1': 4, 't2': 5, 'ft': 6, 'ride': 7, 'crash': 8}   # chick: none

# E-GMD's MIDI notes -> the sound played here (the pedal's chick too; no label for it)
MIDI_SOUND = {36: 'kick', 35: 'kick', 38: 'snare', 40: 'snare', 37: 'snare', 42: 'hhc', 22: 'hhc', 44: 'chick', 46: 'hho', 26: 'hho',
              48: 't1', 50: 't1', 45: 't2', 47: 't2', 43: 'ft', 58: 'ft', 41: 'ft', 51: 'ride', 59: 'ride', 53: 'ride',
              49: 'crash', 55: 'crash', 57: 'crash', 52: 'crash'}


def from_midi(notes, n, rnd):
    """A real drummer's performance (E-GMD's notes) played on a produced kit."""
    kit = Kit(rnd)
    ev = [(t, MIDI_SOUND[m], v / 127) for t, m, v in notes if m in MIDI_SOUND]
    d = bus(render(ev, n, kit, rnd), rnd)
    labels = [[round(t, 4), CLS[w], round(v, 3)] for t, w, v in ev if w in CLS and t < n / SR]
    return d, labels, {'kit': kit.kind}


def groove(dur, rnd):
    """A programmed dance or pop beat, note by note: (events, bpm, style)."""
    style = rnd.choice(['disco', 'disco', 'pop8', 'pop16', 'dembow', 'halftime', 'fourfloor16'])
    bpm = {'disco': rnd.uniform(108, 132), 'pop8': rnd.uniform(80, 130), 'pop16': rnd.uniform(75, 115), 'dembow': rnd.uniform(88, 105),
           'halftime': rnd.uniform(130, 160), 'fourfloor16': rnd.uniform(115, 130)}[style]
    beat = 60 / bpm; s16 = beat / 4; swing = rnd.uniform(0, 0.12) if rnd.random_sample() < 0.25 else 0.0
    jit = rnd.uniform(0, 0.006) if rnd.random_sample() < 0.5 else 0.0
    ev = []

    def add(t, w, v):
        ev.append((t + (rnd.normal(0, jit) if jit else 0), w, float(np.clip(v + rnd.normal(0, 0.06), 0.15, 1))))
    hats_ride = False
    t0 = rnd.uniform(0, 0.5); bar = 0
    while t0 + bar * 4 * beat < dur - 0.3:
        b0 = t0 + bar * 4 * beat
        section = (bar // 8) % 2
        hats_ride = rnd.random_sample() < 0.2 if bar % 8 == 0 else hats_ride
        fill = (bar % 4 == 3) and rnd.random_sample() < 0.45
        if bar % 8 == 0 and (bar > 0 or rnd.random_sample() < 0.5):
            add(b0, 'crash', 0.9)
        for q in range(16):
            t = b0 + q * s16 + (swing * s16 if q % 2 == 1 else 0)
            if fill and q >= 8:
                kind = rnd.choice(['toms', 'snare'], p=[0.7, 0.3])
                if q % (1 if rnd.random_sample() < 0.5 else 2) == 0:
                    if kind == 'toms':
                        add(t, ['t1', 't1', 't2', 't2', 'ft', 'ft', 'ft', 'ft'][q - 8], 0.85)
                    else:
                        add(t, 'snare', 0.5 + 0.05 * (q - 8))
                if kind == 'snare' and q in (8, 12): add(t, 'kick', 0.8)   # under a tom fill: no kick (they hid each other)
                continue
            # kick
            kick = {'disco': q % 4 == 0, 'fourfloor16': q % 4 == 0, 'dembow': q % 4 == 0,
                    'pop8': q in (0, 8) or (q in (6, 10, 14) and rnd.random_sample() < 0.35),
                    'pop16': q in (0, 8) or (q in (3, 6, 10, 11, 14) and rnd.random_sample() < 0.3),
                    'halftime': q == 0 or (q in (3, 6, 10, 11) and rnd.random_sample() < 0.35)}[style]
            if kick: add(t, 'kick', 0.95)
            # snare (or a clap-like snare)
            sn = {'halftime': q == 8, 'dembow': q in (3, 6, 11, 14)}.get(style, q in (4, 12))
            if sn: add(t, 'snare', 0.9)
            elif style in ('pop16', 'halftime') and q in (7, 15) and rnd.random_sample() < 0.15: add(t, 'snare', 0.3)   # ghost
            # hi-hats or ride
            if hats_ride:
                if q % 2 == 0: add(t, 'ride', 0.7 if q % 4 == 0 else 0.55)
                continue
            if style == 'disco':
                if q % 4 == 2: add(t, 'hho', 0.8)
                elif q % 4 == 0: add(t, 'chick', 0.6)
                elif section and rnd.random_sample() < 0.5: add(t, 'hhc', 0.4)
            elif style == 'fourfloor16':
                if q % 4 == 2: add(t, 'hho' if rnd.random_sample() < 0.6 else 'hhc', 0.8)
                else: add(t, 'hhc', 0.65 if q % 2 == 0 else 0.45)
            elif style in ('pop8', 'dembow'):
                if q % 2 == 0:
                    add(t, 'hho' if (q == 14 and rnd.random_sample() < 0.35) else 'hhc', 0.75 if q % 4 == 0 else 0.55)
            else:   # sixteenths, now and then two thirty-seconds
                add(t, 'hhc', 0.7 if q % 4 == 0 else (0.55 if q % 2 == 0 else 0.4))
                if style == 'halftime' and rnd.random_sample() < 0.08: add(t + s16 / 2, 'hhc', 0.35)
        bar += 1
    ev = [e for e in ev if 0 <= e[0] < dur]
    ev.sort(key=lambda e: e[0])
    return ev, bpm, style


def dance(n, rnd):
    """A programmed beat on a produced kit: the drum track, labels, info."""
    ev, bpm, style = groove(n / SR, rnd)
    kit = Kit(rnd)
    d = bus(render(ev, n, kit, rnd), rnd)
    labels = [[round(t, 4), CLS[w], round(v, 3)] for t, w, v in ev if w in CLS]
    return d, labels, {'kit': kit.kind, 'style': style, 'bpm': round(bpm, 1)}


def master(mix, rnd):
    """The whole song made loud, as released pop is: a compressor and a soft clipper."""
    x = mix / (np.abs(mix).max() + 1e-9)
    lvl = np.sqrt(_lp(x.mean(1) ** 2, 20, 1).clip(1e-9))
    th = np.percentile(lvl, rnd.uniform(40, 80)); ratio = rnd.uniform(2, 4)
    x = x * np.where(lvl > th, (th / lvl) ** (1 - 1 / ratio), 1.0)[:, None]
    drive = rnd.uniform(1.0, 2.5)
    return (np.tanh(drive * x / (np.abs(x).max() + 1e-9)) / np.tanh(drive)).astype(np.float32)
