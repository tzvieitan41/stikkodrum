"""The drum kits for the pads, besides the acoustic one in sounds/: sounds/kits/<kit>/<pad>.wav.

  rock   heavy rock: the Sonic Pi drum recordings (CC0, menegass and Zajo on freesound) made big: a heavier kick,
         saturation, compression and a room, toms tuned down
  e808   808-style drum machine, made here from scratch (sine kick with a long tail, tone and noise snare with a
         clap, six square waves for the cymbals)
  d909   909-style drum machine, made here from scratch (short punchy kick with a click, bright snare, noisy hats)
  lofi   the acoustic kit as on an old sampler: dull, crushed to 10 bits, saturated, a little slower
  eighties  a 1980s kit made here from scratch and from the acoustic kit: gated reverb on kick, snare and toms,
         synth toms that fall in pitch, bright electronic hats and long cymbals
  jazz   a kit played with brushes: recordings of Karoryfer's Swirly Drums (CC0), and one more sound, sweep.wav, a
         brush swept over the snare's head (the app plays it at the snare's edge)

Every file: 16-bit mono 44.1 kHz WAV, as the app reads them (wavBuffer in app.js); each pad's level matched to the
acoustic kit's, so PAD_MIX keeps the balance. Usage: python3 tools/make_kits.py SONIC_PI_SAMPLES_DIR
(the 1980s kit alone, without the samples: python3 tools/make_kits.py --eighties)
(the jazz kit alone: python3 tools/make_kits.py --jazz SWIRLY_DRUMS_DIR, github.com/sfzinstruments/karoryfer.swirly-drums)
"""
import os, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, lfilter, resample_poly, fftconvolve

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PADS = ['kick', 'snare', 'hh', 'hho', 'hhp', 't1', 't2', 'ft', 'ride', 'ride-edge', 'c1', 'c2']
rng = np.random.RandomState(7)


def bp(x, lo, hi, o=2): b, a = butter(o, [lo / (SR / 2), min(0.99, hi / (SR / 2))], 'band'); return lfilter(b, a, x)
def hp(x, f, o=2): b, a = butter(o, f / (SR / 2), 'high'); return lfilter(b, a, x)
def lp(x, f, o=2): b, a = butter(o, f / (SR / 2), 'low'); return lfilter(b, a, x)
def env(n, decay, attack=0.0005):
    t = np.arange(n) / SR; return np.minimum(1, t / max(attack, 1e-6)) * np.exp(-t / decay)
def norm(x): m = np.max(np.abs(x)); return x / m if m > 0 else x
def noise(n): return rng.uniform(-1, 1, n)


def read(path):
    """any audio file -> mono float at 44.1 kHz (ffmpeg)"""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float64) / 32768


def trim(x, db=-60, fade=0.02):
    """cut the silent tail, fade the end"""
    a = np.abs(x); th = a.max() * 10 ** (db / 20); idx = np.nonzero(a > th)[0]
    x = x[:idx[-1] + 1 if len(idx) else len(x)].copy(); m = min(len(x), int(fade * SR))
    if m: x[-m:] *= np.linspace(1, 0, m)
    return x


def loud(x):
    """how loud a hit sounds: RMS over its first 80 ms"""
    return np.sqrt(np.mean(x[:int(0.08 * SR)] ** 2)) + 1e-9


MAXLEN = {'kick': 1.0, 'snare': 0.7, 'hh': 0.35, 'hho': 1.6, 'hhp': 0.25, 't1': 1.1, 't2': 1.1, 'ft': 1.3,
          'ride': 2.2, 'ride-edge': 2.2, 'c1': 2.6, 'c2': 2.4}   # seconds: the files stay small (they are cached offline)


def save(kit, pad, x, ref):
    x = trim(x, -54)
    m = int(MAXLEN[pad] * SR)
    if len(x) > m: x = x[:m].copy(); f = int(0.25 * SR) if pad in ('ride', 'ride-edge', 'c1', 'c2', 'hho') else int(0.05 * SR); x[-f:] *= np.linspace(1, 0, f) ** 2
    for _ in range(3):                            # as loud as the acoustic kit's pad: level, then a soft limiter
        x = x * (loud(ref) / loud(x))             # where the peaks would clip (it never clips)
        if np.max(np.abs(x)) > 0.98: x = 0.98 * np.tanh(x / 0.98)
    os.makedirs(os.path.join(ROOT, 'sounds', 'kits', kit), exist_ok=True)
    wavfile.write(os.path.join(ROOT, 'sounds', 'kits', kit, pad + '.wav'), SR, (x * 32767).astype(np.int16))


def comp(x, th=0.25, ratio=4, att=0.002, rel=0.08):
    """a simple compressor on the peak envelope"""
    e = np.abs(x); g = np.ones_like(x); lvl = 0.0; aa = np.exp(-1 / (att * SR)); rr = np.exp(-1 / (rel * SR))
    for i in range(len(x)):
        lvl = aa * lvl + (1 - aa) * e[i] if e[i] > lvl else rr * lvl + (1 - rr) * e[i]
        if lvl > th: g[i] = (th + (lvl - th) / ratio) / lvl
    return x * g


def room(x, length=0.7, decay=0.18, wet=0.22):
    n = int(length * SR); t = np.arange(n) / SR
    ir = noise(n) * np.exp(-t / decay); ir[:int(0.008 * SR)] = 0; ir = lp(ir, 7000)
    y = fftconvolve(x, ir)[:len(x) + n]; y = y / (np.max(np.abs(y)) + 1e-9) * np.max(np.abs(x))
    out = np.zeros(len(x) + n); out[:len(x)] += x; out[:len(y)] += wet * y
    return out


def sat(x, drive): return np.tanh(drive * x) / np.tanh(drive)


def pitch(x, factor):
    """play back at factor (0.9 = 10% lower and longer)"""
    up, down = int(round(1000 / factor)), 1000
    return resample_poly(x, up, down)


def metal(n, f0):
    """six square waves at the 808's unrelated ratios"""
    t = np.arange(n) / SR
    return sum(np.sign(np.sin(2 * np.pi * f0 * q * t + rng.uniform(0, 6.28))) for q in (1.0, 1.4826, 1.8004, 2.5464, 2.6305, 3.8963)) / 6


def sine_kick(f0, f1, sweep, decay, click=0.0, drive=0.0):
    n = int((decay * 4 + 0.05) * SR); t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t / sweep)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, decay, 0.0008)
    if click: m = int(0.004 * SR); x[:m] += click * hp(noise(m), 1500) * np.linspace(1, 0, m)
    return sat(x, drive) if drive else norm(x)


def snare(f, tone, tone_decay, lo, hi, decay, clap=0.0):
    n = int((decay * 5 + 0.05) * SR); t = np.arange(n) / SR
    body = (np.sin(2 * np.pi * f * t) + 0.6 * np.sin(2 * np.pi * f * 1.62 * t)) * env(n, tone_decay)
    x = tone * norm(body) + (1 - tone * 0.5) * norm(bp(noise(n), lo, hi) * env(n, decay))
    if clap:
        for k in range(3):
            s = int(k * 0.009 * SR); m = int(0.012 * SR)
            x[s:s + m] += clap * norm(bp(noise(m), 900, 2600)) * np.exp(-np.arange(m) / SR / 0.004)
    return norm(x)


def hat(f0, mix, lo, hi, decay):
    n = int((decay * 5 + 0.02) * SR)
    x = mix * metal(n, f0) + (1 - mix * 0.6) * noise(n)
    return norm(bp(x, lo, hi) * env(n, decay, 0.0003))


def tom(f0, decay, sweep, nz=0.0):
    n = int((decay * 4 + 0.05) * SR); t = np.arange(n) / SR
    f = f0 * (1 + 0.5 * np.exp(-t / sweep))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, decay, 0.001)
    if nz: m = int(0.02 * SR); x[:m] += nz * bp(noise(m), 800, 6000) * np.linspace(1, 0, m)
    return norm(x)


def cymbal(f0, lo, decay, mix=0.4):
    n = int(decay * 4 * SR)
    x = bp(noise(n), lo, 16000) + mix * metal(n, f0)
    return norm(bp(x, lo * 0.6, 17000) * env(n, decay, 0.002))


def ride_synth(decay, bright, ping=1.0):
    n = int(decay * 3 * SR); t = np.arange(n) / SR
    fs = rng.uniform(300, 9000, 24)
    x = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28)) * np.exp(-t / (decay * rng.uniform(0.3, 1))) for f in fs) / 6
    x += 0.5 * hp(noise(n), bright) * env(n, decay * 0.5)
    m = int(0.003 * SR); x[:m] += ping * hp(noise(m), 3000)
    return norm(x * env(n, decay, 0.0005))


def gated(x, hold=0.24, release=0.035, wet=0.8):
    """the 80s drum room: a big reverb that is cut off short"""
    t = np.arange(int(0.6 * SR)) / SR
    ir = lp(noise(len(t)) * np.exp(-t / 0.4), 9000)
    n = int((hold + release) * SR)
    y = fftconvolve(x, ir)[:n]; y = y / (np.max(np.abs(y)) + 1e-9) * np.max(np.abs(x))
    gate = np.ones(len(y)); m = int(release * SR); gate[-m:] = np.linspace(1, 0, m)
    out = np.zeros(max(len(x), len(y))); out[:len(x)] += x; out[:len(y)] += wet * y * gate
    return out


def synth_tom(f0, decay):
    """the falling "pew" of an 80s electronic tom"""
    n = int((decay * 4 + 0.05) * SR); t = np.arange(n) / SR
    f = f0 * (0.55 + 0.75 * np.exp(-t / 0.11))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sin(ph) + 0.22 * np.sin(2 * ph)) * env(n, decay, 0.001)
    m = int(0.03 * SR); x[:m] += 0.45 * bp(noise(m), 1200, 8000) * np.linspace(1, 0, m)
    return norm(x)


def eighties(ref):
    rng.seed(80)
    a = norm(ref['snare'])
    sn = snare(200, 0.45, 0.07, 1800, 11000, 0.14, 0.35)
    body = np.zeros(max(len(a), len(sn))); body[:len(a)] += 0.7 * a; body[:len(sn)] += 0.8 * sn
    kit = {
        'kick': gated(sine_kick(190, 55, 0.018, 0.2, 0.5, 1.9), 0.13, 0.03, 0.3), 'snare': gated(norm(body), 0.27, 0.035, 0.95),
        'hh': hat(350, 0.55, 8500, 17000, 0.04), 'hho': hat(350, 0.55, 8000, 17000, 0.4), 'hhp': 0.5 * hat(350, 0.55, 8500, 17000, 0.013),
        't1': gated(synth_tom(260, 0.3), 0.3, 0.05, 0.6), 't2': gated(synth_tom(190, 0.34), 0.32, 0.05, 0.6), 'ft': gated(synth_tom(125, 0.4), 0.36, 0.06, 0.6),
        'ride': room(ref['ride'], 1.0, 0.3, 0.3), 'ride-edge': room(ref['ride-edge'], 1.0, 0.3, 0.3),
        'c1': room(cymbal(430, 2800, 2.2, 0.15), 1.2, 0.35, 0.35), 'c2': room(cymbal(510, 3200, 1.9, 0.15), 1.2, 0.35, 0.35),
    }
    for k in PADS:
        save('eighties', k, kit[k], ref[k])
    print('eighties done')


def jazz(ref, d):
    s = lambda name: read(os.path.join(d, 'Samples', name + '.wav'))
    def both(a, b, g):                            # two microphones of one hit, the second turned over if it cancels the first
        n = min(len(a), len(b)); a, b = a[:n], b[:n]
        return a + g * b * (1 if np.dot(lp(a, 400), lp(b, 400)) >= 0 else -1)
    air = lambda x: room(x, 0.8, 0.2, 0.14)       # a small club
    def quiet(x, f, tau):                         # the soft recordings are turned up a lot: their hiss dies away with the hit
        a = np.abs(x); i = int(np.argmax(a > 0.05 * a.max())); g = np.ones(len(x)); g[i:] = np.exp(-np.arange(len(x) - i) / SR / tau)
        lo = lp(lp(x, f), f); return lo + (x - lo) * g
    kit = {
        'kick': air(quiet(both(s('marching_kick/marching_kick_vl16_rr1_beater'), s('marching_kick/marching_kick_vl16_rr1_reso'), 0.8), 300, 0.08)),
        'snare': air(both(s('snare_main/snare_hit_vl9_rr2_top'), s('snare_main/snare_hit_vl9_rr2_btm'), 0.9)),
        'hh': s('hat_closed/hh_closed_vl8_rr1'), 'hho': s('hat_open/hh_open_vl9_rr1'), 'hhp': s('hat_foot/hh_foot_vl7_rr1'),
        't1': air(quiet(s('tom_vhi/tom_vhi_vl8_rr1'), 700, 0.09)), 't2': air(quiet(s('tom_xmed/tom_xmed_vl8_rr1'), 550, 0.1)), 'ft': air(quiet(s('tom_floor/tom_floor_vl8_rr1'), 400, 0.12)),
        'ride': s('ride/ride_vl9_rr1'), 'ride-edge': s('ride/ride_vl13_rr1'), 'c1': s('crash/crash_vl9_rr1'), 'c2': s('splash/splash_vl9_rr1'),
    }
    for k in PADS:
        x = kit[k] if k in ('kick', 'ft') else hp(kit[k], 250 if k[0] in 'hrc' else 60)      # cymbals: no rumble
        a = np.abs(x); x = x[max(0, int(np.argmax(a > 0.05 * a.max())) - int(0.002 * SR)):]      # start at the hit
        save('jazz', k, x, ref[k])
    x = hp(s('snare_stir/stir_dl4_rr2')[int(3.72 * SR):int(4.27 * SR)], 120); t = np.arange(len(x)) / len(x)
    x = x * np.sin(np.pi * t ** 0.7) ** 1.3                                                      # one stroke of the stir
    e = np.sqrt(np.convolve(x ** 2, np.ones(int(0.08 * SR)) / int(0.08 * SR), 'same')).max()
    x = np.clip(x * 0.45 * loud(ref['snare']) / e, -0.98, 0.98)
    wavfile.write(os.path.join(ROOT, 'sounds', 'kits', 'jazz', 'sweep.wav'), SR, (x * 32767).astype(np.int16))
    print('jazz done')


def main(sp):
    ref = {k: wavfile.read(os.path.join(ROOT, 'sounds', k + '.wav'))[1].astype(np.float64) / 32768 for k in PADS}
    if sp == '--eighties':
        return eighties(ref)
    if sp == '--jazz':
        return jazz(ref, sys.argv[2])
    s = lambda name: read(os.path.join(sp, name + '.flac'))

    # ---- heavy rock: the recordings, bigger
    big = lambda x, d=2.2: room(comp(sat(x, d), 0.3, 4), 0.9, 0.22, 0.28)
    rock = {
        'kick': big(lp(s('drum_heavy_kick'), 9000) + 0.4 * lp(s('drum_heavy_kick'), 160), 2.6),
        'snare': big(s('drum_snare_hard'), 2.0),
        'hh': comp(s('drum_cymbal_closed'), 0.35, 3), 'hho': comp(s('drum_cymbal_open'), 0.35, 3), 'hhp': s('drum_cymbal_pedal'),
        't1': big(pitch(s('drum_tom_hi_hard'), 0.92)), 't2': big(pitch(s('drum_tom_mid_hard'), 0.9)), 'ft': big(pitch(s('drum_tom_lo_hard'), 0.88)),
        'ride': room(ref['ride'], 0.9, 0.25, 0.2), 'ride-edge': room(ref['ride-edge'], 0.9, 0.25, 0.2),
        'c1': room(sat(s('drum_cymbal_hard'), 1.5), 1.0, 0.3, 0.25), 'c2': room(sat(s('drum_splash_hard'), 1.5), 1.0, 0.3, 0.25),
    }
    # ---- 808
    e808 = {
        'kick': sine_kick(140, 48, 0.035, 0.75, 0.1, 1.5), 'snare': snare(220, 0.55, 0.06, 1500, 9000, 0.12, 0.5),
        'hh': hat(400, 0.85, 7000, 15000, 0.035), 'hho': hat(400, 0.85, 6500, 15000, 0.42), 'hhp': 0.5 * hat(400, 0.85, 7000, 15000, 0.012),
        't1': tom(210, 0.35, 0.04), 't2': tom(150, 0.38, 0.04), 'ft': tom(100, 0.45, 0.05),
        'ride': cymbal(560, 6000, 1.1, 0.7), 'ride-edge': cymbal(560, 5000, 1.3, 0.8),
        'c1': cymbal(500, 3500, 1.6, 0.6), 'c2': cymbal(620, 4000, 1.4, 0.6),
    }
    # ---- 909
    d909 = {
        'kick': sine_kick(230, 52, 0.011, 0.32, 0.45, 2.2), 'snare': snare(190, 0.4, 0.05, 2500, 13000, 0.17, 0.0),
        'hh': hat(330, 0.3, 8000, 17000, 0.045), 'hho': hat(330, 0.3, 7500, 17000, 0.5), 'hhp': 0.5 * hat(330, 0.3, 8000, 17000, 0.014),
        't1': tom(240, 0.25, 0.025, 0.25), 't2': tom(170, 0.28, 0.025, 0.25), 'ft': tom(115, 0.33, 0.03, 0.25),
        'ride': ride_synth(1.6, 7000), 'ride-edge': ride_synth(1.9, 5500, 0.5),
        'c1': cymbal(450, 3000, 2.0, 0.25), 'c2': cymbal(520, 3500, 1.7, 0.25),
    }
    # ---- lo-fi: the acoustic kit on an old sampler
    def crush(x, bits=10, keep=3):
        y = np.repeat(x[::keep], keep)[:len(x)]                    # a lower sample rate, held
        q = 2 ** (bits - 1); return np.round(y * q) / q
    lofi = {k: sat(crush(lp(hp(pitch(ref[k], 0.94), 70), 4200, 3)), 1.6) for k in PADS}

    for name, kit in (('rock', rock), ('e808', e808), ('d909', d909), ('lofi', lofi)):
        for k in PADS:
            save(name, k, kit[k], ref[k])
        print(name, 'done')
    eighties(ref)


if __name__ == '__main__':
    main(sys.argv[1])
