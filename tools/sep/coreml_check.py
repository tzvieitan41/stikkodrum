"""On a Mac: run htd.mlpackage on the made-up chunk and compare with the PyTorch numbers (python coreml_check.py OUT_DIR)."""
import json, os, sys, time, numpy as np, coremltools as ct
out = sys.argv[1]; meta = json.load(open(os.path.join(out, 'coreml-meta.json'))); L, T, F = meta['L'], meta['T'], meta['F']
x = 12345; a = np.empty(2 * L + 4 * F * T, np.float64)
for i in range(len(a)):
    x = (x * 1103515245 + 12345) & 0xFFFFFFFF; a[i] = x / 4294967296 - 0.5
feeds = {'mix': (0.2 * a[:2 * L]).astype(np.float32).reshape(1, 2, L), 'mag': a[2 * L:].astype(np.float32).reshape(1, 4, F, T)}
rt, rf = np.load(os.path.join(out, 'page_time.npy')), np.load(os.path.join(out, 'page_freq.npy'))
import glob
for pkg in sorted(glob.glob(os.path.join(out, 'htd*.mlpackage'))):
  for cu in ('CPU_ONLY', 'CPU_AND_GPU', 'ALL'):
      try:
          t0 = time.time(); mm = ct.models.MLModel(pkg, compute_units=getattr(ct.ComputeUnit, cu)); tl = time.time() - t0
          t0 = time.time(); o = mm.predict(feeds); t1 = time.time() - t0
          t0 = time.time(); o = mm.predict(feeds); t2 = time.time() - t0
          q = lambda a, b: round(float(10 * np.log10((b.astype(np.float64) ** 2).sum() / (((a.astype(np.float64) - b) ** 2).sum() + 1e-20))), 1)
          ot, of = np.asarray(o['time']).reshape(rt.shape), np.asarray(o['freq']).reshape(rf.shape)
          print(f'{os.path.basename(pkg)} {cu}: load {tl:.1f} s, first {t1:.2f} s, next {t2:.2f} s, SNR time {q(ot, rt)} dB, freq {q(of, rf)} dB, '
                f'out rms {float(np.sqrt((ot**2).mean())):.4g}/{float(np.sqrt((of**2).mean())):.4g} ref rms {float(np.sqrt((rt**2).mean())):.4g}/{float(np.sqrt((rf**2).mean())):.4g}, '
                f'shapes {np.asarray(o["time"]).shape} {np.asarray(o["freq"]).shape}', flush=True)
      except Exception as ex:
          print(os.path.basename(pkg), cu, 'failed:', str(ex)[:300], flush=True)
