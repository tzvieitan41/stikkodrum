// The app's drum separator for the browser: native/ios/StikkoNet (SCNet, in C) as WebAssembly, with its own matrix product in place of
// Apple's, and the memory calls a page needs. Built by scripts/build-web-net.sh into stikko-net.wasm, run by scnet-worker.js.
#include <stddef.h>
#include <stdint.h>
#include <wasm_simd128.h>
enum { CblasRowMajor = 101, CblasNoTrans = 111 };
static void cblas_sgemm(int order, int ta, int tb, int m, int n, int k, float alpha, const float *a, int la, const float *b, int lb, float beta, float *c, int lc);
#include "../ios/StikkoNet/Sources/StikkoNet/stikko_net.c"

#ifdef __wasm_relaxed_simd__
#define MADD(s, x, y) wasm_f32x4_relaxed_madd(x, y, s)
#else
#define MADD(s, x, y) wasm_f32x4_add(s, wasm_f32x4_mul(x, y))
#endif
enum { MR = 4, NR = 12, KC = 384 };
static float pack[KC * NR] __attribute__((aligned(64)));
#define ROW(r) v128_t c##r##0 = wasm_f32x4_const_splat(0), c##r##1 = c##r##0, c##r##2 = c##r##0;
#define MUL(r) { v128_t v = wasm_v128_load32_splat(a##r + i); c##r##0 = MADD(c##r##0, v, b0); c##r##1 = MADD(c##r##1, v, b1); c##r##2 = MADD(c##r##2, v, b2); }
#define OUT(r) { float *q = c + (size_t)r * lc; if (add) { c##r##0 = wasm_f32x4_add(c##r##0, wasm_v128_load(q)); c##r##1 = wasm_f32x4_add(c##r##1, wasm_v128_load(q + 4)); c##r##2 = wasm_f32x4_add(c##r##2, wasm_v128_load(q + 8)); } \
    wasm_v128_store(q, c##r##0); wasm_v128_store(q + 4, c##r##1); wasm_v128_store(q + 8, c##r##2); }
static void four(int k, const float *a0, int la, float *c, int lc, int add) {
    const float *a1 = a0 + la, *a2 = a1 + la, *a3 = a2 + la, *b = pack; ROW(0) ROW(1) ROW(2) ROW(3)
    for (int i = 0; i < k; i++, b += NR) { v128_t b0 = wasm_v128_load(b), b1 = wasm_v128_load(b + 4), b2 = wasm_v128_load(b + 8); MUL(0) MUL(1) MUL(2) MUL(3) }
    OUT(0) OUT(1) OUT(2) OUT(3)
}
static void one(int k, const float *a0, float *c, int lc, int add) {
    const float *b = pack; ROW(0)
    for (int i = 0; i < k; i++, b += NR) { v128_t b0 = wasm_v128_load(b), b1 = wasm_v128_load(b + 4), b2 = wasm_v128_load(b + 8); MUL(0) }
    OUT(0)
}
// c = a b (+ c): row-major, a [m][k], b [k][n]. Twelve columns of b at a time, packed
static void cblas_sgemm(int order, int ta, int tb, int m, int n, int k, float alpha, const float *a, int la, const float *b, int lb, float beta, float *c, int lc) {
    for (int k0 = 0; k0 < k; k0 += KC) { int kk = k - k0 < KC ? k - k0 : KC, add = beta != 0.f || k0 > 0;
        for (int j = 0; j < n; j += NR) { int w = n - j < NR ? n - j : NR; const float *p = b + (size_t)k0 * lb + j; float *q = pack;
            if (w == NR) for (int i = 0; i < kk; i++, p += lb, q += NR) { wasm_v128_store(q, wasm_v128_load(p)); wasm_v128_store(q + 4, wasm_v128_load(p + 4)); wasm_v128_store(q + 8, wasm_v128_load(p + 8)); }
            else for (int i = 0; i < kk; i++, p += lb, q += NR) for (int t = 0; t < NR; t++) q[t] = t < w ? p[t] : 0;
            const float *aa = a + k0; int i = 0;
            if (w == NR) { for (; i + MR <= m; i += MR) four(kk, aa + (size_t)i * la, la, c + (size_t)i * lc + j, lc, add); for (; i < m; i++) one(kk, aa + (size_t)i * la, c + (size_t)i * lc + j, lc, add); }
            else { float u[MR * NR]; for (; i < m; i += MR) { int h = m - i < MR ? m - i : MR;
                if (h == MR) four(kk, aa + (size_t)i * la, la, u, NR, 0); else for (int r = 0; r < h; r++) one(kk, aa + (size_t)(i + r) * la, u + r * NR, NR, 0);
                for (int r = 0; r < h; r++) { float *o = c + (size_t)(i + r) * lc + j; for (int t = 0; t < w; t++) o[t] = u[r * NR + t] + (add ? o[t] : 0); } } } } }
}

// The memory: one piece of everything, never given back. The page puts the file with the weights (20 MB) where the spectra go afterwards.
#define PUBLIC(name) __attribute__((export_name(#name)))
enum { SPEC = 4 * STIKKO_NET_BINS * STIKKO_NET_FRAMES };
static float *room; static size_t has; static StikkoNet *net;
PUBLIC(room) float *web_room(size_t bytes) { has = bytes > 2 * SPEC * sizeof(float) ? bytes : 2 * SPEC * sizeof(float); return room = malloc(has); }
PUBLIC(open) int web_open(long bytes) { net = stikko_net_load(room, bytes); return net != NULL; }
PUBLIC(run) int web_run(void) { return net ? stikko_net_run(net, room, room + SPEC) : 1; }   // in: the first half of the room, out: the second
