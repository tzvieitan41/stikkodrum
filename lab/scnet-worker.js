/* Lab: SCNet (starrytong/SCNet, MIT), drums only, through onnxruntime-web. One piece at a time:
   240 frames of a 4096/1024 STFT without a window (as the model was trained), 5.55 s of stereo at 44.1 kHz. */
importScripts('../vendor/ort.wasm.min.js');
const N = 4096, H = 1024, B = N / 2 + 1, T = 240;
ort.env.wasm.wasmPaths = new URL('../vendor/', self.location.href).href; ort.env.wasm.numThreads = 1; ort.env.wasm.simd = true;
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
let sess = null;
async function piece(l, r) {
  const n = l.length, P = N / 2, S = 1 / 64, x = new Float32Array(4 * B * T), at = (a, i) => a[i < 0 ? -i : i >= n ? 2 * n - 2 - i : i], zr = new Float64Array(N), zi = new Float64Array(N), pl = B * T;
  for (let f = 0; f < T; f++) {
    for (let i = 0; i < N; i++) { const q = f * H - P + i; zr[i] = at(l, q); zi[i] = at(r, q); }
    fft(zr, zi, false);
    for (let k = 0; k < B; k++) { const m = (N - k) & (N - 1), ar = zr[k], ai = zi[k], br = zr[m], bi = -zi[m], o = k * T + f;
      x[o] = .5 * (ar + br) * S; x[pl + o] = .5 * (ai + bi) * S; x[2 * pl + o] = .5 * (ai - bi) * S; x[3 * pl + o] = -.5 * (ar - br) * S; }
  }
  const t0 = performance.now(), res = await sess.run({ x: new ort.Tensor('float32', x, [1, 4, B, T]) }), y = res.y.data, ms = performance.now() - t0;
  const oL = new Float64Array(n + N), oR = new Float64Array(n + N), c = new Float32Array(n + N);
  for (let f = 0; f < T; f++) {
    for (let k = 0; k < B; k++) { const o = k * T + f, lr = y[o], li = k && k < B - 1 ? y[pl + o] : 0, rr = y[2 * pl + o], ri = k && k < B - 1 ? y[3 * pl + o] : 0;
      zr[k] = lr - ri; zi[k] = li + rr; if (k && k < B - 1) { zr[N - k] = lr + ri; zi[N - k] = rr - li; } }
    fft(zr, zi, true);
    for (let i = 0, p = f * H; i < N; i++, p++) { oL[p] += zr[i]; oR[p] += zi[i]; c[p]++; }
  }
  const yL = new Float32Array(n), yR = new Float32Array(n);
  for (let i = 0; i < n; i++) { const g = 64 / N / c[i + P]; yL[i] = oL[i + P] * g; yR[i] = oR[i + P] * g; }
  return { yL, yR, ms };
}
self.onmessage = async e => {
  const d = e.data;
  try {
    if (d.type === 'load') { const t0 = performance.now(); sess = await ort.InferenceSession.create(d.model, { executionProviders: ['wasm'] }); self.postMessage({ type: 'ready', ms: performance.now() - t0 }); }
    else { const o = await piece(d.l, d.r); self.postMessage({ type: 'done', i: d.i, ...o }, [o.yL.buffer, o.yR.buffer]); }
  } catch (err) { self.postMessage({ type: 'error', message: String(err && err.message || err) }); }
};
