// The song's own toms (songToms in the worker): a made song with a snare and three toms, panned, where the model wrote most of the toms as snare.
//   node test/own-toms.js
const fs = require('fs'), path = require('path'); const h = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const cut = (a, b) => h.slice(h.indexOf(a), h.indexOf(b, h.indexOf(a))); const HOP = 1, SR = 44100;
eval(cut('function songToms(', '\nfunction analyze(') + ';global.songToms=songToms;'); let bad = 0; const check = (n, ok, x) => { console.log((ok ? 'ok   ' : 'FAIL ') + n, x === undefined ? '' : x); if (!ok) bad++; };
const sr = SR / 8, TOM = { 4: [190, .9, .1], 5: [140, .5, .5], 6: [96, .1, .9] };
function make(only) { const L = new Float32Array(sr * 80 | 0), R = new Float32Array(L.length), ev = [], hits = [], P = [], real = []; let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647 - .5;
  const put = (t, f, fall, l, q, noise) => { let ph = 0; for (let i = 0; i < sr * .35; i++) { const u = i / sr, g = Math.exp(-u / .13) * .3; ph += 2 * Math.PI * f * (1 - fall * (1 - Math.exp(-u / .05))) / sr; const v = Math.sin(ph) * g + rnd() * noise * Math.exp(-u / .06); L[(t * sr | 0) + i] += v * l; R[(t * sr | 0) + i] += v * q; } };
  const add = (t, d, w, f, fall, l, q, noise) => { put(t, f, fall, l, q, noise); ev.push({ t: t * SR }); hits.push({ t: ev[ev.length - 1].t / SR, d: w }); const p = [0, w === 1 ? .9 : .1, 0, 0, 0, 0, 0, 0, 0]; if (w > 3) p[w] = .8; P.push(p); real.push(d); };
  for (let b = 0; b < 36; b++) { const t = 1 + b * 2; add(t + .5, 1, 1, 207, .01, .7, .7, .25);
    if (!only && b % 4 === 3) [4, 4, 5, 6].forEach((d, i) => { const T = TOM[d], written = b % 8 === 3 && i > 0 ? (d === 5 ? 4 : d) : 1; add(t + 1 + i * .25, d, written, T[0], .2, T[1], T[2], .03); }); else add(t + 1.5, 1, 1, 207, .01, .7, .7, .25); }
  const out = songToms(ev, hits, P, { sr, ch: [L, R] }), now = hits.map(h => h.d); out.forEach(o => { now[o[0]] = o[1]; }); return { now, real }; }
const a = make(false), toms = a.real.map((d, i) => [d, a.now[i]]).filter(x => x[0] > 3), sn = a.real.map((d, i) => [d, a.now[i]]).filter(x => x[0] === 1);
check('every tom has its own name', toms.every(x => x[0] === x[1]), toms.filter(x => x[0] === x[1]).length + '/' + toms.length + ' ' + toms.map(x => x.join('>')).join(' ')); check('no snare became a tom', sn.every(x => x[1] === 1));
const b = make(true); check('a song without toms stays without', b.now.every(d => d === 1)); process.exit(bad ? 1 : 0);
