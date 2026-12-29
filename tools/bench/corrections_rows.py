"""Turns hit corrections that testers sent by e-mail (StikkoDrum corrections v3) into training rows.

Usage: python3 tools/bench/corrections_rows.py mails/*.txt > corrections.csv          (46 numbers: the plain model)
       python3 tools/bench/corrections_rows.py --ctx mails/*.txt > corrections-ctx.csv (144 numbers: the context model)
       python3 tools/bench/corrections_rows.py --rel mails/*.txt > corrections-rel.csv (140 numbers: the song-relative model)
then:  python3 tools/bench/train_egmd.py ... --extra corrections.csv:5
       python3 tools/bench/train_ctx.py ... --extra-rows corrections-ctx.csv:5

Each input file is an e-mail's text (or a saved .txt). Every line "time before>after x1,...,x46" becomes one row
in the training-row format (id, time, numbers, 9 labels): the labels are the drums the tester marked ('-' = no hit
there: a negative example). Since 0.18.6 a line holds 144 numbers (46 of the hit, 46 of the attack before, 46 of the
one after, 6 gaps); the first 46 are what the plain model hears. Lines with too few numbers are skipped.
Since 0.19.0 the header may also hold "song-snare" and "song-kick" (46 numbers each, the song's own snare and kick);
--rel builds the song-relative model's 140 inputs from them (zeros and a 0 flag where the mail has none).
Since 1.7.1 a line ends with "|" and 18 numbers from 0 to 100: how sure the model was of each of the nine drums, at first and after
its second look (for thresholds and rules; not used here).
"""
import re, sys

LINE = re.compile(r'^\s*(\d+(?:\.\d+)?)\s+([0-8]*|-)>([0-8]*|-)\s+([-\d.,e]+)(?:\|([\d,]+))?\s*$')
ctx = '--ctx' in sys.argv
relm = '--rel' in sys.argv
rows = skipped = 0
for path in [a for a in sys.argv[1:] if a not in ('--ctx', '--rel')]:
    song, app, tmpl = 'unknown', '?', {}
    for line in open(path, encoding='utf-8', errors='replace'):
        line = line.replace('‏', '').replace('‎', '').strip().lstrip('>').strip()   # quoted replies, RTL marks
        if line.startswith('song '):
            song = line.split()[1]
        elif line.startswith('app '):
            app = line.split()[1]
        elif line.startswith('song-snare ') or line.startswith('song-kick '):
            k, v = line.split(None, 1); v = v.split(',')
            if len(v) == 46: tmpl[k] = [float(a) for a in v]
        m = LINE.match(line)
        if not m:
            continue
        t, after, x = m.group(1), m.group(3), m.group(4).split(',')
        if len(x) not in (46, 144) or (ctx and len(x) != 144):
            skipped += 1
            continue
        x = x if ctx else x[:46]
        if relm:
            own = [float(a) for a in x[:46]]
            for k in ('song-snare', 'song-kick'):
                T = tmpl.get(k)
                x = x + ([f'{a - b:.4f}' for a, b in zip(own, T)] if T else ['0'] * 46)
            x = x + ['1' if 'song-snare' in tmpl else '0', '1' if 'song-kick' in tmpl else '0']
        y = [0] * 9
        for ch in after.replace('-', ''):
            y[int(ch)] = 1
        print(','.join(['corr|' + song + '|' + app, t] + x + [str(v) for v in y]))
        rows += 1
print(f'{rows} rows, {skipped} lines without enough numbers skipped', file=sys.stderr)
