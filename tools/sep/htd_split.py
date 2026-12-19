"""Cut the 16-bit HTDemucs graph (htd16.onnx, weights in htd.f16) into parts that run one after another, so the
phone's GPU holds only one part's numbers at a time: onnxruntime-web keeps every buffer of a run until the run ends
(3.4 GB for the whole chunk in 32 bits), and gives them back between runs.
Usage: python htd_split.py OUT_DIR [BUDGET_MB]   (after htd_onnx.py; writes htd16-pNN.onnx and adds "parts" to meta.json)
Each part keeps reading its weights from htd.f16 at the same offsets. Cuts go where few numbers cross them.
"""
import json, os, sys, time
import numpy as np, onnx, onnxruntime as ort
from onnx import TensorProto, helper

out = sys.argv[1]; budget = float(sys.argv[2] if len(sys.argv) > 2 else 220) * 1e6
m = onnx.load(os.path.join(out, 'htd16.onnx'), load_external_data=False)
inf = onnx.shape_inference.infer_shapes(m)
vi = {v.name: v for v in list(inf.graph.value_info) + list(inf.graph.input) + list(inf.graph.output)}
ES = {TensorProto.FLOAT: 4, TensorProto.FLOAT16: 2, TensorProto.INT64: 8, TensorProto.INT32: 4, TensorProto.BOOL: 1, TensorProto.DOUBLE: 8,
      TensorProto.INT8: 1, TensorProto.UINT8: 1}
meta = json.load(open(os.path.join(out, 'meta.json')))
x = 12345; arr = np.empty(2 * meta['L'] + 4 * meta['F'] * meta['T'], np.float64)
for i in range(len(arr)):
    x = (x * 1103515245 + 12345) & 0xFFFFFFFF; arr[i] = x / 4294967296 - 0.5
feeds = {'mix': (0.2 * arr[:2 * meta['L']]).astype(np.float32).reshape(1, 2, meta['L']),
         'mag': arr[2 * meta['L']:].astype(np.float32).reshape(1, 4, meta['F'], meta['T'])}
# real size and type of every tensor: run the whole graph once with all of them exposed, a few hundred at a time
NP2ONNX = {np.dtype('float32'): TensorProto.FLOAT, np.dtype('float16'): TensorProto.FLOAT16, np.dtype('int64'): TensorProto.INT64,
           np.dtype('int32'): TensorProto.INT32, np.dtype('bool'): TensorProto.BOOL, np.dtype('float64'): TensorProto.DOUBLE,
           np.dtype('int8'): TensorProto.INT8, np.dtype('uint8'): TensorProto.UINT8}
names = [o for n in m.graph.node for o in n.output if o]
real = {}
for i in range(0, len(names), 300):
    mm = onnx.ModelProto(); mm.CopyFrom(m); del mm.graph.output[:]
    mm.graph.output.extend([helper.make_tensor_value_info(o, vi[o].type.tensor_type.elem_type, None) if o in vi and vi[o].type.tensor_type.elem_type
                            else helper.make_empty_tensor_value_info(o) for o in names[i:i + 300]])
    mm_path = os.path.join(out, '_probe.onnx'); onnx.save(mm, mm_path)
    r = ort.InferenceSession(mm_path, providers=['CPUExecutionProvider']).run(None, feeds)
    for o, v in zip(names[i:i + 300], r): real[o] = (v.dtype, v.shape)
os.remove(os.path.join(out, '_probe.onnx'))
for o, (dt, sh) in real.items(): vi[o] = helper.make_tensor_value_info(o, NP2ONNX[np.dtype(dt)], list(sh))
unknown = set()
def nbytes(x):
    if x in real: dt, sh = real[x]; return int(np.prod(sh, dtype=np.int64)) * np.dtype(dt).itemsize
    unknown.add(x); return 0

inits = {t.name: t for t in m.graph.initializer}
gin = [i.name for i in m.graph.input]; gout = [o.name for o in m.graph.output]
consts = {o: n for n in m.graph.node if n.op_type == 'Constant' for o in n.output}
work = [n for n in m.graph.node if n.op_type != 'Constant']
prod = {o: i for i, n in enumerate(work) for o in n.output if o}
# topological order (the converter appends its casts at the end of the node list)
deps = [{prod[x] for x in n.input if x in prod} for n in work]
users = [[] for _ in work]
for i, d in enumerate(deps):
    for j in d: users[j].append(i)
indeg = [len(d) for d in deps]; ready = [i for i, k in enumerate(indeg) if k == 0]; order = []
while ready:
    i = ready.pop(0); order.append(i)
    for u in users[i]:
        indeg[u] -= 1
        if indeg[u] == 0: ready.append(u)
assert len(order) == len(work), 'graph has a cycle?'
pos = {i: k for k, i in enumerate(order)}
N = len(order)
# where each tensor is made and last used (in the order); graph outputs live to the end
made = {o: pos[prod[o]] for o in prod}
last = {}
for k, i in enumerate(order):
    for x in work[i].input:
        if x in made: last[x] = max(last.get(x, -1), k)
for o in gout: last[o] = N
size = {o: nbytes(o) for o in made}
cross = np.zeros(N + 1)   # numbers alive across the cut before position c
for o, p in made.items():
    L = last.get(o, p)
    if L > p: cross[p + 1:L + 1] += size[o]
step_bytes = np.array([sum(size[o] for o in work[order[k]].output if o) for k in range(N)])
print('nodes', N, 'constants', len(consts), 'all numbers of one run', round(step_bytes.sum() / 1e6), 'MB', 'unknown sizes', len(unknown), flush=True)

cuts = [0]; s = 0; acc = 0.0
for k in range(N):
    acc += step_bytes[k]
    if acc + cross[s] > budget and k > s:
        lo = s + 1 + (k - s) // 3                     # not too early in the window
        c = min(range(lo, k + 1), key=lambda c: (cross[c], -c))
        cuts.append(c); s = c; acc = step_bytes[c:k + 1].sum()
cuts.append(N)

parts = []; vi_or = lambda x: vi[x] if x in vi else helper.make_tensor_value_info(x, TensorProto.FLOAT, None)
for p in range(len(cuts) - 1):
    a, b = cuts[p], cuts[p + 1]; nodes = [work[order[k]] for k in range(a, b)]
    mine = {o for n in nodes for o in n.output if o}
    need = [x for n in nodes for x in n.input if x]
    ins = list(dict.fromkeys(x for x in need if x not in mine and x not in inits and x not in consts))
    outs = [o for n in nodes for o in n.output if o and (last.get(o, -1) >= b or o in gout)]
    cnodes = list({id(consts[x]): consts[x] for x in need if x in consts}.values())
    used_init = []
    for x in dict.fromkeys(need):
        if x in inits: t = onnx.TensorProto(); t.CopyFrom(inits[x]); used_init.append(t)
    # its weights packed one after another (the page copies just these ranges of htd.f16 into one buffer per part)
    ext = sorted((t for t in used_init if t.data_location == TensorProto.EXTERNAL), key=lambda t: int({e.key: e.value for e in t.external_data}['offset']))
    ranges = []; pos_ = 0
    for t in ext:
        e = {x.key: x for x in t.external_data}; off, ln = int(e['offset'].value), int(e['length'].value)
        if ranges and ranges[-1][0] + ranges[-1][1] == off: ranges[-1][1] += ln
        else: ranges.append([off, ln])
        e['offset'].value = str(pos_); pos_ += ln
    g = helper.make_graph(cnodes + nodes, f'htd16_part{p}', [vi_or(x) for x in ins], [vi_or(x) for x in outs], initializer=used_init)
    mm = helper.make_model(g, opset_imports=m.opset_import, ir_version=m.ir_version)
    f = f'htd16-p{p:02d}.onnx'; onnx.save(mm, os.path.join(out, f))
    parts.append(dict(file=f, inputs=ins, outputs=outs, w_ranges=ranges, w_bytes=pos_, run_mb=round((step_bytes[a:b].sum() + cross[a]) / 1e6), cross_in_mb=round(cross[a] / 1e6),
                      nodes=b - a, bytes=os.path.getsize(os.path.join(out, f))))
    print(f'part {p}: nodes {b - a}, numbers in its run {parts[-1]["run_mb"]} MB (of which coming in {parts[-1]["cross_in_mb"]} MB), '
          f'{len(ins)} in / {len(outs)} out', flush=True)
# after which part each tensor can be dropped
for p, part in enumerate(parts):
    part['drop'] = [x for x in part['inputs'] if all(x not in q['inputs'] for q in parts[p + 1:]) and x not in gout]

# check: the parts one after another give what the whole graph gives (on this CPU)
whole = ort.InferenceSession(os.path.join(out, 'htd16.onnx'), providers=['CPUExecutionProvider']).run(None, feeds)
env = dict(feeds); t0 = time.time()
f16 = open(os.path.join(out, 'htd.f16'), 'rb').read()
for part in parts:
    tmp = os.path.join(out, '_part'); os.makedirs(tmp, exist_ok=True)   # the part with only its slice, as the page gives it
    open(os.path.join(tmp, 'htd.f16'), 'wb').write(b''.join(f16[o:o + n] for o, n in part['w_ranges']))
    open(os.path.join(tmp, 'p.onnx'), 'wb').write(open(os.path.join(out, part['file']), 'rb').read())
    s = ort.InferenceSession(os.path.join(tmp, 'p.onnx'), providers=['CPUExecutionProvider'])
    r = s.run(part['outputs'], {k: env[k] for k in part['inputs']})
    env.update(zip(part['outputs'], r))
    for k in part['drop']: env.pop(k, None)
# (16-bit numbers: the CPU rounds a little differently at the cuts, so compare as a signal-to-noise ratio)
import shutil; shutil.rmtree(os.path.join(out, '_part'), ignore_errors=True)
a = np.concatenate([env[o].astype(np.float64).ravel() for o in gout]); w_ = np.concatenate([w.astype(np.float64).ravel() for w in whole])
diff = float(np.abs(a - w_).max()); snr = float(10 * np.log10((w_ ** 2).sum() / (((a - w_) ** 2).sum() + 1e-20)))
print('parts vs whole graph: max difference', diff, 'SNR', round(snr, 1), 'dB, in', round(time.time() - t0, 1), 's', flush=True)
assert np.isfinite(a).all() and snr > 40, (diff, snr)
meta['parts'] = parts; meta['parts_budget_mb'] = budget / 1e6; meta['parts_check_max_diff'] = diff; meta['parts_check_snr_db'] = round(snr, 1)
json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1)
