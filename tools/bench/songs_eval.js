// The whole app on song-like material (egmd_songs.py): the page runs in a headless browser exactly as on a
// phone (drum separation, then detection), and what it draws is scored against the real drumming.
// Usage: node songs_eval.js DATA_DIR OUT_PREFIX [--rows rows.csv] [--crowd crowd.csv] [--models current,path/to/model.json,...]
//   --models: each entry is scored; "current" is the model in index.html, a .json is put in its place.
//   --rows:   also writes training rows from the drum-track attacks (46 numbers + 9 labels), first model only.
//   --crowd:  also writes the audience numbers of every half second (8 numbers + 1 = audience only, 0 = music,
//             2 = both), first model only: what the audience detector (CROWD in index.html) is trained on.
//   --hits FILE: also writes every drawn hit of every song (first model only).
//   --savestem DIR: writes the app's own drum track of every song there (16-bit mono wav, first model only).
//   --stem DIR: the drum track comes from DIR/<song>.wav (made elsewhere, e.g. by another separation model, or the
//             drums alone) instead of the app's own separation; everything after it runs as in the app.
// Needs the app served at http://localhost:8766/ (python3 -m http.server 8766 in the repo).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const S = require('./score.js');
const args = process.argv.slice(2), dir = args[0], out = args[1];
const opt = k => { const i = args.indexOf(k); return i > 0 ? args[i + 1] : null; };
const models = (opt('--models') || 'current').split(','), rowsFile = opt('--rows'), crowdFile = opt('--crowd'), stemDir = opt('--stem'), hitsFile = opt('--hits'), allHits = {}, saveStem = opt('--savestem');
if (saveStem) fs.mkdirSync(saveStem, { recursive: true });
const root = path.join(__dirname, '..', '..');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.wav') && !f.endsWith('.drums.wav')).sort();
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const results = {}, rowsOut = rowsFile ? fs.createWriteStream(rowsFile) : null, crowdOut = crowdFile ? fs.createWriteStream(crowdFile) : null;
  for (const [mi, m] of models.entries()) {
    let html = null;
    if (m !== 'current') {
      const s = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), mj = fs.readFileSync(m, 'utf8').trim();
      html = s.replace(/(\/\/ <model>[^\n]*\n)var MODEL=[\s\S]*?;\n(\/\/ <\/model>)/, (_, a, c) => a + 'var MODEL=' + mj + ';\n' + c);
    }
    const acc = S.newAcc(), ped = { tp: 0, fp: 0, fn: 0 }; let secs = 0, sepFail = 0; const t0 = Date.now(); const aud = { hits: 0, secs: 0, songs: 0 };
    for (const [i, f] of files.entries()) {
      const meta = JSON.parse(fs.readFileSync(path.join(dir, f.replace('.wav', '.json'))));
      const ctx = await b.newContext(stemDir ? { serviceWorkers: 'block' } : {}); const p = await ctx.newPage();   // the offline worker would fetch the drum track past the route
      if (html) await p.route('**/index.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
      await p.addInitScript(() => { localStorage.setItem('introSeen', '1'); });
      await p.goto('http://localhost:8766/index.html');
      if (stemDir) {
        const sd = path.join(stemDir, f.replace(/\.wav$/, '.drums.wav')), sp = fs.existsSync(sd) ? sd : path.join(stemDir, f);
        await p.route('**/__stem.wav', r => fs.existsSync(sp) ? r.fulfill({ status: 200, contentType: 'audio/wav', body: fs.readFileSync(sp) }) : r.fulfill({ status: 404, body: '' }));
        await p.evaluate(() => { window.separateDrums = function (buf) {   // a WAV (16-bit or 32-bit float) as the drum track
          return fetch('/__stem.wav').then(r => { if (!r.ok) throw new Error('no stem ' + r.status); return r.arrayBuffer(); }).then(ab => {
            const v = new DataView(ab); let p = 12, fmt = 1, ch = 2, sr = 44100, bits = 16, off = -1, len = 0;
            while (p + 8 <= ab.byteLength) { const id = String.fromCharCode(v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2), v.getUint8(p + 3)), sz = v.getUint32(p + 4, true);
              if (id === 'fmt ') { fmt = v.getUint16(p + 8, true); ch = v.getUint16(p + 10, true); sr = v.getUint32(p + 12, true); bits = v.getUint16(p + 22, true); if (fmt === 0xFFFE) fmt = v.getUint16(p + 32, true); }
              if (id === 'data') { off = p + 8; len = Math.min(sz, ab.byteLength - off); break; }
              p += 8 + sz + (sz & 1); }
            if (off < 0) throw new Error('no data chunk');
            const bps = bits / 8, n = Math.floor(len / (bps * ch)), b = S.ctx.createBuffer(2, n, sr);
            for (let c = 0; c < 2; c++) { const o = b.getChannelData(c), cc = Math.min(c, ch - 1);
              for (let i = 0; i < n; i++) { const q = off + (i * ch + cc) * bps; o[i] = fmt === 3 ? v.getFloat32(q, true) : v.getInt16(q, true) / 32768; } }
            return b; }).catch(e => { S.sepWhy = 'stem: ' + (e && e.message || e); return null; }); }; });
      }
      await p.setInputFiles('#file', path.join(dir, f));
      try { await p.waitForFunction(() => window.__drum && (__drum.hits.length > 0 || __drum.loading === false) && document.getElementById('overlay').hidden, { timeout: 600000 }); }
      catch (e) { console.error('timeout', f); await ctx.close(); continue; }
      const r = await p.evaluate(() => ({ hits: __drum.hits.map(h => ({ t: h.t, d: h.d, a: h.a, db: h.db, sp: h.sp })), raw: __drum.rawP, beats: (__drum.beats||[]).map(t => +(+t).toFixed(3)), down: __drum.down, tempi: __drum.tempi, ev: (__drum.stemEvents || []), sep: __drum.sepOk, why: window.S && S.sepWhy || '', dur: __drum.duration, crowd: __drum.crowd || [] }));
      if (saveStem && mi === 0) {
        const g = await p.evaluate(() => { const b = S.stem; if (!b) return null; const n = b.length, a = b.getChannelData(0), c = b.numberOfChannels > 1 ? b.getChannelData(1) : a, o = new Int16Array(n);
          for (let i = 0; i < n; i++) o[i] = Math.max(-32768, Math.min(32767, Math.round((a[i] + c[i]) * 16384))); const u = new Uint8Array(o.buffer); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return [b.sampleRate, btoa(t)]; });
        if (g) { const d = Buffer.from(g[1], 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(g[0], 24); h.writeUInt32LE(g[0] * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.writeFileSync(path.join(saveStem, f), Buffer.concat([h, d])); }
      }
      await ctx.close();
      secs += r.dur || 0; if (!r.sep) { if (sepFail < 5) console.error('no drum track', f, r.why); sepFail++; }
      // the hi-hat pedal (d 10) is scored on its own, against the songs' pedal times (30 ms, as the rows)
      const pHits = r.hits.filter(h => h.d === 10), pTrue = (meta.pedal || []).map(p => p[0]), used = new Set();
      pHits.forEach(h => { const k = pTrue.findIndex((t, i) => !used.has(i) && Math.abs(t - h.t) < 0.03); if (k >= 0) { used.add(k); ped.tp++; } else ped.fp++; });
      ped.fn += pTrue.length - used.size; r.hits = r.hits.filter(h => h.d !== 10);
      if (process.env.DUMP) console.log('DUMP ' + JSON.stringify([path.basename(m), f, r.hits.map(h => [+h.t.toFixed(3), h.d === 9 ? 8 : h.d].concat(h.d === 1 ? [h.a === 'ghost' ? 1 : 0, +(h.db || 0).toFixed(1), (h.sp || []).map(x => Math.round(100 * x))] : [])), meta.labels.map(l => [+l[0].toFixed(3), l[1], +(l[2] || 0).toFixed(2)]), r.raw, r.beats, r.down]));
      S.score(acc, meta.labels, r.hits); if (hitsFile && mi === 0) allHits[f] = r.hits;
      // concert recordings: hits drawn where there is only audience (before the music, and after it)
      const lv = meta.live, spans = lv ? [[0, lv.musicStart - 0.05]].concat(lv.outro > 0 ? [[lv.musicEnd + 0.3, r.dur || meta.duration]] : []) : [];
      if (lv) { aud.songs++; spans.forEach(([a, b]) => { if (b > a) { aud.secs += b - a; aud.hits += r.hits.filter(h => h.t >= a && h.t < b).length; } }); }
      if (crowdOut && mi === 0) r.crowd.forEach(c => {
        const a = c.t - 2, b = c.t + 2, ms = lv ? lv.musicStart : 0, me = lv ? lv.musicEnd : (r.dur || meta.duration);
        const lab = spans.some(([x, y]) => a >= x && b <= y) ? 1 : (a >= ms + 0.5 && b <= me) ? 0 : 2;
        crowdOut.write([f + '|' + (meta.kit || '').replace(/[,\n]/g, ' '), c.t, ...c.f, lab].join(',') + '\n'); });
      if (rowsOut && mi === 0) r.ev.forEach(e => { const y = new Array(9).fill(0); meta.labels.forEach(([lt, c]) => { if (Math.abs(lt - e.t) < 0.03) y[c] = 1; });
        rowsOut.write([f + '|' + (meta.kit || '').replace(/[,\n]/g, ' '), e.t.toFixed(4), ...e.x, ...y].join(',') + '\n'); });
      if (i % 10 === 0) console.log(m, `${i + 1}/${files.length}`, ((Date.now() - t0) / 1000).toFixed(0) + 's');
    }
    const pf = ped.tp ? 2 * ped.tp / (2 * ped.tp + ped.fp + ped.fn) : 0;
    results[m] = { pedal: { ...ped, precision: +(ped.tp / Math.max(1, ped.tp + ped.fp)).toFixed(3), recall: +(ped.tp / Math.max(1, ped.tp + ped.fn)).toFixed(3), f1: +pf.toFixed(3) }, summary: S.summary(acc), minutes: +(secs / 60).toFixed(1), sepFailed: sepFail, seconds: Math.round((Date.now() - t0) / 1000), audience: aud.songs ? { songs: aud.songs, seconds: Math.round(aud.secs), hits: aud.hits, perMinute: +(aud.hits / Math.max(1, aud.secs) * 60).toFixed(1) } : null };
  }
  if (hitsFile) fs.writeFileSync(hitsFile, JSON.stringify(allHits));
  if (rowsOut) rowsOut.end(); if (crowdOut) crowdOut.end();
  await b.close();
  const first = results[models[0]];
  let md = `# Accuracy on song-like material (whole app, with drum separation)\n\n${files.length} songs, ${first.minutes} minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±${S.TOL * 1000} ms.\n\n`;
  md += S.headTable(models.map(m => [path.basename(m), results[m].summary])) + '\n';
  md += 'Hi-hat pedal (left foot): ' + models.map(m => { const q = results[m].pedal; return `${path.basename(m)} F1 ${(100 * q.f1).toFixed(1)} (precision ${(100 * q.precision).toFixed(0)}, recall ${(100 * q.recall).toFixed(0)}, ${q.tp + q.fn} pedal hits)`; }).join(' · ') + '\n\n';
  if (first.audience) md += `Concert recordings: ${first.audience.songs} songs with ${first.audience.seconds} s of audience alone (applause, cheering) before or after the music. Hits drawn there (should be none): ${models.map(m => `${path.basename(m)} ${results[m].audience.hits} (${results[m].audience.perMinute} a minute)`).join(', ')}.\n\n`;
  models.forEach(m => { md += `## ${path.basename(m)}${results[m].sepFailed ? ` (separation failed on ${results[m].sepFailed})` : ''}\n\n` + S.perDrumTable(results[m].summary) + '\n'; });
  fs.writeFileSync(out + '.md', md); fs.writeFileSync(out + '.json', JSON.stringify(results, null, 1));
  console.log(md);
})();
