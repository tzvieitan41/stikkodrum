/* Drum-stem separator. Open-Unmix UMX-HQ drums (MIT) via onnxruntime-web.
   STFT in, magnitude estimate out, mixture phase back. Chunked so a phone
   can run a whole song without holding the full spectrogram. */
importScripts('./vendor/ort.wasm.min.js');

const NFFT = 4096;
const HOP = 1024;
const BINS = NFFT / 2 + 1;
const SR = 44100;

function hannPeriodic(n) {
  const w = new Float32Array(n);
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
  return w;
}
const WINDOW = hannPeriodic(NFFT);

// FFT with fixed tables (bit reversal, twiddles) on 64-bit work buffers. Both channels go through one complex
// FFT: left as the real part, right as the imaginary part, then split by symmetry. Half the work of one FFT
// per channel, and it runs on the phone for every 23 ms of the song, so this is most of the separation time
// that is not the model itself.
const BITREV = (() => {
  const r = new Uint16Array(NFFT);
  for (let i = 1, j = 0; i < NFFT; i++) { let bit = NFFT >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; r[i] = j; }
  return r;
})();
const COS = new Float64Array(NFFT / 2);
const SIN = new Float64Array(NFFT / 2);
for (let i = 0; i < NFFT / 2; i++) { COS[i] = Math.cos((2 * Math.PI * i) / NFFT); SIN[i] = Math.sin((2 * Math.PI * i) / NFFT); }

// in place; forward uses e^{-i}, inverse e^{+i} and is not divided by NFFT
function fft(re, im, inverse) {
  const n = NFFT;
  for (let i = 1; i < n; i++) {
    const j = BITREV[i];
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  const sg = inverse ? 1 : -1;
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = n / size;
    for (let i0 = 0; i0 < n; i0 += size) {
      for (let j = 0, k = 0; j < half; j++, k += step) {
        const wr = COS[k], wi = sg * SIN[k];
        const a = i0 + j, b = a + half;
        const br = re[b], bi = im[b];
        const vr = br * wr - bi * wi, vi = br * wi + bi * wr;
        re[b] = re[a] - vr; im[b] = im[a] - vi; re[a] += vr; im[a] += vi;
      }
    }
  }
}

function reflectPad(samples) {
  const pad = NFFT / 2;
  const padded = new Float32Array(samples.length + NFFT);
  for (let i = 0; i < pad; i++) {
    padded[i] = samples[Math.min(samples.length - 1, pad - i)] || 0;
    padded[pad + samples.length + i] = samples[Math.max(0, samples.length - 2 - i)] || 0;
  }
  padded.set(samples, pad);
  return padded;
}

// spectra of both channels: re/im per channel, frame-major (frame * BINS + bin)
function stftStereo(l, r) {
  const pl = reflectPad(l), pr = reflectPad(r);
  const frames = 1 + Math.floor((pl.length - NFFT) / HOP);
  const reL = new Float32Array(frames * BINS), imL = new Float32Array(frames * BINS);
  const reR = new Float32Array(frames * BINS), imR = new Float32Array(frames * BINS);
  const zr = new Float64Array(NFFT), zi = new Float64Array(NFFT);
  for (let f = 0; f < frames; f++) {
    const off = f * HOP;
    for (let n = 0; n < NFFT; n++) { const w = WINDOW[n]; zr[n] = pl[off + n] * w; zi[n] = pr[off + n] * w; }
    fft(zr, zi, false);
    const base = f * BINS;
    for (let k = 0; k < BINS; k++) {
      const nk = (NFFT - k) & (NFFT - 1);
      const ar = zr[k], ai = zi[k], br = zr[nk], bi = -zi[nk];
      reL[base + k] = 0.5 * (ar + br); imL[base + k] = 0.5 * (ai + bi);
      reR[base + k] = 0.5 * (ai - bi); imR[base + k] = -0.5 * (ar - br);
    }
  }
  return { reL, imL, reR, imR, frames };
}

// mask both spectra with the model's drum magnitudes (gain = drums / mixture, 0..4) and turn them back into
// sound: both channels through one inverse FFT (left real, right imaginary), overlap-added
function maskAndInvert(st, mag, drum, n) {
  const { reL, imL, reR, imR, frames } = st;
  const plane = BINS * frames;
  const outL = new Float64Array(n + NFFT), outR = new Float64Array(n + NFFT), norm = new Float64Array(n + NFFT);
  const zr = new Float64Array(NFFT), zi = new Float64Array(NFFT);
  const gain = (d, m) => { let s = d / (m + 1e-8); if (s < 0) s = 0; if (s > 4) s = 4; return s; };
  for (let f = 0; f < frames; f++) {
    const base = f * BINS;
    for (let k = 0; k < BINS; k++) {
      const i0 = k * frames + f;
      const sL = gain(drum[i0], mag[i0]), sR = gain(drum[plane + i0], mag[plane + i0]);
      const lr = reL[base + k] * sL, li = imL[base + k] * sL, rr = reR[base + k] * sR, ri = imR[base + k] * sR;
      zr[k] = lr - ri; zi[k] = li + rr;
      if (k > 0 && k < BINS - 1) { zr[NFFT - k] = lr + ri; zi[NFFT - k] = rr - li; }
    }
    fft(zr, zi, true);
    const pos0 = f * HOP;
    for (let i = 0; i < NFFT; i++) {
      const w = WINDOW[i];
      outL[pos0 + i] += zr[i] * w; outR[pos0 + i] += zi[i] * w; norm[pos0 + i] += w * w;
    }
  }
  const yL = new Float32Array(n), yR = new Float32Array(n), pad = NFFT / 2;
  for (let i = 0; i < n; i++) {
    const nrm = norm[i + pad] * NFFT;
    if (nrm > 1e-8 * NFFT) { yL[i] = outL[i + pad] / nrm; yR[i] = outR[i + pad] / nrm; }
  }
  return { yL, yR };
}

async function loadDirect(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('fetch ' + url + ' ' + res.status);
  return res.arrayBuffer();
}
async function loadCached(url) {
  // inside the apps the model is already on the phone (Android: https://localhost, iPhone: capacitor://localhost):
  // no copy needed, and the iPhone's web view keeps no cache for its own scheme
  const p = self.location.protocol;
  if ((self.location.hostname === 'localhost' && p === 'https:') || !/^https?:$/.test(p)) return loadDirect(url);
  let cache = null;
  try { cache = await caches.open('drum-models-v2'); } catch (e) { cache = null; }   // some browsers have no cache storage
  try { caches.delete('drum-models-v1'); } catch (e) { /* the 36 MB model of earlier versions: no longer used */ }
  if (!cache) return loadDirect(url);
  const abs = new URL(url, self.location.href).href;
  let res = await cache.match(abs);
  if (!res) {
    res = await fetch(url);
    if (!res.ok) throw new Error('fetch ' + url + ' ' + res.status);
    try { await cache.put(abs, res.clone()); } catch (e) { /* storage full or blocked: still works, just not saved */ }
  }
  return res.arrayBuffer();
}

let session = null;
async function getSession(onProgress) {
  if (session) return session;
  onProgress(0.02);
  self.ort.env.wasm.wasmPaths = new URL('./vendor/', self.location.href).href;
  self.ort.env.wasm.numThreads = 1;
  self.ort.env.wasm.simd = true;
  // the model in 8 bits (tools/sep/quantize.py, q8-all-pc): 9 MB instead of 36, about half the memory per copy,
  // same accuracy on the song benchmark (branch sep-q8)
  const model = await loadCached('./models/umxhq-drums-q8.onnx');
  onProgress(0.12);
  session = await self.ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
  onProgress(0.18);
  return session;
}

const CHUNK = HOP * 280;
const OVERLAP = HOP * 40;

// one piece of the song (about 6.5 s): magnitude in, the model's drum estimate out, the mixture's phase back
async function separateChunk(sess, l, r) {
  const n = l.length;
  const st = stftStereo(l, r);
  const frames = st.frames;
  // model input: magnitudes, [channel][bin][frame]
  const mag = new Float32Array(2 * BINS * frames);
  const chans = [[st.reL, st.imL], [st.reR, st.imR]];
  for (let ch = 0; ch < 2; ch++) {
    const re = chans[ch][0], im = chans[ch][1], base = ch * BINS * frames;
    for (let f = 0; f < frames; f++) {
      const fb = f * BINS;
      for (let bin = 0; bin < BINS; bin++) { const x = re[fb + bin], y = im[fb + bin]; mag[base + bin * frames + f] = Math.sqrt(x * x + y * y); }
    }
  }
  const inputName = sess.inputNames[0];
  const output = await sess.run({ [inputName]: new self.ort.Tensor('float32', mag, [1, 2, BINS, frames]) });
  return maskAndInvert(st, mag, output[sess.outputNames[0]].data, n);
}

self.onmessage = async (event) => {
  const data = event.data || {};
  const id = data.id;
  const post = (progress) => self.postMessage({ type: 'progress', id, progress });
  // the app runs a few of these workers side by side and hands each one piece of the song at a time
  if (data.type === 'chunk') {
    try {
      const sess = await getSession(post);
      const { yL, yR } = await separateChunk(sess, data.l, data.r);
      self.postMessage({ type: 'chunk', idx: data.idx, yL, yR }, [yL.buffer, yR.buffer]);
    } catch (err) {
      self.postMessage({ type: 'error', idx: data.idx, message: String(err && err.message ? err.message : err) });
    }
    return;
  }
  // the whole song in one go (older app versions)
  try {
    const sess = await getSession(post);
    const leftIn = data.left;
    const rightIn = data.right || data.left;
    const length = leftIn.length;
    const outL = new Float32Array(length);
    const outR = new Float32Array(length);
    const weight = new Float32Array(length);
    let start = 0;
    let done = 0;
    const total = Math.max(1, Math.ceil(length / Math.max(1, CHUNK - OVERLAP)));
    while (start < length) {
      const a = start;
      const b = Math.min(length, start + CHUNK);
      const n = b - a;
      const { yL, yR } = await separateChunk(sess, leftIn.subarray(a, b), rightIn.subarray(a, b));
      // neighbouring chunks share OVERLAP samples: cross-fade them
      for (let i = 0; i < n; i++) {
        const dest = a + i;
        if (dest >= length) break;
        let fade = 1;
        if (start !== 0 && i < OVERLAP) fade = (i + 0.5) / OVERLAP;
        if (b < length && i >= n - OVERLAP) fade = Math.min(fade, (n - i - 0.5) / OVERLAP);
        outL[dest] += yL[i] * fade;
        outR[dest] += yR[i] * fade;
        weight[dest] += fade;
      }
      done += 1;
      post(0.18 + 0.8 * (done / total));
      start = b - OVERLAP;
      if (b >= length) break;
    }
    for (let i = 0; i < length; i++) {
      if (weight[i] > 1e-6) { outL[i] /= weight[i]; outR[i] /= weight[i]; }
    }
    post(1);
    self.postMessage({ type: 'done', id, sampleRate: SR, left: outL, right: outR }, [outL.buffer, outR.buffer]);
  } catch (err) {
    self.postMessage({ type: 'error', id, message: String(err && err.message ? err.message : err) });
  }
};
