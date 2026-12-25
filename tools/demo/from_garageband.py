"""The app's demo song from two GarageBand exports of the same project (same start, WAVE):
  FULL.wav   the whole song        DRUMS.wav   the Drummer track alone (solo)
Writes OUT_DIR/demo.mp3, OUT_DIR/drums.mp3 (the drums alone, at the level they have in demo.mp3) and OUT_DIR/demo.json. The hits are read from DRUMS.wav, where every drum is clean.
Usage: python3 from_garageband.py FULL.wav DRUMS.wav OUT_DIR [--bpm 110] [--bars 24] [--lift 0.7]
BY EAR AND EYE for this song (check them on a spectrogram when the song changes): CRASH, TOM and SKIP below.
"""
import argparse, collections, json, os, subprocess, warnings
import numpy as np
import scipy.signal as sig
from scipy.io import wavfile
warnings.filterwarnings('ignore')

CRASH = {1: 8, 5: 8, 9: 9, 13: 9, 17: 9, 21: 9}                    # bar -> class, on the first beat
TOM = {(8, 12): 6, (16, 12): 5, (20, 14): 5}                        # (bar, 16th) -> class
SKIP = [(24, 11.8)]                                                 # the grace note of a flam
HOP = 44
clip = lambda v, a, b: float(min(b, max(a, v)))

def load(p):
    sr, x = wavfile.read(p); assert x.dtype == np.int16 and sr == 44100, 'export as 16-bit WAVE, 44.1 kHz'
    return sr, x / 32768.

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('full'); ap.add_argument('drums'); ap.add_argument('out')
    ap.add_argument('--bpm', type=float, default=110); ap.add_argument('--bars', type=int, default=24)
    ap.add_argument('--lift', type=float, default=0.7, help='how much of the drum track is added on top of the song')
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    sr, full = load(a.full); sr, drums = load(a.drums); m = drums.mean(1); fr = sr / HOP; st = 60 / a.bpm / 4
    lead = 60 / a.bpm                                                # one silent beat, so the sticks can rise

    def env(lo, hi, win):
        y = sig.sosfiltfilt(sig.butter(4, [lo, hi], 'band', fs=sr, output='sos'), m) ** 2; n = int(win * sr)
        return 10 * np.log10(np.convolve(y, np.ones(n) / n, 'same')[::HOP] + 1e-10)
    B = {'lo': env(35, 80, .012), 'sn': env(150, 260, .008), 'mid': env(2000, 7000, .003), 'hf': env(12000, 18000, .003)}
    at = lambda b, t: float(B[b][min(int(t * fr), len(B[b]) - 1)])

    def onsets(e, rise, floor, back=.014, gap=.03):
        n = int(back * fr); d = e[n:] - np.minimum.reduce([e[i:len(e) - n + i] for i in range(0, n // 2 + 1)]); d = np.concatenate([np.zeros(n), d]); out = []
        for i in sig.find_peaks(d, height=rise, distance=int(gap * fr))[0]:
            j = max(0, i - n); mx = e[i:i + int(.025 * fr)].max()
            if mx >= floor: out.append(((j + int(np.argmax(np.diff(e[j:i + 3])))) / fr, float(mx)))
        return out
    on = {'lo': onsets(B['lo'], 8, -40), 'sn': onsets(B['sn'], 8, -45), 'mid': onsets(B['mid'], 7, -62), 'hf': onsets(B['hf'], 6, -66)}
    groups = []
    for t, b in sorted((t, b) for b, l in on.items() for t, _ in l):
        if groups and t - groups[-1][0][0] < .022: groups[-1].append((t, b))
        else: groups.append([(t, b)])
    def place(t):
        p = t / st; bar = int((p + .3) // 16); return bar + 1, p - bar * 16
    cand = [0.0]                                                     # the first hit starts with the file
    for g in groups:
        ts = [t for t, b in g if b in ('mid', 'hf')]
        if ts and not any(place(min(ts))[0] == b and abs(place(min(ts))[1] - k) < .05 for b, k in SKIP): cand.append(min(ts))
    loud = list(cand)
    for t, mx in on['sn']:                                           # quiet strokes, seen only in the snare's own band
        j = int(t * fr)
        if mx > -29.5 and mx - B['sn'][max(0, j - int(.012 * fr))] > 12 and B['lo'][j:int((t + .03) * fr)].max() < -25 and min(abs(t - c) for c in loud) > .06: cand.append(t)

    hits = []; seen = -1
    for t in sorted(cand):
        if seen >= 0 and t - seen < .05: continue
        bar, pos = place(t); k = int(round(pos))
        pk = {b: float(B[b][int(max(0, t - .003) * fr):int((t + .03) * fr)].max()) for b in B} if t > 0 else {'lo': -12, 'sn': -30, 'mid': -25, 'hf': -40}
        tom = TOM.get((bar, k)); crash = CRASH.get(bar) if k == 0 else None; out = []
        if pk['lo'] > -20: out.append((0, clip(.95 + (pk['lo'] + 11) * .07, .45, 1), None))
        snare = None
        if tom is None and pk['sn'] > -29 and not (pk['lo'] > -20 and pk['sn'] < -24):
            snare = 'rim' if pk['mid'] > -16 else 'ghost' if pk['sn'] < -17.5 else 'center'
            out.append((1, .97 if snare == 'rim' else clip(1 + (pk['sn'] + 9) * .045, .2, 1), snare))
        if tom: out.append((tom, .85, None))
        if crash: out.append((crash, .95, None))
        if k % 2 == 0 and abs(pos - k) < .2 and not crash and tom is None and pk['hf'] > -57 and snare != 'rim' and not (snare and pk['hf'] < -43):
            is_open = at('hf', t + .11) - pk['hf'] > -11 and at('hf', t + .24) - pk['hf'] > -20 and bar not in CRASH
            out.append((3 if is_open else 2, clip(.85 + (pk['hf'] + 37) * .03, .35, .95), None))
        if not out: continue
        seen = t
        for c, v, art in out: hits.append([round(t + .0015 + lead, 4), c, round(v, 3)] + ([art] if art else []))

    def write(x, name, fx):
        x = x.copy(); n = int(.002 * sr); x[:n] *= np.linspace(0, 1, n)[:, None]
        n = int(2.6 * sr); x[-n:] *= (np.cos(np.linspace(0, np.pi, n)) * .5 + .5)[:, None]
        x = np.concatenate([np.zeros((int(round(lead * sr)), 2)), x]) * .5
        tmp = os.path.join(a.out, 'mix.wav'); wavfile.write(tmp, sr, x.astype(np.float32))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', fx, '-codec:a', 'libmp3lame', '-b:a', '160k', os.path.join(a.out, name)], check=True); os.remove(tmp)
    limiter = 'aresample=176400,alimiter=limit=0.87:attack=3:release=70:level=false,aresample=44100'    # delays by 3 ms: both files go through it
    write(full + a.lift * drums, 'demo.mp3', 'volume=3dB,' + limiter)
    write(drums, 'drums.mp3', 'volume=5dB,' + limiter)
    # where the sound starts in the finished file: app.js (demoInTime) compares it with what the browser decodes
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(a.out, 'demo.mp3'), '-f', 'f32le', '-ac', '2', '-ar', '44100', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)
    first = round(float(np.argmax(np.abs(x.sum(1)) >= .1)) / 44100, 4)
    json.dump({'about': 'StikkoDrum demo song, made in GarageBand by the project owner (December 2026). The hits were read from the drum track alone by tools/demo/from_garageband.py.',
               'bpm': a.bpm, 'first': first, 'beats': [round(lead + i * 60 / a.bpm, 4) for i in range(a.bars * 4)], 'hits': hits}, open(os.path.join(a.out, 'demo.json'), 'w'), separators=(',', ':'))
    print(len(hits), 'hits', dict(collections.Counter(h[1] for h in hits)))

if __name__ == '__main__': main()
