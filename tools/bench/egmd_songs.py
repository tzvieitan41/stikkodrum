"""Song-like test material: real human drumming from E-GMD (Google, CC BY 4.0) with an accompaniment
generated here (bass, chords, plucked guitar, a singing-like voice), mixed at random levels, so the app's
whole path (drum separation, then hit detection) can be measured the way users meet it.

Usage: python3 egmd_songs.py OUT_DIR --split test --n 60 --seed 3 [--max-dur 30] [--perc 0.5] [--live 0.4] [--fills 0.6] [--room 0.4]
       [--produced 0.4] [--dance 0.4]   (drums made here, as in produced pop: produced.py)
Writes NAME.wav (44.1 kHz stereo, 16-bit) and NAME.json (labels as in egmd_fetch.py, plus the mix settings).
Nothing here comes from a copyrighted recording; the accompaniment is synthesised from scratch.
"""
import argparse, csv, io, json, os, random, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import lfilter, butter, resample_poly, fftconvolve

sys.path.insert(0, os.path.dirname(__file__))
from egmd_fetch import open_archive, read_midi_notes, NOTE_CLASS, audio_onsets, best_shift
from crowd import live as concert
from produced import dance, from_midi, master
import sampled

SR = 44100


def load_wav(raw):
    sr, x = wavfile.read(io.BytesIO(raw))
    if x.dtype == np.int16:
        x = x.astype(np.float32) / 32768
    elif x.dtype == np.int32:
        x = x.astype(np.float32) / 2147483648
    else:
        x = x.astype(np.float32)
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    if sr != SR:
        x = resample_poly(x, SR, sr, axis=0).astype(np.float32)
    return x[:, :2]


def env_adsr(n, a, d, s, r, sr=SR):
    e = np.full(n, s, np.float32)
    na, nd, nr = int(a * sr), int(d * sr), int(r * sr)
    na = min(na, n); e[:na] = np.linspace(0, 1, na, endpoint=False)
    nd = min(nd, n - na); e[na:na + nd] = np.linspace(1, s, nd, endpoint=False)
    if nr and n > nr:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def saw(f, n, rnd, harm=12):
    t = np.arange(n) / SR
    ph = rnd.random() * 6.28
    return sum(np.sin(2 * np.pi * f * k * t + ph * k) / k for k in range(1, harm + 1) if f * k < 9000)


def karplus(f, n, rnd, damp=0.996):
    p = max(2, int(SR / f)); buf = rnd.uniform(-1, 1, p).astype(np.float32)
    out = np.zeros(n, np.float32)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = damp * 0.5 * (buf[i % p] + buf[(i + 1) % p])
    return out


def voice(f0, n, rnd, vowel):
    """Singing-like tone: buzzy source with vibrato through three vowel formants."""
    t = np.arange(n) / SR
    vib = 1 + 0.012 * np.sin(2 * np.pi * (5 + rnd.random()) * t) * np.minimum(1, t / 0.3)
    ph = 2 * np.pi * np.cumsum(f0 * vib) / SR
    src = sum(np.sin(k * ph) / k for k in range(1, 30) if f0 * k < 8000)
    y = np.zeros(n)
    for fc, bw in vowel:
        b, a = butter(2, [max(50, fc - bw) / (SR / 2), min(SR / 2 - 100, fc + bw) / (SR / 2)], 'band')
        y += lfilter(b, a, src)
    return y * env_adsr(n, 0.04, 0.1, 0.8, 0.08)


VOWELS = [[(700, 130), (1220, 150), (2600, 200)], [(300, 80), (2300, 200), (3000, 250)],
          [(500, 100), (900, 120), (2400, 200)], [(400, 90), (2000, 180), (2550, 200)]]


def accompaniment(n, bpm, rnd):
    """Bass, chords, plucked guitar and voice in one key; each part present or not at random."""
    beat = 60 / max(60, min(200, bpm))
    root = 40 + rnd.randint(0, 11)                      # MIDI note of the key
    prog = [[0, 4, 7], [5, 9, 12], [7, 11, 14], [9, 12, 16]]; rnd.shuffle(prog)
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    L = np.zeros(n, np.float32); R = np.zeros(n, np.float32)
    def add(sig, start, pan, gain):
        s = int(start * SR); e = min(n, s + len(sig))
        if s >= n or e <= s:
            return
        L[s:e] += sig[:e - s] * gain * (1 - pan); R[s:e] += sig[:e - s] * gain * (1 + pan)
    parts = {k: bool(rnd.random() < p) for k, p in [('bass', 0.9), ('pad', 0.7), ('pluck', 0.6), ('voice', 0.7)]}
    t, bar = 0.0, 0
    while t < n / SR:
        ch = prog[bar % 4]
        if parts['bass']:
            step = beat / 2 if rnd.random() < 0.5 else beat          # eighths or quarters
            for q in range(int(round(4 * beat / step))):
                m = root - 12 + ch[0] + (12 if rnd.random() < 0.15 else 0)
                k = int(step * 0.9 * SR)
                add(saw(hz(m), k, rnd, 8) * env_adsr(k, 0.005, 0.08, 0.7, 0.03), t + q * step, 0, 0.35)
        if parts['pad']:
            k = int(4 * beat * SR)
            sig = sum(saw(hz(root + 12 + c), k, rnd, 5) for c in ch) * env_adsr(k, 0.25, 0.5, 0.6, 0.3)
            add(sig, t, rnd.uniform(-0.4, 0.4), 0.07)
        if parts['pluck']:
            for q in range(8):
                if rnd.random() < 0.75:
                    m = root + 12 + ch[q % 3] + (12 if q % 4 == 3 else 0)
                    k = int(beat * 0.9 * SR)
                    add(karplus(hz(m), k, rnd) * 0.5, t + q * beat / 2, rnd.uniform(-0.6, 0.6), 0.5)
        if parts['voice'] and rnd.random() < 0.8:
            q = 0.0
            while q < 4 * beat - 0.2:
                d = beat * [0.5, 1, 1, 1.5, 2][rnd.randint(0, 5)]
                m = root + 12 + [0, 2, 4, 5, 7, 9, 12][rnd.randint(0, 7)]
                k = int(min(d, 4 * beat - q) * SR)
                add(voice(hz(m), k, rnd, VOWELS[rnd.randint(0, len(VOWELS))]), t + q, 0, 0.12)
                q += d + (beat * 0.5 if rnd.random() < 0.2 else 0)
        t += 4 * beat; bar += 1
    return np.stack([L, R], 1), parts


def _burst(n, rnd, lo, hi, decay, order=2):
    """Band-passed noise with an exponential decay (the body of claps, shakers and jingles)."""
    x = rnd.uniform(-1, 1, n)
    b, a = butter(order, [lo / (SR / 2), min(hi, SR / 2 - 200) / (SR / 2)], 'band')
    return lfilter(b, a, x) * np.exp(-np.arange(n) / SR / decay)


def clap(rnd):
    """Hand clap: three or four quick bursts, then a short tail."""
    n = int(0.22 * SR); y = np.zeros(n)
    for k in range(rnd.randint(3, 5)):
        s = int(k * rnd.uniform(0.007, 0.011) * SR); m = int(0.012 * SR)
        y[s:s + m] += _burst(m, rnd, 900, 2600, 0.004)[:n - s]
    s = int(0.03 * SR); y[s:] += 0.6 * _burst(n - s, rnd, 800, 2400, 0.06)
    return y


def tambourine(rnd):
    """Jingles: bright noise plus a few ringing metal resonances."""
    n = int(0.25 * SR); t = np.arange(n) / SR
    y = _burst(n, rnd, 5500, 11000, 0.07)
    for f in rnd.uniform(5000, 10500, 4):
        y += 0.25 * np.sin(2 * np.pi * f * t + rnd.uniform(0, 6.28)) * np.exp(-t / rnd.uniform(0.05, 0.12))
    return y


def shaker(rnd, accent):
    n = int(0.08 * SR)
    return _burst(n, rnd, 3500, 10000, 0.025 if accent else 0.015) * (1 if accent else 0.55)


def percussion(n, bpm, rnd, labels):
    """Claps, tambourine and/or shaker on the groove's own grid. Not drums: they get no label, so the model
    learns to leave them out (real songs, especially Israeli and Mediterranean pop, are full of them)."""
    beat = 60 / max(60, min(200, bpm)); eighth = beat / 2
    ts = np.array([l[0] for l in labels]) if labels else np.zeros(1)
    # phase of the eighth-note grid that the played notes sit on
    best, ph0 = -1, 0.0
    for ph in np.linspace(0, eighth, 24, endpoint=False):
        r = np.abs(((ts - ph + eighth / 2) % eighth) - eighth / 2); sc = int((r < 0.02).sum())
        if sc > best: best, ph0 = sc, ph
    kicks = [l[0] for l in labels if l[1] == 0]
    down = ph0
    if kicks:   # the bar starts where kicks fall most often (beat 1)
        cnt = [sum(1 for k in kicks if abs(((k - (ph0 + q * beat)) % (4 * beat))) < 0.03 or abs(((k - (ph0 + q * beat)) % (4 * beat)) - 4 * beat) < 0.03) for q in range(4)]
        down = ph0 + int(np.argmax(cnt)) * beat
    L = np.zeros(n); R = np.zeros(n)
    def add(sig, start, pan, gain):
        start += rnd.normal(0, 0.004)   # played by a person, not a machine
        s = int(start * SR); e = min(n, s + len(sig))
        if s < 0 or s >= n or e <= s: return
        L[s:e] += sig[:e - s] * gain * (1 - pan); R[s:e] += sig[:e - s] * gain * (1 + pan)
    kinds = [k for k, p in [('clap', 0.55), ('tamb', 0.45), ('shaker', 0.45)] if rnd.random() < p] or ['clap']
    clap_on = [1, 3] if rnd.random() < 0.7 else [1.5, 3.5]            # backbeat (with the snare) or off-beats
    tamb_step = [eighth, beat, 2 * beat][rnd.randint(0, 3)]
    t = down - 4 * beat * np.ceil(down / (4 * beat))
    while t < n / SR:
        if 'clap' in kinds:
            for q in clap_on: add(clap(rnd), t + q * beat, rnd.uniform(-0.3, 0.3), 1.0)
        if 'tamb' in kinds:
            q = 0.0
            while q < 4 * beat - 1e-6: add(tambourine(rnd), t + q, 0.5, 0.8); q += tamb_step
        if 'shaker' in kinds:
            for q in range(16): add(shaker(rnd, q % 2 == 0), t + q * beat / 4, -0.5, 0.6)
        t += 4 * beat
    return np.stack([L, R], 1), kinds


def room(mix, rnd):
    """The song as a phone hears it from a speaker across a room ("listen to a song"): a small speaker (no deep
    bass, no top, a little distortion), the room (early reflections and a reverberant tail), the phone's microphone
    (a little low cut, background noise). Mono, as phones record. The direct sound arrives first: labels stay."""
    x = mix.mean(1) if mix.ndim == 2 else mix
    x = x / (np.abs(x).max() + 1e-9)
    hp, lp = float(rnd.uniform(90, 220)), float(rnd.uniform(7000, 15000))
    b, a = butter(2, hp / (SR / 2), 'high'); x = lfilter(b, a, x)
    b, a = butter(2, lp / (SR / 2), 'low'); x = lfilter(b, a, x)
    drive = float(rnd.uniform(1, 2.5)); x = np.tanh(drive * x) / np.tanh(drive)
    rt60, drr = float(rnd.uniform(0.2, 0.8)), float(rnd.uniform(-3, 8))
    n = int(1.2 * rt60 * SR); t = np.arange(n) / SR
    tail = rnd.standard_normal(n) * np.exp(-6.9 * t / rt60); tail[:int(0.005 * SR)] = 0
    b, a = butter(1, 5000 / (SR / 2), 'low'); tail = lfilter(b, a, tail)       # the air takes the top off the echo
    for _ in range(rnd.randint(4, 9)):                                           # walls, floor, table
        tail[int(rnd.uniform(0.003, 0.03) * SR)] += float(rnd.uniform(0.15, 0.5)) * rnd.choice([-1, 1]) * np.sqrt((tail ** 2).sum() / 50 + 1e-12) * 7
    tail *= np.sqrt(10 ** (-drr / 10) / ((tail ** 2).sum() + 1e-12))
    ir = tail; ir[0] = 1.0
    y = fftconvolve(x, ir)[:len(x)]
    b, a = butter(1, 60 / (SR / 2), 'high'); y = lfilter(b, a, y)
    snr = float(rnd.uniform(22, 45))
    pink = lfilter([0.049922035, -0.095993537, 0.050612699, -0.004408786], [1, -2.494956002, 2.017265875, -0.522189400], rnd.standard_normal(len(y)))
    y = y + pink * np.sqrt((y ** 2).mean() / ((pink ** 2).mean() + 1e-12) * 10 ** (-snr / 10))
    y = y.astype(np.float32)
    return np.stack([y, y], 1), {'speakerLowCut': round(hp), 'speakerTopCut': round(lp), 'drive': round(drive, 2), 'rt60': round(rt60, 2),
                                 'directToEcho': round(drr, 1), 'snr': round(snr, 1)}


def stage(d, band, rnd):
    """A show filmed on a phone: the drums in the room, near or far, the band over the loudspeakers, and what a phone's
    microphone and its automatic level make of it (the lows gone, a hump in the middle, the highs down, everything
    pulled up between the loud hits, a little distortion). Mono. The direct sound arrives first: labels stay."""
    mono = lambda x: x.mean(1) if x.ndim == 2 else x
    U = lambda a, b: float(rnd.uniform(a, b))
    def hall(x, rt60, drr, top):
        n = int(1.1 * rt60 * SR); t = np.arange(n) / SR; ir = rnd.standard_normal(n) * np.exp(-6.9 * t / rt60); ir[:int(0.004 * SR)] = 0
        b, a = butter(1, top / (SR / 2), 'low'); ir = lfilter(b, a, ir); e = np.sqrt((ir ** 2).sum())
        for _ in range(rnd.randint(4, 10)): ir[int(U(0.002, 0.04) * SR)] += U(0.1, 0.35) * rnd.choice([-1, 1]) * e
        ir *= np.sqrt(10 ** (-drr / 10) / ((ir ** 2).sum() + 1e-12)); ir[0] = 1.0
        return fftconvolve(x, ir)[:len(x)]
    def bell(x, f, g, q):
        A = 10 ** (g / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); c = np.cos(w)
        return lfilter(np.array([1 + al * A, -2 * c, 1 - al * A]) / (1 + al / A), np.array([1 + al / A, -2 * c, 1 - al / A]) / (1 + al / A), x)
    rms = lambda x: float(np.sqrt((x ** 2).mean()) + 1e-9)
    d, band = mono(d), mono(band); rt = U(0.3, 1.3); near = U(-4, 12); far = U(-9, 3); lev = U(0.5, 2.6)
    b, a = butter(2, [U(50, 110) / (SR / 2), U(8000, 15000) / (SR / 2)], 'band'); pa = lfilter(b, a, band)
    x = hall(d / rms(d), rt, near, U(4000, 9000)) + lev * hall(pa / rms(pa), rt * U(1, 1.5), far, U(3000, 7000))
    cut = U(50, 260); b, a = butter(rnd.randint(1, 3), cut / (SR / 2), 'high'); x = lfilter(b, a, x)
    for f, g, q in ((U(250, 900), U(-4, 10), U(.5, 1.2)), (U(1000, 3500), U(-6, 10), U(.5, 1.5)), (U(4000, 9000), U(-10, 7), U(.5, 1.2))): x = bell(x, f, g, q)
    air = U(-16, 3); b, a = butter(1, U(6000, 11000) / (SR / 2), 'low'); lo = lfilter(b, a, x); x = lo + (x - lo) * 10 ** (air / 20)
    x = x / (np.percentile(np.abs(x), 99.8) + 1e-9)
    # the automatic level: fast down, slow up, worked out every 1.5 ms
    H = 64; m = len(x) // H + 1; p = np.sqrt((np.pad(x, (0, m * H - len(x))).reshape(m, H) ** 2).mean(1)); up = np.exp(-H / SR / U(0.06, 0.4)); env = np.empty(m); e = 0.0
    for i in range(m): e = max(p[i], e * up); env[i] = e
    th, ratio = 10 ** (U(-30, -8) / 20), U(2, 9); g = np.minimum(1, (np.maximum(env, 1e-6) / th) ** (1 / ratio - 1)); x = x * np.interp(np.arange(len(x)), np.arange(m) * H + H / 2, g)
    x = x / (np.percentile(np.abs(x), 99.9) + 1e-9); dr = U(0.6, 2.2); x = np.tanh(dr * x) / np.tanh(dr)
    top = U(12500, 18000); b, a = butter(6, top / (SR / 2), 'low'); x = lfilter(b, a, x)
    snr = U(24, 48); pink = lfilter([0.049922035, -0.095993537, 0.050612699, -0.004408786], [1, -2.494956002, 2.017265875, -0.522189400], rnd.standard_normal(len(x)))
    x = (x + pink * rms(x) / rms(pink) * 10 ** (-snr / 20)).astype(np.float32)
    return np.stack([x, x], 1), {'rt60': round(rt, 2), 'drums': round(near, 1), 'band': round(far, 1), 'level': round(lev, 2), 'lowCut': round(cut), 'air': round(air, 1), 'top': round(top)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out'); ap.add_argument('--split', default='test'); ap.add_argument('--n', type=int, default=60)
    ap.add_argument('--seed', type=int, default=3); ap.add_argument('--max-dur', type=float, default=30)
    ap.add_argument('--perc', type=float, default=0, help='share of songs that also get claps, tambourine or shaker')
    ap.add_argument('--live', type=float, default=0, help='share of songs made into a concert recording: applause before/after, the hall, clapping along (crowd.py)')
    ap.add_argument('--fills', type=float, default=0, help='share of songs with 1-3 drum fills (toms, crashes) spliced into the groove, as in real songs')
    ap.add_argument('--room', type=float, default=0, help='share of songs heard by a phone from a speaker across a room (listening to a song)')
    ap.add_argument('--stage', type=float, default=0, help='share of songs filmed on a phone at a show: drums in the room, the band over loudspeakers')
    ap.add_argument('--produced', type=float, default=0, help="share of songs whose drummer's notes are played on a produced kit (drum machine, samples, a mixed drum bus)")
    ap.add_argument('--dance', type=float, default=0, help='share of songs with a programmed dance or pop beat (disco open hi-hats, four on the floor, dembow...) on a produced kit')
    ap.add_argument('--switch', type=float, default=0, help='share of the --sampled songs where the right hand moves between the hi-hat and the ride')
    ap.add_argument('--wash', type=float, default=0, help='share of the --sampled songs with time kept on a half-open hi-hat')
    ap.add_argument('--sampled', type=float, default=0, help="share of songs whose drummer's notes (with fills) are played on recorded acoustic kits (sampled.py; training and test songs have different kits)")
    ap.add_argument('--solo', type=float, default=0, help='share of songs with drums alone: a drummer who films himself, near the phone or in a room')
    ap.add_argument('--crash', type=float, default=0, help='share of the --sampled songs with crashes at the start of bars, and time kept on a crash')
    ap.add_argument('--toms', type=float, default=0, help='share of the --sampled songs with time kept on the floor tom')
    ap.add_argument('--linear', type=float, default=0, help='share of the --sampled songs that are an exercise: single strokes round the kit')
    ap.add_argument('--many-fills', action='store_true', help='songs full of drum fills: 3-6 in every song that has any')
    ap.add_argument('--kit-vary', action='store_true', help='recorded kits changed more: tuning, EQ and ring of every drum')
    ap.add_argument('--kitdir', default='kits', help='the kit packs (branch train-kits)')
    ap.add_argument('--stemgmd', default='', help="drums from StemGMD (CC BY 4.0, 10 acoustic kits from Logic Pro X) instead of E-GMD: the file index stemgmd.py made")
    ap.add_argument('--labels-only', action='store_true', help='write only NAME.json (no audio): the songs and their labels stay exactly the same')
    ap.add_argument('--save-drums', action='store_true', help='also write NAME.drums.wav: the drums alone, as in the mix (a perfect separation)')
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    note_class = NOTE_CLASS
    if a.stemgmd:
        # StemGMD: the same GMD performances on 10 acoustic kits, every drum on its own track (the mix = their sum).
        # Its pedal hi-hat notes were rendered as closed hi-hat strokes, so here note 44 is a closed hi-hat.
        import stemgmd
        idx, by = {}, {}
        for line in __import__('gzip').open(a.stemgmd, 'rt'):
            n, dk, o, c, u, m = line.rstrip('\n').split('\t'); idx[n] = (int(dk), int(o), int(c), int(m))
            p = n.split('/')
            if len(p) == 7 and p[1] == 'audio' and n.endswith('.wav'):   # StemGMD/audio/drummer/session/kit/stem/name.wav
                by.setdefault((p[2] + '/' + p[3], p[6]), {}).setdefault(p[4], []).append(n)
        P = stemgmd.pieces()
        get = lambda path: stemgmd.fetch(P, *idx[path])
        info = list(csv.DictReader(io.StringIO(get('StemGMD/info.csv').decode('utf-8'))))
        rows = []
        for r in info:
            if '/' not in (r.get('audio_filename') or ''): continue   # a performance without audio (MIDI only)
            kits = by.get(tuple(r['audio_filename'].rsplit('/', 1)), {})
            for k, paths in sorted(kits.items()):
                rows.append(dict(r, kit_name=k, stems=paths))
        print(len(info), 'performances,', len(rows), 'with their kits', flush=True)
        note_class = dict(NOTE_CLASS); note_class[44] = 2
        def read_midi(r): return get('StemGMD/midi/' + r['midi_filename'])
        def read_drums(r):
            parts = [load_wav(get(p)) for p in r['stems']]; n = max(len(x) for x in parts); d = np.zeros((n, 2), np.float32)
            for x in parts: d[:len(x)] += x
            return d
    else:
        z = open_archive(); names = z.namelist()
        csv_name = next(n for n in names if n.endswith('.csv'))
        prefix = csv_name.rsplit('/', 1)[0] + '/' if '/' in csv_name else ''
        rows = list(csv.DictReader(io.StringIO(z.read(csv_name).decode('utf-8'))))
        def read_midi(r): return z.read(prefix + r['midi_filename'])
        def read_drums(r): return load_wav(z.read(prefix + r['audio_filename']))
    # whole grooves ("beat"), not fills: that is what songs are mostly made of; spread over kits
    pool = [r for r in rows if r['split'] == a.split and r['beat_type'] == 'beat' and 8 <= float(r['duration'] or 0) <= a.max_dur]
    # fills (where most toms and crashes are), by kit, to splice into grooves played on the same kit
    fills_by_kit = {}
    for r in rows:
        if r['split'] == a.split and r['beat_type'] == 'fill' and 0.8 <= float(r['duration'] or 0) <= 8:
            fills_by_kit.setdefault(r['kit_name'], []).append(r)
    all_fills = [f for v in fills_by_kit.values() for f in v]
    rnd = random.Random(a.seed); nrnd = np.random.RandomState(a.seed)
    by_kit = {}
    for r in pool:
        by_kit.setdefault(r['kit_name'], []).append(r)
    for v in by_kit.values():
        rnd.shuffle(v)
    kits = sorted(by_kit); rnd.shuffle(kits); chosen = []
    while len(chosen) < a.n and any(by_kit.values()):
        for k in kits:
            if by_kit[k] and len(chosen) < a.n:
                chosen.append(by_kit[k].pop())
    print(f'{len(pool)} grooves in {len(kits)} kits; making {len(chosen)} songs', flush=True)
    for i, r in enumerate(chosen):
        name = f'song-{a.split}-{i:03d}'
        try:
            notes = read_midi_notes(read_midi(r))
            d = read_drums(r)
        except Exception as e:
            print('skip', r['audio_filename'], repr(e)[:150], flush=True); continue
        labels = [[round(t, 4), note_class[n], round(v / 127, 3)] for t, n, v in notes if n in note_class]
        # the hi-hat pedal's "chick" (note 44), kept apart: it moves with the labels but changes nothing else
        pedal = [[round(t, 4), round(v / 127, 3)] for t, n, v in notes if n == 44 and 44 not in note_class]
        mono22 = resample_poly(d.mean(1), 1, 2).astype(np.float32)
        shift = best_shift(labels, audio_onsets(mono22))
        if shift:
            labels = [[round(t + shift, 4), c, v] for t, c, v in labels if t + shift >= 0]
            pedal = [[round(t + shift, 4), v] for t, v in pedal if t + shift >= 0]
        prod = None
        qrnd = np.random.RandomState(a.seed * 1000 + i + 300000)   # own random stream: the other songs stay as they were
        if a.produced > 0 or a.dance > 0:
            u = qrnd.random_sample()
            if u < a.dance:
                d, labels, prod = dance(len(d), qrnd); prod['mode'] = 'dance'; pedal = []
            elif u < a.dance + a.produced:
                d, labels, prod = from_midi(notes, len(d), qrnd); prod['mode'] = 'produced'
                pedal = [[round(t, 4), round(v / 127, 3)] for t, n, v in notes if n == 44 and t < len(d) / SR]
        srnd = np.random.RandomState(a.seed * 1000 + i + 400000)   # own random stream again
        if prod is None and a.sampled > 0 and srnd.random_sample() < a.sampled:
            fl = []
            if all_fills and (srnd.random_sample() < 0.6 or a.many_fills):
                for _ in range(srnd.randint(3, 7) if a.many_fills else srnd.randint(1, 3)):
                    fr = all_fills[srnd.randint(len(all_fills))]
                    try: fl.append((read_midi_notes(read_midi(fr)), float(fr['duration'])))
                    except Exception as e: print('skip fill', fr['midi_filename'], repr(e)[:120], flush=True)
            d, labels, prod = sampled.play(notes, len(d), srnd, a.kitdir, a.split, fl, a.kit_vary, a.wash, a.switch, float(r['bpm'] or 120), dict(linear=a.linear, crash=a.crash, toms=a.toms) if a.linear + a.crash + a.toms > 0 else None); prod['mode'] = 'sampled'; pedal = []
        fills = None
        frnd = random.Random(a.seed * 1000 + i + 900000)        # own random stream: songs without fills stay as they were
        if prod is None and a.fills > 0 and all_fills and frnd.random() < a.fills:
            fills = []
            for _ in range(frnd.choice([3, 4, 5, 6] if a.many_fills else [1, 1, 2, 3])):
                fr = frnd.choice(fills_by_kit.get(r['kit_name']) or all_fills)
                try:
                    fnotes = read_midi_notes(read_midi(fr)); fd = read_drums(fr)
                except Exception as e:
                    print('skip fill', fr['audio_filename'], repr(e)[:120], flush=True); continue
                fl = [[round(t, 4), note_class[n], round(v / 127, 3)] for t, n, v in fnotes if n in note_class]
                fp = [[round(t, 4), round(v / 127, 3)] for t, n, v in fnotes if n == 44 and 44 not in note_class]
                fs = best_shift(fl, audio_onsets(resample_poly(fd.mean(1), 1, 2).astype(np.float32)))
                if fs:
                    fl = [[round(t + fs, 4), c, v] for t, c, v in fl if t + fs >= 0]
                    fp = [[round(t + fs, 4), v] for t, v in fp if t + fs >= 0]
                # splice it in at a point between 30% and 95% of the groove, with 8 ms fades either side
                cut = int(frnd.uniform(0.3, 0.95) * len(d)); fade = int(0.008 * SR); ramp = np.linspace(0, 1, fade, dtype=np.float32)[:, None]
                head, tail, fd = d[:cut].copy(), d[cut:].copy(), fd.copy()
                head[-fade:] *= ramp[::-1]; fd[:fade] *= ramp; fd[-fade:] *= ramp[::-1]; tail[:fade] *= ramp
                t0, dur = cut / SR, len(fd) / SR
                labels = [l for l in labels if l[0] < t0] + [[round(t + t0, 4), c, v] for t, c, v in fl if t < dur] + \
                         [[round(t + dur, 4), c, v] for t, c, v in labels if t >= t0]
                pedal = [p for p in pedal if p[0] < t0] + [[round(t + t0, 4), v] for t, v in fp if t < dur] + \
                        [[round(t + dur, 4), v] for t, v in pedal if t >= t0]
                d = np.concatenate([head, fd, tail]).astype(np.float32)
                fills.append({'source': fr['audio_filename'], 'at': round(t0, 3), 'duration': round(dur, 3)})
            labels.sort(key=lambda l: l[0]); pedal.sort(key=lambda l: l[0])
        bpm = float((prod or {}).get('bpm') or r['bpm'] or 120)
        acc, parts = accompaniment(len(d), bpm, nrnd)
        rms = lambda s: float(np.sqrt((s ** 2).mean()) + 1e-9)
        ratio = float(rnd.uniform(0.6, 2.0))           # accompaniment loudness relative to the drums
        orr = np.random.RandomState(a.seed * 1000 + i + 600000); solo = a.solo > 0 and orr.random_sample() < a.solo      # own random stream
        if solo: ratio = 0.0 if orr.random_sample() < .7 else float(orr.uniform(.02, .12))          # alone, or with a song very low in the background
        mix = d + acc * (rms(d) / rms(acc) * ratio)
        perc = None
        prnd = np.random.RandomState(a.seed * 1000 + i)        # own random stream: songs without percussion stay as they were
        if a.perc > 0 and prnd.random_sample() < a.perc:
            ps, perc = percussion(len(d), bpm, prnd, labels)
            mix = mix + ps * (rms(d) / rms(ps) * float(prnd.uniform(0.25, 0.7)))
        if prod is not None and qrnd.random_sample() < 0.6:
            mix = master(mix, qrnd); prod['master'] = True
        live = None; pre_s = 0.0
        lrnd = np.random.RandomState(a.seed * 1000 + i + 500000)   # own random stream again
        if a.live > 0 and lrnd.random_sample() < a.live:
            mix, pre, live = concert(mix, bpm, lrnd, rms(d)); pre_s = pre
            labels = [[round(t + pre, 4), c, v] for t, c, v in labels]
            pedal = [[round(t + pre, 4), v] for t, v in pedal]
            live['musicStart'] = round(pre, 3); live['musicEnd'] = round(pre + len(d) / SR, 3)
        heard = None
        grnd = np.random.RandomState(a.seed * 1000 + i + 800000)   # own random stream again
        if a.stage > 0 and live is None and grnd.random_sample() < a.stage:
            mix, heard = stage(d, mix - d if mix.ndim == d.ndim else mix, grnd)
        rrnd = np.random.RandomState(a.seed * 1000 + i + 700000)   # own random stream again
        if a.room > 0 and heard is None and rrnd.random_sample() < a.room:
            mix, heard = room(mix, rrnd)
        gain = 0.89 / max(1e-6, np.abs(mix).max()); mix *= gain
        if not a.labels_only:
            wavfile.write(os.path.join(a.out, name + '.wav'), SR, (mix * 32767).astype(np.int16))
        if a.save_drums and not a.labels_only:   # no random numbers used here: the songs stay exactly as without the flag
            dr = np.zeros(mix.shape, np.float32); o = int(round(pre_s * SR)); k = max(0, min(len(d), len(mix) - o))
            dd = d if d.ndim == mix.ndim else (d.mean(1) if mix.ndim == 1 else np.repeat(d[:, :1], mix.shape[1], 1))
            dr[o:o + k] = dd[:k] * gain
            wavfile.write(os.path.join(a.out, name + '.drums.wav'), SR, (np.clip(dr, -1, 1) * 32767).astype(np.int16))
        json.dump({'labels': labels, 'pedal': pedal, 'kit': r['kit_name'], 'style': r['style'], 'bpm': r['bpm'], 'source': r['audio_filename'],
                   'shift': shift, 'accRatio': round(ratio, 2), 'parts': parts, 'percussion': perc, 'live': live, 'fills': fills, 'room': heard, 'produced': prod, 'duration': len(mix) / SR},
                  open(os.path.join(a.out, name + '.json'), 'w'))
        if i % 10 == 0:
            print(f'{i + 1}/{len(chosen)} {r["kit_name"]} {r["style"]} acc x{ratio:.2f} {parts} perc {perc} live {live} fills {len(fills or [])} room {heard} produced {prod}', flush=True)
    print('done', flush=True)


if __name__ == '__main__':
    main()
