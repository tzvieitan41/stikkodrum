// Android tablets and open folding phones: in 8 screen sizes, 4 languages and all the main screens nothing may be
// wider than the page, off the screen or cut, and the notes must fill the space under the kit.
// The last four are phones and tablets where the page also lies behind the clock and the navigation buttons (WebView 140+).
// node test/tablet.js [folder for pictures]   (server: python3 -m http.server 8766 from the repo root)
const { chromium } = require('playwright');
const OUT = process.argv[2];
const SCREENS = [['11in-wide', 1280, 728], ['9in-wide', 1005, 568], ['9in-wide-buttons', 962, 521], ['fold-wide', 841, 609], ['fold-wide-small', 780, 560],
  ['9in-tall', 600, 933], ['fold-tall', 673, 777], ['11in-tall', 800, 1208],
  // top, right, bottom, left covered by the system
  ['11in-wide-behind', 1280, 800, [24, 0, 48, 0]], ['9in-tall-behind', 600, 1005, [24, 0, 48, 0]],
  ['phone-behind', 412, 915, [48, 0, 48, 0]], ['phone-wide-notch', 915, 412, [24, 0, 24, 44]]];
(async () => {
  const b = await chromium.launch(); let bad = 0;
  for (const [name, width, height, inset = [0, 0, 0, 0]] of SCREENS) for (const lang of ['he', 'en', 'es', 'pt']) {
    const c = await b.newContext({ viewport: { width, height }, serviceWorkers: 'block', hasTouch: true, isMobile: true });
    const p = await c.newPage(); p.on('pageerror', e => { bad++; console.log(name, lang, 'ERROR', e.message); });
    const [top, right, bottom, left] = inset;
    await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top, right, bottom, left } });
    await p.addInitScript(l => { localStorage.setItem('introSeen', '1'); localStorage.setItem('lang', l); }, lang);
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(300);
    const check = async screen => {
      const r = await p.evaluate(([top, right, , left]) => {
        const o = []; if (document.documentElement.scrollWidth > innerWidth + 1) o.push('page is wider than the screen');
        for (const e of document.querySelectorAll('button,.btn,h1')) {
          const r = e.getBoundingClientRect(), n = e.id || e.textContent.trim().slice(0, 20);
          if (!r.width || getComputedStyle(e).visibility === 'hidden') continue;
          if (r.left < -1 || r.right > innerWidth + 1) o.push('off the screen: ' + n);
          const on = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);   // not behind an open window
          if (on && e.contains(on) && (r.left < left - 1 || r.right > innerWidth - right + 1 || (r.top < top - 1 && !scrollY))) o.push('behind the system bars: ' + n);
          if (e.clientWidth && e.scrollWidth > e.clientWidth + 2) o.push('cut: ' + n);
        }
        const s = $('stage').getBoundingClientRect(), l = $('lane').getBoundingClientRect();
        if ($('stage').classList.contains('angle') && !document.body.classList.contains('drumMode') && l.height && s.bottom - l.bottom > 12) o.push('empty space under the notes');
        return o;
      }, inset);
      if (r.length) { bad++; console.log(name, lang, screen, r.join(' | ')); }
      if (OUT) await p.screenshot({ path: `${OUT}/${name}-${lang}-${screen}.png` });
    };
    const open = async (sel, screen, close) => { await p.click(sel); await p.waitForTimeout(300); await check(screen); if (close) await p.click(close); };
    await check('start');
    await p.click('#demoBtn'); await p.waitForFunction(() => S.hits.length > 0 && $('overlay').hidden, undefined, { timeout: 120000 });
    await p.waitForTimeout(200); await check('song');
    await open('#notesBtn', 'notes'); await open('#viewBtn', 'top', '#viewBtn');
    if (await p.isVisible('#expBtn')) await open('#expBtn', 'export', '#expDone');
    await open(await p.isVisible('#setBtn') ? '#setBtn' : '#setBtn2', 'settings'); await p.evaluate(() => { $('setSheet').hidden = true; });
    await open('#fullBtn', 'full', '#fullExit'); await open('#bigSnareBtn', 'snare');
    await c.close();
  }
  console.log(bad ? bad + ' problems' : 'ok'); await b.close(); process.exit(bad ? 1 : 0);
})();
