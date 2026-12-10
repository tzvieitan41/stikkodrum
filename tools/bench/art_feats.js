// Rows for learning how a snare or ride was struck: runs the app's detector (drum-track mode) on each
// performance from art_fetch.py, and for every attack that lines up (within 30 ms) with a snare or ride note
// writes: file|kit, time, kind (snare/ride), MIDI note, velocity, the 46 numbers, the 25 articulation numbers.
// The level (25 numbers, index 20) is written relative to the median of that file's snare (or ride) attacks,
// the same way the app judges it within a song.
// Usage: node art_feats.js DATA_DIR OUT.csv
const fs = require('fs'), vm = require('vm'), path = require('path');
const [dir, outFile] = process.argv.slice(2);
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8').match(/<script id="dsp" type="text\/plain">([\s\S]*?)<\/script>/)[1];
const msgs = []; const ctx = { self: { postMessage: m => msgs.push(m) }, Math, Float32Array, Float64Array, Int16Array, Int8Array, Int32Array, Uint32Array, Object, Array, String, isFinite, Infinity, JSON };
vm.createContext(ctx); vm.runInContext(src, ctx);
const FPS = 22050 / 128, out = fs.createWriteStream(outFile);
const KIND = { 38: 'snare', 40: 'snare', 37: 'snare', 51: 'ride', 53: 'ride', 59: 'ride' };
const count = {}; let nf = 0;
for (const f of fs.readdirSync(dir).filter(f => /\.i16$/.test(f)).sort()) {
  const meta = JSON.parse(fs.readFileSync(path.join(dir, f.replace(/\.i16$/, '.json'))));
  const b = fs.readFileSync(path.join(dir, f)), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
  const x = Float32Array.from(new Int16Array(ab), v => v / 32768);
  msgs.length = 0; ctx.self.onmessage({ data: { samples: x, sr: 22050, stem: true, debug: true } });
  const done = msgs.find(m => m.type === 'done'); if (!done || !done.debug) { console.error('fail', f); continue; }
  const kit = (meta.kit || '').replace(/[,|\n]/g, ' ');
  const rows = { snare: [], ride: [] };
  done.debug.ev.forEach(e => {
    const t = e.t / FPS;
    for (const kind of ['snare', 'ride']) {
      let best = null;
      meta.notes.forEach(([lt, n, v]) => { if (KIND[n] === kind && Math.abs(lt - t) < 0.03 && (!best || Math.abs(lt - t) < Math.abs(best[0] - t))) best = [lt, n, v]; });
      if (best) rows[kind].push({ t, n: best[1], v: best[2], x: e.x, ax: e.ax.slice() });
    }
  });
  for (const kind of ['snare', 'ride']) {
    const r = rows[kind]; if (!r.length) continue;
    const lv = r.map(q => q.ax[20]).sort((a, b) => a - b), med = lv[lv.length >> 1];
    r.forEach(q => { q.ax[20] -= med; count[kind + q.n] = (count[kind + q.n] || 0) + 1;
      out.write([f + '|' + kit, q.t.toFixed(4), kind, q.n, q.v, ...q.x.map(v => +v.toFixed(5)), ...q.ax.map(v => +v.toFixed(5))].join(',') + '\n'); });
  }
  if (++nf % 50 === 0) console.log(nf, 'files', JSON.stringify(count));
}
out.end(); console.log('files', nf, JSON.stringify(count));
