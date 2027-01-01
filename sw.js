// Offline cache for the drum app. Network first (so updates arrive), cache as fallback.
// The separation networks are kept by their own workers (separator-worker.js, scnet-worker.js; cache "drum-models-v2"), not here.
const CACHE = 'drummer-v155';
const ASSETS = ['./', './index.html', './report.js', './i18n.js', './app.js', './notation.js', './sheet.js', './learn.js', './check.js', './kit3d.js', './kit.jpg', './kits/pedals.jpg', './kits/stick.webp', './kits/angle/acoustic.jpg', './kits/angle/acoustic-cym.jpg', './separator-worker.js', './scnet-worker.js', './stikko-net.wasm', './stikko-net-fma.wasm',
  './vendor/ort.wasm.min.js', './manifest.webmanifest',
  './sounds/kick.wav', './sounds/snare.wav', './sounds/snare-kit.wav', './demo/demo.mp3', './demo/demo.json', './sounds/hh.wav', './sounds/hho.wav', './sounds/hhp.wav', './sounds/t1.wav', './sounds/t2.wav', './sounds/ft.wav',
  './sounds/ride.wav', './sounds/ride-edge.wav', './sounds/c1.wav', './sounds/c2.wav', './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
// Saved on first use and not in ASSETS: the separation engine (11 MB), the kits' pictures and sounds. An update takes
// them along from the old cache, so they are not downloaded again.
const KEEP = /\/(vendor|kits|sounds)\//;
async function carryOver() {
  const now = await caches.open(CACHE);
  for (const k of await caches.keys()) {
    if (k === CACHE || k === 'drum-models-v2') continue;
    try {
      const old = await caches.open(k);
      for (const q of await old.keys()) {
        if (KEEP.test(new URL(q.url).pathname) && !(await now.match(q))) await now.put(q, await old.match(q));
      }
    } catch (e) { /* storage full: they are downloaded again */ }
    await caches.delete(k);
  }
}
self.addEventListener('activate', e => { e.waitUntil(carryOver().then(() => self.clients.claim())); });
const saved = q => caches.match(q, { ignoreSearch: true });
async function answer(e) {
  const q = e.request;
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(q);
      if (!res.ok) return (await saved(q)) || res;
      const copy = res.clone();
      e.waitUntil(caches.open(CACHE).then(c => c.put(q, copy)).catch(() => {}));
      return res;
    } catch (err) {
      // the page itself may stand in only for a page: a script that gets HTML instead breaks (the engine did)
      const r = (await saved(q)) || (q.mode === 'navigate' ? await saved('./index.html') : null);
      if (r) return r;
      if (i) throw err;
      await new Promise(k => setTimeout(k, 1000));   // not on the phone yet: a short break in the connection, once more
    }
  }
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || url.pathname.includes('/models/')) return;
  e.respondWith(answer(e));
});
