"""On a Mac: run htd.mlpackage on the made-up chunk and compare with the PyTorch numbers (python coreml_check.py OUT_DIR)."""
import json, os, sys, time, numpy as np, coremltools as ct
out = sys.argv[1]; meta = json.load(open(os.path.join(out, 'coreml-meta.json'))); L, T, F = meta['L'], meta['T'], meta['F']
x = 12345; a = np.empty(2 * L + 4 * F * T, np.float64)
for i in range(len(a)):
    x = (x * 1103515245 + 12345) & 0xFFFFFFFF; a[i] = x / 4294967296 - 0.5
feeds = {'mix': (0.2 * a[:2 * L]).astype(np.float32).reshape(1, 2, L), 'mag': a[2 * L:].astype(np.float32).reshape(1, 4, F, T)}
rt, rf = np.load(os.path.join(out, 'page_time.npy')), np.load(os.path.join(out, 'page_freq.npy'))
for cu in ('CPU_ONLY', 'CPU_AND_GPU', 'ALL'):
    try:
        t0 = time.time(); mm = ct.models.MLModel(os.path.join(out, 'htd.mlpackage'), compute_units=getattr(ct.ComputeUnit, cu)); tl = time.time() - t0
        t0 = time.time(); o = mm.predict(feeds); t1 = time.time() - t0
        t0 = time.time(); o = mm.predict(feeds); t2 = time.time() - t0
        e = np.concatenate([(o['time'] - rt).ravel(), (o['freq'] - rf).ravel()]); r = np.concatenate([rt.ravel(), rf.ravel()])
        snr = 10 * np.log10((r ** 2).sum() / ((e ** 2).sum() + 1e-20))
        print(f'{cu}: load {tl:.1f} s, first {t1:.2f} s, next {t2:.2f} s, SNR vs PyTorch {snr:.1f} dB, finite {np.isfinite(e).all()}', flush=True)
    except Exception as ex:
        print(cu, 'failed:', str(ex)[:300], flush=True)
