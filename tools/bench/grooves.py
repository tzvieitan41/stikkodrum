"""The performances of the Groove MIDI Dataset (Magenta, CC BY 4.0) as plain note lists: grooves.json
 {"sets":[{"id","split","style","bpm","ts","type","notes":[[t,note,vel],...]}]}. They were played to a metronome that
 starts at 0, so the true beats are known: k*60/bpm. For measuring the beat tracker and the notation."""
import csv, io, json, sys, urllib.request, zipfile
sys.path.insert(0, 'tools/bench')
from egmd_fetch import read_midi_notes
U = 'https://storage.googleapis.com/magentadata/datasets/groove/groove-v1.0.0-midionly.zip'
z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(U, timeout=120).read()))
names = z.namelist(); info = [n for n in names if n.endswith('info.csv')][0]; pre = info[:-len('info.csv')]
out = []
for r in csv.DictReader(io.TextIOWrapper(z.open(info), 'utf-8')):
    if float(r['duration']) < 25: continue
    notes = read_midi_notes(z.read(pre + r['midi_filename']))
    out.append({'id': r['id'], 'split': r['split'], 'style': r['style'], 'bpm': float(r['bpm']), 'ts': r['time_signature'],
                'type': r['beat_type'], 'notes': [[round(n[0], 4), n[1], n[2]] for n in notes]})
json.dump({'sets': out}, open(sys.argv[1], 'w'), separators=(',', ':'))
print(len(out), 'performances', round(sum(o['notes'][-1][0] for o in out) / 60), 'minutes')
