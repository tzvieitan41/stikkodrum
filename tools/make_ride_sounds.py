"""Makes the ride's bell and edge sounds (sounds/ride-bell.wav, sounds/ride-edge.wav).

The library behind sounds/ (Sonic Pi samples, CC0) has no ride cymbal: sounds/ride.wav is its soft crash
played slower, and stays the ride's bow ("ping"). The two other ways of playing a ride are built from it:
  bell  the cup near the center: a bright, glassy ping that cuts through and dies in about a second. The bow's
        own sound with its low part removed and a shorter tail, a short high metallic edge on the attack,
        and a stick click.
  edge  the outer edge, struck with the shoulder of the stick: a big washy crash-like roar. The bow played
        slower and louder, mixed with the soft crash (c1.wav), with more low wash and a longer tail.
Both are deterministic (fixed random seed) and, like their sources, CC0.
Usage: python3 tools/make_ride_sounds.py
"""
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample

SR = 44100


def load(p):
    sr, x = wavfile.read(p)
    x = x.astype(np.float64)
    if x.ndim > 1:
        x = x.mean(1)
    if x.dtype.kind == 'i' or np.abs(x).max() > 2:
        x /= 32768.0
    return x / (np.abs(x).max() + 1e-12)


def slow(x, rate):
    return resample(x, int(len(x) / rate))


def fade(x, ms=40):
    n = int(SR * ms / 1000); x = x.copy(); x[-n:] *= np.linspace(1, 0, n) ** 2; return x


def save(p, x, peak=0.89):
    x = x / (np.abs(x).max() + 1e-12) * peak
    wavfile.write(p, SR, (x * 32767).astype(np.int16))


def main():
    rng = np.random.RandomState(53)
    bow = load('sounds/ride.wav'); crash = load('sounds/c1.wav')
    # ---- bell ----
    # (a first version rang a dozen long, pure partials: it sounded like a church bell. A ride's cup is struck
    # hard and is mostly a bright, glassy "ping" that dies in about a second, with only a little tone.)
    dur = 1.5; t = np.arange(int(SR * dur)) / SR
    head = np.zeros_like(t); hb = sosfilt(butter(4, 1400, 'highpass', fs=SR, output='sos'), bow)
    head[:min(len(t), len(hb))] = hb[:len(t)]
    head *= np.exp(-t / 0.55)                      # a shorter tail than the bow
    ping = np.zeros_like(t)
    for f, a, tau in [(2310, 1.0, 0.16), (3470, 0.7, 0.12), (5120, 0.45, 0.08)]:   # a short, high, metallic edge on the attack
        ping += a * np.sin(2 * np.pi * f * t + rng.uniform(0, 2 * np.pi)) * np.exp(-t / tau)
    ping *= np.minimum(1, t / 0.001)
    click = rng.randn(len(t)) * np.exp(-t / 0.003)
    click = sosfilt(butter(2, [3000, 10000], 'bandpass', fs=SR, output='sos'), click)
    nz = lambda v: v / (np.abs(v).max() + 1e-12)
    bell = 1.0 * nz(head) + 0.32 * nz(ping) + 0.5 * nz(click)
    save('sounds/ride-bell.wav', fade(bell, 80))
    # ---- edge ----
    a = slow(bow, 0.9); b = crash
    n = max(len(a), len(b)) + int(0.4 * SR); edge = np.zeros(n)
    edge[:len(a)] += 1.0 * a; edge[:len(b)] += 0.75 * b
    tt = np.arange(n) / SR
    roar = rng.randn(n) * np.exp(-tt / 0.9) * np.minimum(1, tt / 0.03)
    roar = sosfilt(butter(2, [1800, 7000], 'bandpass', fs=SR, output='sos'), roar)
    edge += 0.35 * roar / np.abs(roar).max()
    edge *= np.where(tt > 1.6, np.exp(-(tt - 1.6) / 0.45), 1)
    save('sounds/ride-edge.wav', fade(edge, 120))
    print('bell', len(bell) / SR, 's; edge', n / SR, 's')


if __name__ == '__main__':
    main()
