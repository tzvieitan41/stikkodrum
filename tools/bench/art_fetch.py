"""Fetches E-GMD performances (Google, CC BY 4.0) for learning HOW a snare or ride was struck.

Like egmd_fetch.py, but the labels keep the MIDI note, because the note says the articulation:
  snare 38 head (center), 40 rimshot, 37 cross-stick;  ride 51 bow, 53 bell, 59 edge.
Performances with rimshots, cross-sticks, bell or edge notes are rare, so the MIDI files are read first
(they are tiny) and the sample takes every performance that has at least MIN_ART of them, plus some plain ones.

Usage: python3 art_fetch.py OUT_DIR --n 900 --seed 5 [--split train] [--max-dur 40] [--scan 6000]
Writes NAME.i16 (mono 16-bit, 22050 Hz) and NAME.json {"notes": [[time_s, note, velocity_0_1], ...], "kit": ...}
"""
import argparse, csv, io, json, os, random
import numpy as np
from egmd_fetch import read_midi_notes, to_mono_22050, audio_onsets, best_shift, open_archive

ART_NOTES = {37, 40, 53, 59}
KEEP = {36, 35, 38, 40, 37, 42, 22, 46, 26, 48, 50, 45, 47, 43, 58, 41, 51, 59, 53, 49, 55, 57, 52}
MIN_ART = 4


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--split', default='train')
    ap.add_argument('--n', type=int, default=900)
    ap.add_argument('--seed', type=int, default=5)
    ap.add_argument('--max-dur', type=float, default=40)
    ap.add_argument('--scan', type=int, default=6000, help='how many MIDI files to read while choosing')
    ap.add_argument('--plain', type=float, default=0.25, help='share of performances without special strokes')
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    z = open_archive()
    names = z.namelist()
    csv_name = next(n for n in names if n.endswith('.csv'))
    prefix = csv_name.rsplit('/', 1)[0] + '/' if '/' in csv_name else ''
    rows = list(csv.DictReader(io.StringIO(z.read(csv_name).decode('utf-8'))))
    col = lambda *keys: next(k for k in rows[0] if all(s in k.lower() for s in keys))
    c_split, c_audio, c_midi, c_kit, c_dur = col('split'), col('audio'), col('midi'), col('kit'), col('duration')
    pool = [r for r in rows if r[c_split] == a.split and r[c_audio] and 4 <= float(r[c_dur] or 0) <= a.max_dur]
    rnd = random.Random(a.seed)
    rnd.shuffle(pool)
    # the same MIDI performance was recorded on many kits: read each MIDI once
    midi_cache, art, plain = {}, [], []
    for r in pool[:a.scan]:
        m = r[c_midi]
        if m not in midi_cache:
            try:
                midi_cache[m] = read_midi_notes(z.read(prefix + m))
            except Exception as e:
                midi_cache[m] = None
        notes = midi_cache[m]
        if not notes:
            continue
        k = sum(1 for _, n, _ in notes if n in ART_NOTES)
        (art if k >= MIN_ART else plain).append(r)
        if len(art) >= a.n and len(plain) >= a.n:
            break
    n_plain = int(a.n * a.plain)
    chosen = art[:a.n - n_plain] + plain[:n_plain]
    print(f'scanned {len(midi_cache)} MIDI files: {len(art)} performances with special strokes, {len(plain)} plain; '
          f'fetching {len(chosen)}', flush=True)
    ok = 0
    for i, r in enumerate(chosen):
        name = f'art-{i:04d}'
        if os.path.exists(os.path.join(a.out, name + '.json')):
            ok += 1
            continue
        try:
            notes = midi_cache[r[c_midi]]
            x = to_mono_22050(z.read(prefix + r[c_audio]))
        except Exception as e:
            print('skip', r[c_audio], repr(e)[:160], flush=True)
            continue
        lab = [[round(t, 4), n, round(v / 127, 3)] for t, n, v in notes if n in KEEP]
        shift = best_shift([[t, 0, v] for t, n, v in lab], audio_onsets(x))
        if shift:
            lab = [[round(t + shift, 4), n, v] for t, n, v in lab if t + shift >= 0]
        (np.clip(x, -1, 1) * 32767).astype('<i2').tofile(os.path.join(a.out, name + '.i16'))
        json.dump({'notes': lab, 'kit': r[c_kit], 'source': r[c_audio], 'shift': shift},
                  open(os.path.join(a.out, name + '.json'), 'w'))
        ok += 1
        if i % 25 == 0:
            print(f'{i + 1}/{len(chosen)} {r[c_kit]} {len(lab)} notes', flush=True)
    print('done', ok, 'files', flush=True)


if __name__ == '__main__':
    main()
