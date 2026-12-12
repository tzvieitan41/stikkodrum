"""Turns hit corrections that testers sent by e-mail (StikkoDrum corrections v3) into training rows.

Usage: python3 tools/bench/corrections_rows.py mails/*.txt > corrections.csv
then:  python3 tools/bench/train_egmd.py ... --extra corrections.csv:5

Each input file is an e-mail's text (or a saved .txt). Every line "time before>after x1,...,x46" becomes one row
in the training-row format (id, time, 46 numbers, 9 labels): the labels are the drums the tester marked ('-' =
no hit there: a negative example). Lines without the 46 numbers (a hit the detector never heard) are skipped.
"""
import re, sys

LINE = re.compile(r'^\s*(\d+(?:\.\d+)?)\s+([0-8]*|-)>([0-8]*|-)\s+([-\d.,e]+)\s*$')
rows = skipped = 0
for path in sys.argv[1:]:
    song, app = 'unknown', '?'
    for line in open(path, encoding='utf-8', errors='replace'):
        line = line.replace('‏', '').replace('‎', '').strip().lstrip('>').strip()   # quoted replies, RTL marks
        if line.startswith('song '):
            song = line.split()[1]
        elif line.startswith('app '):
            app = line.split()[1]
        m = LINE.match(line)
        if not m:
            continue
        t, after, x = m.group(1), m.group(3), m.group(4).split(',')
        if len(x) != 46:
            skipped += 1
            continue
        y = [0] * 9
        for ch in after.replace('-', ''):
            y[int(ch)] = 1
        print(','.join(['corr|' + song + '|' + app, t] + x + [str(v) for v in y]))
        rows += 1
print(f'{rows} rows, {skipped} lines without the 46 numbers skipped', file=sys.stderr)
