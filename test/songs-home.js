// "My songs": a Hebrew or accented file name that arrived garbled is shown as it was meant, and the three "how it works"
// cards are there for someone new only: after the first song, the songs take their place.   node test/songs-home.js
const { chromium } = require('playwright');
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 797 }, serviceWorkers: 'block' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('introSeen', '1'); localStorage.setItem('lang', 'he'); });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(500);
  ok(await p.isVisible('#howto') && !(await p.isVisible('#mySongs')), 'new: the three cards, no list');
  const names = await p.evaluate(() => {
    const bad = (s, win) => Array.from(new TextEncoder().encode(s), c => win && c >= 0x80 && c < 0xa0 ? CP1252[c - 0x80] : String.fromCharCode(c)).join('');
    return ['שיר אהבה.mp3', 'Corazón.m4a', 'Café', 'Lo Lanu.mp3', 'Motörhead – Überkill', 'עוד יום'].map(s => [s, niceName(bad(s)), niceName(bad(s, true)), niceName(s)]);
  });
  for (const [want, ...got] of names) ok(got.every(g => g === want), want + ': ' + got.join(' | '));
  await p.evaluate(async () => {
    const ab = await (await fetch('demo/demo.mp3')).arrayBuffer(), n = Array.from(new TextEncoder().encode('שיר לבדיקה.mp3'), c => String.fromCharCode(c)).join('');
    loadFile(new File([ab], n, { type: 'audio/mpeg' }));
  });
  await p.waitForFunction(() => !S.loading && S.hits.length > 0 && $('overlay').hidden, undefined, { timeout: 240000 });
  ok(await p.textContent('#fname') === 'שיר לבדיקה.mp3' && (await p.textContent('#songList .nm')) === 'שיר לבדיקה', 'an opened song with a garbled name');
  await p.reload(); await p.waitForTimeout(700);
  ok(!(await p.isVisible('#howto')) && await p.isVisible('#mySongs'), 'back on the first screen: the songs, no cards'); if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  ok(!errs.length, 'no page errors ' + errs.join(' | ')); await b.close(); console.log(process.exitCode ? 'FAILED' : 'all passed');
})();
