# On a Mac: how long SCNet's pieces take with Core ML (each package given, on the processor, the GPU and all together) and with
# ONNX Runtime's 8-bit network, one piece at a time and several side by side.   python3 bench.py Q8.onnx A.mlpackage [B.mlpackage...]
import sys, time, threading, numpy as np
import onnxruntime as ort, coremltools as ct
x = np.random.randn(1, 4, 2049, 240).astype('f4') * .2
def side(fs, reps=3):
    for f in fs: f()
    t = time.time(); T = [threading.Thread(target=lambda f=f: [f() for _ in range(reps)]) for f in fs]
    [a.start() for a in T]; [a.join() for a in T]; return (time.time() - t) / reps / len(fs)
for th in (1, 2, 3):
    so = ort.SessionOptions(); so.intra_op_num_threads = th; s = ort.InferenceSession(sys.argv[1], so, providers=['CPUExecutionProvider'])
    print('onnx q8 threads', th, '%.2f s a piece' % side([lambda: s.run(None, {'x': x})]), flush=True)
for p in sys.argv[2:]:
    for u in ('CPU_ONLY', 'CPU_AND_GPU', 'ALL', 'CPU_AND_NE'):
        try:
            for n in (1, 2, 3):
                ms = [ct.models.MLModel(p, compute_units=getattr(ct.ComputeUnit, u)) for _ in range(n)]
                print(p.split('/')[-1], u, 'side by side', n, '%.2f s a piece' % side([lambda m=m: m.predict({'x': x}) for m in ms], 2), flush=True)
        except Exception as e: print(p, u, 'failed', str(e)[:200], flush=True)
