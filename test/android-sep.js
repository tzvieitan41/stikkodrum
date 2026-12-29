// The Android app's better drum separation (StikkoSepPlugin), its page side, in a desktop browser with a stand-in for the
// plugin: a song goes over in pieces, comes back as files, can be played early and ends with hits under its own key;
// and a phone that says SLOW gets Open-Unmix at once, for this song and the next. The Java side: scnet-java.yml, emulator-sep.mjs.
// node test/android-sep.js   (server: python3 -m http.server 8766 from the repo root)
const { chromium } = require('playwright');
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch();
  for (const slow of [false, true]) {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(slow => {
      localStorage.setItem('introSeen', '1'); localStorage.setItem('lang', 'he');
      const X = window.__sep = { calls: [], n: 0, got: 0, parts: [], files: {} }, on = [];
      const un64 = s => new Int16Array(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
      const HtdSep = {
        available: async () => ({ ok: true, why: '', tag: 'scn1-' }),
        begin: async o => { X.calls.push('begin'); X.n = o.n; X.l = new Int16Array(o.n); X.r = new Int16Array(o.n); },
        put: async o => { X.l.set(un64(o.l), o.at); X.r.set(un64(o.r), o.at); X.got += un64(o.l).length; },
        addListener: async (e, f) => { on.push(f); return { remove() {} }; },
        run: async () => {
          X.calls.push('run'); if (slow) { await new Promise(r => setTimeout(r, 300)); throw Object.assign(new Error('too slow'), { code: 'SLOW' }); }
          const STEP = 215 * 1024;   // the "drums" are the song itself, half as loud
          for (let a = 0; a < X.n; a += STEP) {
            const z = Math.min(X.n, a + STEP), f = new Int16Array(2 * (z - a)); for (let i = a; i < z; i++) { f[i - a] = X.l[i] / 2; f[z - a + i - a] = X.r[i] / 2; }
            const url = URL.createObjectURL(new Blob([f])); X.parts.push({ from: a, to: z, url }); on.forEach(g => g({ n: z })); await new Promise(r => setTimeout(r, 700));
          }
          return { secs: 1, load: .1, model: .8, dsp: .1 };
        },
        parts: async o => ({ parts: X.parts.filter(q => q.to > o.from) }), end: async () => { X.calls.push('end'); },
      };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', isPluginAvailable: n => n === 'HtdSep', convertFileSrc: u => u, Plugins: { HtdSep } };
    }, slow);
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(400);
    const open = () => p.evaluate(async () => {
      const ab = await (await fetch('demo/demo.mp3')).arrayBuffer(); window.__early = null;
      const iv = setInterval(() => { if (S.htdEarly && __early === null) { __early = S.hits.length; window.__exp = [$('expBtn').disabled, $('expBtn').textContent]; } if (!S.loading && !S.htdEarly && S.hits.length) clearInterval(iv); }, 50);
      loadFile(new File([ab], 'song.mp3', { type: 'audio/mpeg' }));
    });
    const done = () => p.waitForFunction(() => !S.loading && !S.htdEarly && S.hits.length > 0 && $('overlay').hidden, undefined, { timeout: 240000 });
    await open(); await done();
    const r = await p.evaluate(() => ({ calls: __sep.calls, all: __sep.got === __sep.n, early: __early, exp: window.__exp, expEnd: [$('expBtn').disabled, $('expBtn').textContent], hits: S.hits.length, htd: S.htd, ok: S.htdOk, key: S.songKey, stem: !!S.stem }));
    if (!slow) {
      ok(r.all && r.htd && r.stem, 'the whole song went over and its drums came back'); ok(r.early > 0, 'playable before the end, with ' + r.early + ' hits');
      ok(r.exp[0] && /%/.test(r.exp[1]) && !r.expEnd[0] && !/%/.test(r.expEnd[1]), 'the notation waits for the whole song: ' + r.exp[1] + ' -> ' + r.expEnd[1]); ok(r.hits > 100, r.hits + ' hits at the end'); ok(/^scn1-/.test(r.key), 'kept under its own key: ' + r.key.slice(0, 12));
    } else {
      ok(!r.htd && !r.ok && r.stem && r.hits > 100, 'SLOW: Open-Unmix did it, ' + r.hits + ' hits'); const n = r.calls.length;
      await open(); await p.waitForTimeout(300); await done(); ok(await p.evaluate(k => __sep.calls.length === k, n), 'the next song does not ask again');
    }
    ok(!errs.length, 'no page errors ' + errs.join(' | ')); await p.close();
  }
  await b.close(); console.log(process.exitCode ? 'FAILED' : 'all passed');
})();
