"""Makes the ride's edge sound (sounds/ride-edge.wav). The bell sound (sounds/ride-bell.wav) was removed in 0.18.1.

The library behind sounds/ (Sonic Pi samples, CC0) has no ride cymbal: sounds/ride.wav is its soft crash
played slower, and stays the ride's bow ("ping"). The two other ways of playing a ride are built from it:
  bell  the cup near the center: a clear, bell-like tone that cuts through. Made from a dozen inharmonic
        partials (a cup rings like a small bell: strong partials from about 0.6 to 4 kHz, slowly decaying),
        a short stick click, and a little of the bow's wash.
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
    dur = 2.6; t = np.arange(int(SR * dur)) / SR
    parts = [(612, 1.0, 1.9), (1047, 0.8, 1.6), (1530, 0.65, 1.3), (2186, 0.55, 1.1), (2655, 0.35, 0.9),
             (3302, 0.4, 0.8), (3914, 0.25, 0.6), (4630, 0.18, 0.45), (5480, 0.12, 0.35), (6720, 0.08, 0.25)]
    bell = np.zeros_like(t)
    for f, a, tau in parts:
        for det in (-1.6, 1.6):          # each partial is a close pair: the slow beating of a real cup
            ff = f * (1 + det / 1000 * rng.uniform(0.5, 1.2))
            bell += a * 0.5 * np.sin(2 * np.pi * ff * t + rng.uniform(0, 2 * np.pi)) * np.exp(-t / tau)
    att = np.minimum(1, t / 0.0015); bell *= att
    click = rng.randn(len(t)) * np.exp(-t / 0.004)
    click = sosfilt(butter(2, [2500, 9000], 'bandpass', fs=SR, output='sos'), click)
    wash = np.zeros_like(t); wb = sosfilt(butter(2, 3000, 'highpass', fs=SR, output='sos'), bow)
    wash[:min(len(t), len(wb))] = wb[:len(t)]
    bell = bell / np.abs(bell).max() + 0.55 * click / (np.abs(click).max() + 1e-12) + 0.32 * wash
    # the app has no bell sound any more (0.18.1): the bell is still made here but not saved
    # save('sounds/ride-bell.wav', fade(bell))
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
