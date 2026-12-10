"""A live audience, made from scratch, for training and testing: applause (many people clapping, each at their
own pace), cheering voices and whistles, the murmur of a hall, and an audience clapping along on the backbeat.
None of it is drums, so none of it gets a label: the detector has to learn to leave it out. Recordings of
concerts start and end with applause, and the app used to draw it as a storm of snare and hi-hat hits.

live(drums_and_music, bpm, rnd) -> (stereo mix, offset of the music in seconds, details)
"""
import numpy as np
from scipy.signal import butter, lfilter, fftconvolve

SR = 44100


def _band(x, lo, hi, order=2):
    b, a = butter(order, [lo / (SR / 2), min(hi, SR / 2 - 200) / (SR / 2)], 'band')
    return lfilter(b, a, x)


def _clap_bank(rnd, k=48):
    """A few dozen single claps: each a short burst of noise, coloured by the shape of the hands
    (cupped = low and dull, flat = high and sharp)."""
    bank = []
    for _ in range(k):
        n = int(rnd.uniform(0.015, 0.04) * SR); t = np.arange(n) / SR
        c = rnd.uniform(800, 3200); w = rnd.uniform(0.6, 1.6)
        y = _band(rnd.uniform(-1, 1, n), c / (1 + w), c * (1 + w)) * np.exp(-t / rnd.uniform(0.003, 0.012))
        bank.append(y / (np.abs(y).max() + 1e-9))
    return bank


def _hall(n, rnd, secs):
    """A simple room: decaying noise as the impulse response."""
    m = int(secs * SR); t = np.arange(m) / SR
    ir = rnd.normal(0, 1, m) * np.exp(-t / (secs / 5)); ir[0] = 0
    return ir / np.sqrt((ir ** 2).sum()) * 0.6


def applause(n, rnd, people=None, swell=None):
    """n samples of applause: people x 3-7 claps a second, random timing, random pan; it swells up at the
    start and dies away at the end."""
    people = people or int(rnd.choice([12, 30, 80, 200, 400]))
    bank = _clap_bank(rnd); L = np.zeros(n + SR); R = np.zeros(n + SR)
    dur = n / SR
    for _ in range(people):
        rate = rnd.uniform(3, 7); pan = rnd.uniform(-0.9, 0.9); g = rnd.lognormal(0, 0.5)
        t = rnd.uniform(0, 1 / rate)
        start = rnd.uniform(0, min(1.5, dur * 0.2)); stop = dur - rnd.uniform(0, min(3.0, dur * 0.4))
        while t < dur:
            if start <= t <= stop:
                y = bank[rnd.randint(0, len(bank))]; s = int(t * SR)
                L[s:s + len(y)] += y * g * (1 - pan); R[s:s + len(y)] += y * g * (1 + pan)
            t += (1 / rate) * rnd.uniform(0.85, 1.15)
    out = np.stack([L[:n], R[:n]], 1)
    return out / (np.sqrt((out ** 2).mean()) + 1e-9)


def cheering(n, rnd):
    """Shouts ("woo", "yeah") and whistles over the applause."""
    out = np.zeros((n, 2)); dur = n / SR
    for _ in range(rnd.randint(2, 9)):                       # voices: noise through two vowel formants, pitch gliding
        m = int(rnd.uniform(0.4, 1.4) * SR); s = int(rnd.uniform(0, max(0.01, dur - m / SR)) * SR)
        t = np.arange(m) / SR; f0 = rnd.uniform(180, 420) * (1 + 0.25 * np.sin(np.pi * t / t[-1]))
        src = np.sign(np.sin(2 * np.pi * np.cumsum(f0) / SR)) * 0.5 + rnd.normal(0, 0.35, m)
        y = _band(src, 500, 1200) + 0.6 * _band(src, 1400, 2600)
        y *= np.clip(np.sin(np.pi * t / t[-1]), 0, 1) ** 0.6; pan = rnd.uniform(-0.8, 0.8)
        e = min(n, s + m); out[s:e, 0] += y[:e - s] * (1 - pan); out[s:e, 1] += y[:e - s] * (1 + pan)
    for _ in range(rnd.randint(0, 4)):                       # whistles: a high tone that slides, with vibrato
        m = int(rnd.uniform(0.3, 1.2) * SR); s = int(rnd.uniform(0, max(0.01, dur - m / SR)) * SR)
        t = np.arange(m) / SR; f = rnd.uniform(1600, 3400) * (1 + rnd.uniform(-0.2, 0.2) * t / t[-1]) * (1 + 0.01 * np.sin(2 * np.pi * 6 * t))
        y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, np.minimum(t, t[-1] - t) / 0.05)
        e = min(n, s + m); pan = rnd.uniform(-0.6, 0.6); out[s:e, 0] += y[:e - s] * (1 - pan); out[s:e, 1] += y[:e - s] * (1 + pan)
    return out / (np.sqrt((out ** 2).mean()) + 1e-9)


def murmur(n, rnd):
    """The hall itself: people talking, moving: soft low noise."""
    x = rnd.normal(0, 1, (n, 2)); x = np.stack([_band(x[:, 0], 120, 2500), _band(x[:, 1], 120, 2500)], 1)
    am = 1 + 0.3 * np.sin(2 * np.pi * rnd.uniform(0.1, 0.4) * np.arange(n) / SR)[:, None]
    return x * am / (np.sqrt((x ** 2).mean()) + 1e-9)


def clap_along(n, bpm, rnd, start, bars):
    """The audience clapping on 2 and 4 for a few bars: many people a little apart, a wide smeared clap."""
    beat = 60 / max(60, min(200, bpm)); bank = _clap_bank(rnd, 24); out = np.zeros((n, 2))
    for b in range(bars):
        for q in (1, 3):
            t0 = start + (4 * b + q) * beat
            for _ in range(rnd.randint(15, 60)):
                y = bank[rnd.randint(0, len(bank))]; s = int((t0 + rnd.normal(0, 0.018)) * SR); pan = rnd.uniform(-0.9, 0.9)
                if 0 <= s < n:
                    e = min(n, s + len(y)); g = rnd.lognormal(0, 0.4)
                    out[s:e, 0] += y[:e - s] * g * (1 - pan); out[s:e, 1] += y[:e - s] * g * (1 + pan)
    return out / (np.sqrt((out ** 2).mean()) + 1e-9)


def live(music, bpm, rnd, ref_rms):
    """The music as a concert recording: applause and cheering before it (3-10 s) and often after it, the hall
    under it, and sometimes the audience clapping along. ref_rms: loudness of the drums, to set levels."""
    pre = rnd.uniform(3, 10); post = rnd.uniform(3, 8) if rnd.random_sample() < 0.7 else 0.0
    m = len(music); a0 = int(pre * SR); n = a0 + m + int(post * SR)
    out = np.zeros((n, 2)); out[a0:a0 + m] += music
    lvl = ref_rms * rnd.uniform(0.5, 1.6)                     # applause about as loud as the drums, often louder
    # intro: applause (and cheering) that carries on 1-3 s into the music, fading
    k = a0 + int(rnd.uniform(1, 3) * SR); ap = applause(k, rnd) * lvl
    fade = np.ones(k); f = k - a0; fade[a0:] = np.linspace(1, 0, f) ** 1.5; ap *= fade[:, None]
    if rnd.random_sample() < 0.8: ap += cheering(k, rnd) * lvl * rnd.uniform(0.2, 0.6) * fade[:, None]
    out[:k] += ap
    if post > 0:                                              # outro: applause starting as the music ends
        s = a0 + m - int(rnd.uniform(0, 1) * SR); k2 = n - s
        ap2 = applause(k2, rnd) * lvl
        if rnd.random_sample() < 0.8: ap2 += cheering(k2, rnd) * lvl * rnd.uniform(0.2, 0.6)
        out[s:] += ap2
    out += murmur(n, rnd) * ref_rms * rnd.uniform(0.03, 0.15)  # the hall, all the way through
    along = None
    if rnd.random_sample() < 0.35:                            # clapping along for 4-12 bars
        bars = int(rnd.randint(4, 13)); st = pre + rnd.uniform(0, max(0.1, m / SR - bars * 4 * 60 / bpm))
        out += clap_along(n, bpm, rnd, st, bars) * ref_rms * rnd.uniform(0.3, 0.9); along = [round(st, 2), bars]
    out = out + fftconvolve(out, np.stack([_hall(0, rnd, 1.2)] * 2, 1), axes=0)[:n] * rnd.uniform(0.1, 0.4)
    return out, pre, {'intro': round(pre, 2), 'outro': round(post, 2), 'clapAlong': along}
