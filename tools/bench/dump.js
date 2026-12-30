// What the app hears at every attack of the test songs, next to the real strokes: numbers only, to tune the rules offline (measuring only).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const [dir, out] = process.argv.slice(2);
(async () => { const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const R = [];
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.wav')).sort()) { const meta = JSON.parse(fs.readFileSync(path.join(dir, f.replace('.wav', '.json')))), ctx = await b.newContext(), p = await ctx.newPage();
    await p.addInitScript(() => localStorage.setItem('introSeen', '1')); await p.goto('http://localhost:8766/index.html'); await p.setInputFiles('#file', path.join(dir, f));
    try { await p.waitForFunction(() => window.__drum && (__drum.hits.length > 0 || __drum.loading === false) && document.getElementById('overlay').hidden, { timeout: 600000 }); } catch (e) { console.error('timeout', f); await ctx.close(); continue; }
    const r = await p.evaluate(() => ({ hits: __drum.hits.map(h => [h.t, h.d, h.f ? 1 : 0]), ev: (__drum.stemEvents || []).map(e => [+e.t.toFixed(4), e.p || [], e.tm || 0]), beats: __drum.beats, down: __drum.down, bpm: __drum.bpm })); await ctx.close();
    R.push({ f, kit: meta.kit, labels: meta.labels, ...r }); }
  fs.writeFileSync(out, JSON.stringify(R)); console.log(R.length, 'songs'); await b.close(); })();
