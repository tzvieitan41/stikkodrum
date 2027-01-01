/* The better drum separation in the browser: SCNet (starrytong, MIT), the same network and the same C code as the iPhone app
   (native/ios/StikkoNet), as WebAssembly (native/web, scripts/build-web-net.sh). One piece of 5.55 s at a time: 240 frames of a
   4096/1024 STFT without a window, as the network was trained; the same sums as native/ios/ScnetCore.swift. app.js (webSep) cuts the
   song and joins the drums. About 0.3 GB for each copy of this worker. */
const N = 4096, H = 1024, B = N / 2 + 1, T = 240, LEN = (T - 1) * H;
const REV = new Uint16Array(N), CO = new Float64Array(N / 2), SI = new Float64Array(N / 2);
for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; REV[i] = j; }
for (let i = 0; i < N / 2; i++) { CO[i] = Math.cos(2 * Math.PI * i / N); SI[i] = Math.sin(2 * Math.PI * i / N); }
function fft(re, im, inv) {
  for (let i = 1; i < N; i++) { const j = REV[i]; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  const sg = inv ? 1 : -1;
  for (let z = 2; z <= N; z <<= 1) { const h = z >> 1, st = N / z;
    for (let i = 0; i < N; i += z) for (let j = 0, k = 0; j < h; j++, k += st) { const wr = CO[k], wi = sg * SI[k], a = i + j, b = a + h, vr = re[b] * wr - im[b] * wi, vi = re[b] * wi + im[b] * wr;
      re[b] = re[a] - vr; im[b] = im[a] - vi; re[a] += vr; im[a] += vi; } }
}
const GAIN = new Float32Array(LEN + N); for (let f = 0; f < T; f++) for (let k = 0; k < N; k++) GAIN[f * H + k]++;
for (let k = 0; k < GAIN.length; k++) GAIN[k] = GAIN[k] ? 64 / N / GAIN[k] : 0;

// the weights, 20 MB, kept on the device next to the smaller model's (cache "drum-models-v2")
async function weights(tell) {
  const url = new URL('./models/scnet/scnet-drums-f16.bin', self.location.href).href; let cache = null, res = null;
  try { cache = await caches.open('drum-models-v2'); res = await cache.match(url); } catch (e) { cache = null; }
  if (res) return new Uint8Array(await res.arrayBuffer());
  res = await fetch(url); if (!res.ok) throw new Error('fetch ' + url + ' ' + res.status);
  const all = +res.headers.get('content-length') || 20328792, parts = []; let got = 0;
  if (res.body && res.body.getReader) { const rd = res.body.getReader(); for (;;) { const r = await rd.read(); if (r.done) break; parts.push(r.value); got += r.value.length; tell(Math.min(1, got / all)); } }
  else { const u = new Uint8Array(await res.arrayBuffer()); parts.push(u); got = u.length; }
  const u = new Uint8Array(got); let at = 0; for (const p of parts) { u.set(p, at); at += p.length; }
  if (cache) try { await cache.put(url, new Response(u, { headers: { 'content-length': String(got) } })); } catch (e) { /* storage full: works, just not saved */ }
  return u;
}
// whether this browser has the newer "multiply and add" (a function that only does that one thing)
const FMA = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 19, 1, 17, 0, 65, 1, 253, 15, 65, 2, 253, 15, 65, 3, 253, 15, 253, 133, 2, 11]));
let E = null;
async function open(tell) {
  const [w, code] = await Promise.all([weights(tell), fetch(FMA ? 'stikko-net-fma.wasm' : 'stikko-net.wasm').then(r => { if (!r.ok) throw new Error('fetch net ' + r.status); return r.arrayBuffer(); })]);
  const no = {}; const m = await WebAssembly.compile(code); WebAssembly.Module.imports(m).forEach(x => { (no[x.module] = no[x.module] || {})[x.name] = () => 0; });
  const e = (await WebAssembly.instantiate(m, no)).exports; if (e._initialize) e._initialize();
  const at = e.room(w.length); if (!at) throw new Error('out of memory');
  new Uint8Array(e.memory.buffer).set(w, at); if (!e.open(w.length)) throw new Error('out of memory');
  E = { run: e.run, x: new Float32Array(e.memory.buffer, at, 4 * B * T), y: new Float32Array(e.memory.buffer, at + 16 * B * T, 4 * B * T) };
}
function piece(l, r) {
  const P = N / 2, S = .5 / 64, x = E.x, y = E.y, zr = new Float64Array(N), zi = new Float64Array(N), pl = B * T, oL = new Float32Array(LEN + N), oR = new Float32Array(LEN + N);
  let loud = false; for (let i = 0; i < LEN && !loud; i++) loud = l[i] !== 0 || r[i] !== 0;
  if (loud) {
    for (let f = 0; f < T; f++) {
      for (let i = 0, q = f * H - P; i < N; i++, q++) { const j = q < 0 ? -q : q >= LEN ? 2 * LEN - 2 - q : q; zr[i] = l[j]; zi[i] = r[j]; }
      fft(zr, zi, false);
      for (let k = 0, o = f; k < B; k++, o += T) { const m = (N - k) & (N - 1), ar = zr[k], ai = zi[k], br = zr[m], bi = -zi[m]; x[o] = (ar + br) * S; x[pl + o] = (ai + bi) * S; x[2 * pl + o] = (ai - bi) * S; x[3 * pl + o] = (br - ar) * S; }
    }
    if (E.run() !== 0) throw new Error('the network failed');
    for (let f = 0; f < T; f++) {
      for (let k = 0, o = f; k < B; k++, o += T) { const mid = k > 0 && k < B - 1, lr = y[o], li = mid ? y[pl + o] : 0, rr = y[2 * pl + o], ri = mid ? y[3 * pl + o] : 0;
        zr[k] = lr - ri; zi[k] = li + rr; if (mid) { zr[N - k] = lr + ri; zi[N - k] = rr - li; } }
      fft(zr, zi, true); const a = f * H; for (let i = 0; i < N; i++) { oL[a + i] += zr[i]; oR[a + i] += zi[i]; }
    }
    for (let i = 0; i < GAIN.length; i++) { oL[i] *= GAIN[i]; oR[i] *= GAIN[i]; }
  }
  return [oL.slice(P, P + LEN), oR.slice(P, P + LEN)];
}
self.onmessage = async ev => {
  const m = ev.data;
  try {
    if (!E) { await open(p => self.postMessage({ type: 'load', p })); self.postMessage({ type: 'up', fma: FMA }); }
    const t = performance.now(), [l, r] = piece(m.l, m.r);
    self.postMessage({ type: 'piece', i: m.i, l, r, ms: performance.now() - t }, [l.buffer, r.buffer]);
  } catch (e) { self.postMessage({ type: 'error', i: m.i, message: String(e && e.message || e) }); }
};
