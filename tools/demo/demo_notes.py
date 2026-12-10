"""The demo drummer's MIDI notes with their note numbers, so the demo can show HOW the snare and ride were
struck (rimshot 40, cross-stick 37, ride bell 53, ride edge 59). Picks the same performance as make_demo.py.
Usage: python3 demo_notes.py OUT.json"""
import csv, io, json, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'bench'))
from egmd_fetch import open_archive, read_midi_notes

z = open_archive(); names = z.namelist()
csv_name = next(n for n in names if n.endswith('.csv')); prefix = csv_name.rsplit('/', 1)[0] + '/' if '/' in csv_name else ''
rows = list(csv.DictReader(io.StringIO(z.read(csv_name).decode('utf-8'))))
ok = lambda r: (r['beat_type'] == 'beat' and r['time_signature'] == '4-4' and 95 <= float(r['bpm'] or 0) <= 125
                and float(r['duration'] or 0) >= 50 and r['style'].split('/')[0] in ('rock', 'pop', 'funk', 'soul'))
by_perf = {}
for r in rows:
    if ok(r): by_perf.setdefault(r['midi_filename'].rsplit('_', 1)[0], []).append(r)
best = sorted(by_perf.values(), key=lambda v: (-(v[0]['style'].startswith('rock')), -len(v)))[0]
out = {}
for r in best:
    if r['kit_name'] in out: continue
    out[r['kit_name']] = {'source': r['audio_filename'], 'notes': [[round(t, 4), n, v] for t, n, v in read_midi_notes(z.read(prefix + r['midi_filename']))]}
json.dump(out, open(sys.argv[1], 'w'))
print('kits', list(out), 'notes', len(next(iter(out.values()))['notes']))
