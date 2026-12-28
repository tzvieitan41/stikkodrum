"""Packs of real acoustic drum kits for training and test songs (sampled.py plays E-GMD's performances on them).

The hit model had heard E-GMD's 43 electronic kits and drums made in code (produced.py). On acoustic kits it had never
heard its F1 falls from 89 to 68, mostly a quiet hi-hat under the kick and the snare (December 2026).
Every kit here is a free recording: CC0, public domain or CC BY 4.0 (credits in the pack's json and in CREDITS.md).
From each: up to TAKES strokes of every drum, soft to loud, the microphones mixed (overheads and close), cut at the
stroke, as one Ogg file and a json index.   usage: python kitpack.py KIT OUT_DIR   (needs git, ffmpeg, soundfile)"""
import json, os, re, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
SR = 44100
LEN = dict(kick=.9, snare=.9, hhc=.6, hho=1.6, hhh=1.4, chick=.4, t1=1.5, t2=1.6, ft=1.8, ride=2.6, bell=2.6, crash=3.6)
TAKES = dict(kick=28, snare=36, hhc=36, hho=28, hhh=28, chick=12, t1=18, t2=18, ft=18, ride=20, bell=8, crash=16)
S = 'https://github.com/sfzinstruments/'
def giz(kit, name, close, cg=1.0, oh=0.8):
    r = 'DrumGizmo/%s/Samples/%s/(\\d+)-[^/]*-%s\\.flac$' % (kit, name, close)
    def mics(p):
        q = lambda m: p[:p.rfind('-')] + '-' + m + '.flac'
        out = [(p, cg, 0), (q('OHL'), oh, -1), (q('OHR'), oh, 1)]
        if close == 'Snare_top': out.append((q('Snare_bottom'), 0.4 * cg, 0))
        return out
    return r, mics
RU = 'Samples/%s/(%s)/%s/[^/]*$'
def last(p, a, b): i = p.rfind('/' + a + '/'); return p[:i] + '/' + b + p[i + len(a) + 1:]
def rusty(d, art, close, extra=(), cg=1.0, oh=.8): return RU % (d, art, close), (lambda p: [(p, cg, 0), (last(p, close, 'oh'), oh, 0)] + [(last(p, close, e), g, 0) for e, g in extra])
def unruly(d, names, close, cg=1.0, oh=.8, stereo=True, extra=()):
    r = 'Samples/%s/%s/rr\\d/(%s)_vl[^/]*$' % (d, close, names)
    def mics(p):
        q = lambda m: p.replace('/' + close + '/', '/%s/' % m)
        return [(p, cg, 0)] + ([(q('ohl'), oh, -1), (q('ohr'), oh, 1)] if stereo else [(q('oh'), oh, 0)]) + [(q(e), g, 0) for e, g in extra]
    return r, mics
def virt(d, names, close, cg=1.0, oh=.9):
    r = 'Samples/%s/%s/%s_%s_(%s)_vl[^/]*$' % (close, d, close, d, names)
    def mics(p):
        q = lambda m: p.replace('Samples/%s/' % close, 'Samples/%s/' % m).replace('/%s_%s_' % (close, d), '/%s_%s_' % (m, d))
        return [(p, cg, 0), (q('oh'), oh, 0)] + ([(q('mid'), .3, 0)] if close != 'mid' else [])
    return r, mics
SM = 'Samples/SMD.*'
one = lambda p: [(p, 1.0, 0)]
def gogo(names, close=(), oh=.7, front=.8):
    return r'Samples/front_mic/(?:%s)_vl\d+_rr\d+[^/]*wav$' % names, (lambda p: [(p, front, 0)] + [(p.replace('front_mic', m), g, 0) for m, g in (('oh_mic', oh),) + tuple(close)])
def swirl(d, extra=()): return r'Samples/%s/[^/]*wav$' % d, (lambda p: [(p, 1.0, 0)] + [(p.replace(a, b), g, 0) for a, b, g in extra])
KITS = {
  'rusty': dict(repo=S + 'karoryfer.big-rusty-drums', licence='CC0 1.0', by='Karoryfer Samples, Big Rusty Drums', pieces=dict(
      kick=rusty('kick_24', 'kick', 'kick', [('sn', .3)]), snare=rusty('snare_14', 'center|tcenter|rimshot|edge', 'top', [('btm', .4)]),
      hhc=rusty('hihat_14', 'tc|cl|tc_s|cl_s', 'cl', cg=.6), hho=rusty('hihat_14', 'lc|qo|ho|open|qo_s', 'cl', cg=.6), hhh=rusty('hihat_14', 'lc|qo|ho|qo_s', 'cl', cg=.6), chick=rusty('hihat_14', 'chik', 'cl'),
      t1=rusty('tom_14', 'center', 'cl'), t2=rusty('tom_15', 'center', 'cl'), ft=rusty('tom_(?:18|22)', 'center', 'cl'),
      ride=rusty('ride_22', 'rd', 'cl', cg=.5), bell=rusty('ride_22', 'bl', 'cl', cg=.5), crash=rusty('crash_(?:sizzle_)?17', 'cr', 'cl', cg=.5))),
  'unruly': dict(repo=S + 'karoryfer.unruly-drums', licence='CC0 1.0', by='Karoryfer Samples, Unruly Drums', pieces=dict(
      kick=unruly('k20', 'kick_clean|kick_dirty', 'in', stereo=False, extra=[('out', .7)]), snare=unruly('s1[34]', 's1[34]_(?:center|rimshot|edge|sstick)', 'top', extra=[('btm', .4)]),
      hhc=unruly('h14', 'hh_(?:tight|closed)_(?:tip|shank)', 'cl', cg=.6), hho=unruly('h14', 'hh_(?:loose|quarter|half|open)_(?:tip|shank)', 'cl', cg=.6), hhh=unruly('h14', 'hh_(?:loose|quarter|half)_(?:tip|shank)', 'cl', cg=.6), chick=unruly('h14', 'hh_footchik', 'cl'),
      t1=unruly('s13', 's13_tom_(?:clean|dirty)', 'top'), t2=unruly('s14', 's14_tom_(?:clean|dirty)', 'top'), ft=unruly('s22', 's22_tom_(?:clean|dirty)', 'top'),
      ride=unruly('r20', 'ride_bow', 'cl', cg=.5, stereo=False), bell=unruly('r20', 'ride_bell', 'cl', cg=.5, stereo=False), crash=unruly('c16', 'cr_(?:edge|bow)', 'cl', cg=.5, stereo=False))),
  'virtuosity': dict(repo=S + 'virtuosity_drums', licence='CC0 1.0', by='Versilian Studios, Virtuosity Drums', pieces=dict(
      kick=virt('kick', 'snon|snoff', 'kickmic'), snare=virt('snare', 'center|offcenter|rimshot|crossstick', 'snaremic', cg=.7),
      hhc=virt('hh', 'closed', 'mid', cg=.4), hho=virt('hh', 'half|34|open', 'mid', cg=.4), hhh=virt('hh', 'half|34', 'mid', cg=.4), chick=virt('hh', 'pedal', 'mid'),
      t1=virt('htom', 'center|offcenter', 'mid', cg=.6), t2=None, ft=virt('ltom', 'center|offcenter', 'mid', cg=.6),
      ride=virt('ride', 'ride', 'mid', cg=.4), bell=virt('ride', 'bell', 'mid', cg=.4), crash=virt('crash', 'crash|sizzle', 'mid', cg=.4))),
  'drs': dict(repo=S + 'DrumGizmo.DRSKit', licence='CC BY 4.0', by='DrumGizmo team, DRSKit', pieces=dict(
      kick=giz('DRSKit', 'Kdrum_with(?:out)?_contact', 'Kdrum_front'), snare=giz('DRSKit', 'Snare(?:_rim)?', 'Snare_top'),
      hhc=giz('DRSKit', 'Hihat_closed(?:_shank)?', 'Hihat', cg=.5), hho=giz('DRSKit', 'Hihat_(?:semi_open|open|open_tip)', 'Hihat', cg=.5), hhh=giz('DRSKit', 'Hihat_semi_open', 'Hihat', cg=.5), chick=giz('DRSKit', 'Hihat_foot', 'Hihat'),
      t1=giz('DRSKit', 'Tom1', 'Tom1'), t2=giz('DRSKit', 'Tom2', 'Tom2'), ft=giz('DRSKit', 'Tom3', 'Tom3'),
      ride=giz('DRSKit', 'Ride_(?:tip|shank)', 'Ride', cg=.4), bell=giz('DRSKit', 'Ride_(?:tip|shank)_bell', 'Ride', cg=.4), crash=giz('DRSKit', 'Crash_(?:left|right)_(?:shank|tip)', 'Ride', cg=.2, oh=1.0))),
  'muldjord': dict(repo=S + 'DrumGizmo.MuldjordKit', licence='CC BY 4.0', by='Lars Muldjord and the DrumGizmo team, MuldjordKit', pieces=dict(
      kick=giz('MuldjordKit', 'KdrumR', 'KdrumR'), snare=giz('MuldjordKit', 'Snare', 'Snare_top'),
      hhc=giz('MuldjordKit', 'HihatClosed', 'Hihat', cg=.5), hho=giz('MuldjordKit', 'HihatOpen', 'Hihat', cg=.5), chick=None,
      t1=giz('MuldjordKit', 'Tom1', 'Tom1'), t2=giz('MuldjordKit', 'Tom[23]', 'Tom2'), ft=giz('MuldjordKit', 'Tom4', 'Tom4'),
      ride=giz('MuldjordKit', 'RideR', 'RideR', cg=.4), bell=giz('MuldjordKit', 'RideRBell', 'RideR', cg=.4), crash=giz('MuldjordKit', 'Crash[LR]', 'RideL', cg=.2, oh=1.0))),
  'sm': dict(repo=S + 'SMDrums', licence='public domain', by='Scott McLean, Tod Stillwell, Suleiman Ali, SM Drums', pieces=dict(
      kick=(SM + 'Kik_Stereo/.*wav$', one), snare=(SM + '(?:Snare65_Reg_Stereo|Snare67_NR_Stereo|SMD_Snr_Str_HyB\\d \\(Samples\\)|SideStick_Stereo)/.*wav$', one),
      hhc=(SM + '(?:01 Hat Tight 1|Hi-Hat Clsd#2 \\(Samples\\))/.*wav$', one), hho=(SM + '(?:02 Hat, Loose|03 Hat, Open)/.*wav$', one), hhh=(SM + '02 Hat, Loose/.*wav$', one), chick=(SM + '05 Hat, Foot/.*wav$', one),
      t1=(SM + '/Tom1/.*wav$', one), t2=(SM + '/Tom[23]/.*wav$', one), ft=(SM + '/Tom4/.*wav$', one),
      ride=(SM + 'Ride (?:17|20) \\(Samples\\)/.*wav$', one), bell=(SM + 'Ride (?:17|20) Bell \\(Samples\\)/.*wav$', one), crash=(SM + '/Crash 1\\d \\(Samples\\)/.*wav$', one))),
}
KITS['gogodze'] = dict(repo=S + 'karoryfer.gogodze-phu-vol-ii', licence='CC0 1.0', by='Karoryfer Samples, Gogodze Phu Vol II', pieces=dict(
    kick=gogo('ks', [('kick_mic', 1.0)]), snare=gogo('sc|se|ss', [('snare_mic', .8)]), hhc=gogo('hc|ht'), hho=gogo('ho|hh|hl'), hhh=gogo('hh|hl'), chick=gogo('hf'), t1=gogo('th'), t2=gogo('tm'), ft=gogo('tl'), ride=None, bell=None, crash=None))
KITS['swirly'] = dict(repo=S + 'karoryfer.swirly-drums', licence='CC0 1.0', by='Karoryfer Samples, Swirly Drums (brushes)', pieces=dict(
    kick=(r'Samples/marching_kick/[^/]*_beater.wav$', lambda p: [(p, 1.0, 0), (p.replace('_beater', '_reso'), .8, 0)]), snare=(r'Samples/snare_(?:main|edge|dig)/[^/]*_top.wav$', lambda p: [(p, 1.0, 0), (p.replace('_top', '_btm'), .4, 0)]),
    hhc=swirl('hat_(?:closed|tight)'), hho=swirl('hat_(?:open|half|quarter)'), hhh=swirl('hat_(?:half|quarter|sizzling)'), chick=swirl('hat_foot'), t1=swirl('tom_(?:vhi|mhi)'), t2=swirl('tom_mlow'), ft=swirl('tom_floor'), ride=swirl('ride'), bell=None, crash=swirl('crash(?:_broken)?')))
def sh(*a, **k): return subprocess.run(a, check=True, stdout=subprocess.PIPE, **k).stdout.decode()
def spread(paths, k):
    """k of them, over every soft-to-loud step the names count"""
    key = lambda p: [int(x) if x.isdigit() else x for x in re.split(r'(\d+)', p.rsplit('/', 1)[1])]
    paths = sorted(paths, key=key)
    return paths if len(paths) <= k else [paths[int(i)] for i in np.linspace(0, len(paths) - 1, k)]
def read(path):
    x, sr = sf.read(path, dtype='float32', always_2d=True); x = x[:int(5 * sr), :2]
    if sr != SR: g = np.gcd(sr, SR); x = resample_poly(x, SR // g, sr // g, axis=0).astype(np.float32)
    return x if x.shape[1] == 2 else np.repeat(x, 2, 1)
def check(root):   # python kitpack.py check CLONES: do the names match, without downloading the sounds
    for name, K in KITS.items():
        files = sh('git', '-C', os.path.join(root, K['repo'].rsplit('/', 1)[1]), 'ls-tree', '-r', '-z', '--name-only', 'HEAD').split('\0'); have = set(files); o = []
        for piece, spec in K['pieces'].items():
            if spec is None: o.append(piece + ' -'); continue
            m = [f for f in files if re.search(spec[0], f)]; mm = [[x[0] in have for x in spec[1](p)] for p in m]; o.append('%s %d x%s' % (piece, len(m), sorted({sum(q) for q in mm})) + ('' if all(all(q) for q in mm) else ' MISSING ' + str([x[0] for p, q in zip(m, mm) for x, k in zip(spec[1](p), q) if not k][:1])))
        print(name, '|', ' | '.join(o))
def main():
    if sys.argv[1] == 'check': return check(sys.argv[2])
    name, out = sys.argv[1:3]; K = KITS[name]; os.makedirs(out, exist_ok=True); d = os.path.join(tempfile.mkdtemp(), 'kit')
    sh('git', 'clone', '-q', '--filter=blob:none', '--no-checkout', '--depth', '1', K['repo'], d); files = sh('git', '-C', d, 'ls-tree', '-r', '-z', '--name-only', 'HEAD').split('\0'); have = set(files)
    want, plan = set(), {}
    for piece, spec in K['pieces'].items():
        if spec is None: continue
        rx, mics = spec; main_ = [f for f in files if re.search(rx, f)]; assert main_, (name, piece, 'no files')
        takes = []
        for p in spread(main_, TAKES[piece]):
            m = [x for x in mics(p) if x[0] in have]; takes.append(m); want.update(x[0] for x in m)
        plan[piece] = takes; print(piece, len(main_), 'files,', len(takes), 'takes of', len(takes[0]), 'microphones', flush=True)
    with open(d + '.txt', 'wb') as f: f.write(b'\0'.join(p.encode() for p in sorted(want)))
    sh('git', '-C', d, 'checkout', 'HEAD', '--pathspec-from-file=' + d + '.txt', '--pathspec-file-nul'); print(len(want), 'files', flush=True)
    audio, index, pos = [], {}, 0
    for piece, takes in plan.items():
        got = []
        for mics in takes:
            try: xs = [(read(os.path.join(d, p)), g, pan) for p, g, pan in mics]
            except Exception as e: print('skip', mics[0][0], repr(e)[:100]); continue
            n = min(len(x) for x, _, _ in xs); y = np.zeros((n, 2), np.float32)
            for x, g, pan in xs: y += g * x[:n] * (np.array([1, 1]) if pan == 0 else np.array([1, 0]) if pan < 0 else np.array([0, 1]))
            e = np.abs(y).max(1); pk = e.max()
            if pk < 1e-4: continue
            s = max(0, int(np.argmax(e > .1 * pk)) - int(.0015 * SR)); y = y[s:s + int(LEN[piece] * SR)].copy()    # the stroke starts here
            f = min(len(y), int(.15 * LEN[piece] * SR)); y[-f:] *= np.linspace(1, 0, f)[:, None]
            r = float(np.sqrt((y[:int(.05 * SR)] ** 2).mean())); got.append((r, y))
        got.sort(key=lambda q: q[0]); index[piece] = []
        for r, y in got: index[piece].append(dict(at=pos, n=len(y), db=round(20 * np.log10(r + 1e-9), 1))); audio.append(y); pos += len(y)
        print(piece, len(got), 'takes, %.1f to %.1f dB' % (index[piece][0]['db'], index[piece][-1]['db']), flush=True)
    a = np.concatenate(audio); g = float(.95 / np.abs(a).max()); a *= g
    for t in sum(index.values(), []): t['db'] = round(t['db'] + 20 * np.log10(g), 1)
    sf.write(os.path.join(out, name + '.flac'), a, SR, subtype='PCM_16'); sh('ffmpeg', '-v', 'error', '-y', '-i', os.path.join(out, name + '.flac'), '-c:a', 'libvorbis', '-q:a', '8', os.path.join(out, name + '.ogg')); os.remove(os.path.join(out, name + '.flac'))
    json.dump(dict(kit=name, source=K['repo'], licence=K['licence'], by=K['by'], rate=SR, pieces=index), open(os.path.join(out, name + '.json'), 'w'))
    print(name, 'pack', round(os.path.getsize(os.path.join(out, name + '.ogg')) / 1e6, 1), 'MB,', round(len(a) / SR), 's')
if __name__ == '__main__': main()
