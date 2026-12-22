"""Reads single files out of StemGMD (Mezza et al., Politecnico di Milano, CC BY 4.0) without downloading it.

StemGMD: GMD's drum performances rendered on 10 acoustic kits from Logic Pro X, every drum on its own track and the mix,
44.1 kHz. https://zenodo.org/records/7860223 (part 1) and https://zenodo.org/records/7882857 (part 2).
It is one split zip archive (StemGMD.z01 .. StemGMD.zNN + StemGMD.zip, about 1.13 TB unpacked), so the central
directory is read from the last piece with HTTP range requests, and each file is fetched from the piece it lies in.

Usage:
  python3 stemgmd.py index OUT.tsv.gz        every file: path, disk, offset, compressed size, size, method
  python3 stemgmd.py get INDEX.tsv.gz OUT_DIR PATH...
"""
import gzip, io, json, os, struct, sys, time, zlib
import urllib.request

RECORDS = ['7860223', '7882857']


def pieces():
    """[(name, url, size)] in disk order: .z01, .z02, ..., then .zip"""
    files = []
    for rec in RECORDS:
        meta = json.load(urllib.request.urlopen(f'https://zenodo.org/api/records/{rec}', timeout=60))
        for f in meta['files']:
            files.append((f['key'], f['links']['self'], int(f['size'])))
    print('files:', [(f[0], f[2]) for f in files], flush=True)
    zs = sorted([f for f in files if f[0].lower().endswith(tuple(f'.z{i:02d}' for i in range(1, 100)))], key=lambda f: f[0])
    stem = zs[0][0].rsplit('.', 1)[0]
    last = [f for f in files if f[0] == stem + '.zip']   # the last piece of the split archive (other zips: single hits)
    return zs + last


def rng(url, a, n, tries=10):
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={'Range': f'bytes={a}-{a + n - 1}'})
            with urllib.request.urlopen(req, timeout=60) as r:
                b = r.read()
            if len(b) == n:
                return b
            raise IOError(f'short read {len(b)}/{n}')
        except Exception as e:
            if k == tries - 1:
                raise
            wait = min(60, 2 * 2 ** k)   # Zenodo limits requests: wait as it asks, or longer each time
            ra = getattr(e, 'headers', None) and e.headers.get('Retry-After')
            if ra and str(ra).isdigit(): wait = max(wait, int(ra))
            print(f'  retry in {wait}s: {repr(e)[:100]}', flush=True); time.sleep(wait)


CHUNK = 1 << 20
from concurrent.futures import ThreadPoolExecutor
POOL = ThreadPoolExecutor(8)


def read_span(P, disk, off, n):
    """n bytes starting at offset off of piece disk, running on into the next pieces. Fetched as 1 MB pieces, 8 at a
    time: Zenodo's single transfers are slow and stall (one whole file at a time gave a song in about 4 minutes)."""
    jobs = []
    while n > 0:
        name, url, size = P[disk]
        k = min(n, size - off)
        for a in range(off, off + k, CHUNK):
            jobs.append((url, a, min(CHUNK, off + k - a)))
        n -= k; disk += 1; off = 0
    if len(jobs) == 1:
        return rng(*jobs[0])
    return b''.join(POOL.map(lambda j: rng(*j), jobs))


def central_directory(P):
    name, url, size = P[-1]
    tail = rng(url, max(0, size - 65536 - 22), min(size, 65536 + 22))
    e = tail.rfind(b'PK\x05\x06')
    disk_no, cd_disk, n_here, n_all, cd_size, cd_off = struct.unpack('<HHHHII', tail[e + 4:e + 20])
    loc = tail.rfind(b'PK\x06\x07', 0, e)
    if loc >= 0:   # zip64
        z64_disk, z64_off, ndisks = struct.unpack('<IQI', tail[loc + 4:loc + 20])
        rec = read_span(P, z64_disk, z64_off, 56)
        assert rec[:4] == b'PK\x06\x06'
        _, _, _, _, cd_disk, _, n_all, cd_size, cd_off = struct.unpack('<QHHIIQQQQ', rec[4:56])
    print(f'{len(P)} pieces; central directory on piece {cd_disk} at {cd_off}, {cd_size} bytes, {n_all} files', flush=True)
    return read_span(P, cd_disk, cd_off, cd_size)


def parse_cd(cd):
    out, p = [], 0
    while p + 46 <= len(cd) and cd[p:p + 4] == b'PK\x01\x02':
        (method, crc, csize, usize, nlen, xlen, clen, disk, ia, ea, off) = struct.unpack('<10xH4xIIIHHHHHII', cd[p:p + 46])
        name = cd[p + 46:p + 46 + nlen].decode('utf-8', 'replace')
        x = cd[p + 46 + nlen:p + 46 + nlen + xlen]; q = 0
        while q + 4 <= len(x):
            hid, hl = struct.unpack('<HH', x[q:q + 4]); body = x[q + 4:q + 4 + hl]
            if hid == 1:   # zip64 extra: only the fields that overflowed, in this order
                r = 0
                if usize == 0xFFFFFFFF: usize = struct.unpack('<Q', body[r:r + 8])[0]; r += 8
                if csize == 0xFFFFFFFF: csize = struct.unpack('<Q', body[r:r + 8])[0]; r += 8
                if off == 0xFFFFFFFF: off = struct.unpack('<Q', body[r:r + 8])[0]; r += 8
                if disk == 0xFFFF: disk = struct.unpack('<I', body[r:r + 4])[0]; r += 4
            q += 4 + hl
        out.append((name, disk, off, csize, usize, method))
        p += 46 + nlen + xlen + clen
    return out


def fetch(P, disk, off, csize, method, nlen_guess=200):
    # one request for the local header and the data (the header's name and extra field are short); the data may run
    # on into the next piece: count from the header on
    blob = read_span(P, disk, off, min(30 + nlen_guess + csize, P[disk][2] - off + sum(p[2] for p in P[disk + 1:])))
    assert blob[:4] == b'PK\x03\x04', 'no local header'
    nlen, xlen = struct.unpack('<HH', blob[26:30])
    if 30 + nlen + xlen + csize > len(blob):
        blob = read_span(P, disk, off, 30 + nlen + xlen + csize)
    data = blob[30 + nlen + xlen:30 + nlen + xlen + csize]
    if method == 0:
        return data
    if method == 8:
        return zlib.decompress(data, -15)
    raise ValueError(f'compression method {method}')


def main():
    cmd = sys.argv[1]
    P = pieces()
    if cmd == 'index':
        rows = parse_cd(central_directory(P))
        with gzip.open(sys.argv[2], 'wt') as f:
            for r in rows:
                f.write('\t'.join(str(v) for v in r) + '\n')
        print(len(rows), 'files indexed;', sum(1 for r in rows if r[0].endswith('mix.wav')), 'mixes,',
              sum(1 for r in rows if r[0].endswith('.mid')), 'MIDI files; methods', sorted({r[5] for r in rows}), flush=True)
        for r in rows[:12]:
            print(r)
    elif cmd == 'get':
        idx = {}
        for line in gzip.open(sys.argv[2], 'rt'):
            n, d, o, c, u, m = line.rstrip('\n').split('\t'); idx[n] = (int(d), int(o), int(c), int(m))
        os.makedirs(sys.argv[3], exist_ok=True)
        for path in sys.argv[4:]:
            d, o, c, m = idx[path]
            b = fetch(P, d, o, c, m)
            out = os.path.join(sys.argv[3], path.replace('/', '__'))
            open(out, 'wb').write(b)
            print(path, len(b), 'bytes', flush=True)


if __name__ == '__main__':
    main()
