#include "stikko_net.h"
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#ifdef __APPLE__
#define ACCELERATE_NEW_LAPACK
#include <Accelerate/Accelerate.h>
#elif !defined(__wasm__)   // (the browser's: native/web/stikko_web.c)
#include <cblas.h>
#endif
#ifndef __APPLE__
#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif
#endif

// Inside, a picture of the sound is x[f][c][t]: bins, then channels, then time, so that whatever happens over the channels or over
// neighbouring bins is one matrix product over all 240 frames. Every line has one more place on both sides (TS), zeros where a
// convolution over time needs them, and every picture one more bin before and after it.
enum { T = STIKKO_NET_FRAMES, TS = T + 2, K = T / 2 + 1, FR = STIKKO_NET_BINS, MAXF = 616 };

typedef float v8 __attribute__((ext_vector_type(8), aligned(4)));
typedef int32_t i8 __attribute__((ext_vector_type(8), aligned(4)));
static inline v8 ld(const float *p) { v8 v; memcpy(&v, p, 32); return v; }
static inline void st(float *p, v8 v) { memcpy(p, &v, 32); }
static inline v8 sel(i8 m, v8 a, v8 b) { return (v8)(((i8)a & m) | ((i8)b & ~m)); }
static inline v8 clampv(v8 x, float lo, float hi) { v8 l = lo, h = hi; x = sel(x < l, l, x); return sel(x > h, h, x); }
static inline v8 expv(v8 x) {
    x = clampv(x, -87.f, 88.f);
    v8 z = x * 1.44269504088896f + 12582912.f, n = z - 12582912.f, r = x - n * 0.693145751953125f - n * 1.42860682030941723e-6f;
    v8 p = 1.f + r * (1.f + r * (.5f + r * (.166666671634f + r * (.0416664853692f + r * (.00833338592201f + r * .00139449816197f)))));
    i8 e = ((i8)z - 0x4B400000 + 127) << 23;
    return p * (v8)e;
}
static inline v8 sigv(v8 x) { return 1.f / (1.f + expv(-x)); }
static inline v8 tanhv(v8 x) { return 1.f - 2.f / (1.f + expv(2.f * x)); }

#ifdef STIKKO_PROF   // where the time goes (tools/sep/scnet_cli/speed.c)
#include <time.h>
double stikko_prof[8]; static double now(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec + t.tv_nsec * 1e-9; }
#define PROF(i, X) { double t_ = now(); X; stikko_prof[i] += now() - t_; }
#else
#define PROF(i, X) { X; }
#endif
static void gemm(int m, int k, int n, const float *a, int la, const float *b, int lb, float beta, float *c, int lc) {
    PROF(0, cblas_sgemm(CblasRowMajor, CblasNoTrans, CblasNoTrans, m, n, k, 1.f, a, la, b, lb, beta, c, lc))
}

typedef struct { const float *g1, *b1, *w1, *o1, *dw, *od, *g2, *b2, *w2, *o2; } Branch;
typedef struct { const float *w[3], *o[3]; Branch br[3][3]; const float *gw, *go; } Enc;
typedef struct { const float *g, *b, *wi[2], *wh[2], *wo[2], *l, *lo; } Path;
typedef struct { const float *fw, *fo, *w[3], *o[3]; } Dec;
struct StikkoNet { float *weights, *mem; Enc e[3]; Path p[6][2]; Dec d[3]; float *cs, *sn, *ics, *isn;
    float *x0, *x1, *x2, *skip[3], *tmp, *tr, *to, *gates, *hs, *cell; };

static const int CH[4] = {4, 32, 64, 128}, STEP[3] = {1, 4, 16}, KER[3] = {3, 4, 16}, DEPTH[3] = {3, 2, 1};
static void bands(int F, int n[3]) { int a = (int)ceil(F * 0.175), b = (int)ceil(F * (0.175 + 0.392)); n[0] = a; n[1] = b - a; n[2] = F - b; }
static int down(int n, int s) { return (n + s - 1) / s; }

static float half(uint16_t h) {
    uint32_t s = (uint32_t)(h & 0x8000) << 16, e = (h >> 10) & 31, m = h & 1023; union { uint32_t u; float f; } r;
    if (!e) { r.f = m * (1.f / 16777216.f); r.u |= s; return r.f; }
    r.u = s | (e == 31 ? 0x7F800000 | m << 13 : (e + 112) << 23 | m << 13); return r.f;
}

void stikko_net_close(StikkoNet *n) { if (n) { free(n->weights); free(n->mem); free(n); } }

#ifndef __wasm__
StikkoNet *stikko_net_open(const char *path) {
    FILE *f = fopen(path, "rb"); if (!f) return NULL;
    fseek(f, 0, SEEK_END); long bytes = ftell(f); fseek(f, 0, SEEK_SET);
    void *raw = malloc(bytes); StikkoNet *n = raw && fread(raw, 1, bytes, f) == (size_t)bytes ? stikko_net_load(raw, bytes) : NULL;
    fclose(f); free(raw); return n;
}
#endif

StikkoNet *stikko_net_load(const void *file, long bytes) {
    const uint16_t *raw = file; long N = bytes / 2; StikkoNet *n = calloc(1, sizeof *n);
    if (!n || !(n->weights = malloc(N * sizeof(float)))) { stikko_net_close(n); return NULL; }
    for (long i = 0; i < N; i++) n->weights[i] = half(raw[i]);
    const float *w = n->weights, *end = w + N;
#define TAKE(p, k) { p = w; w += (k); }
    for (int e = 0; e < 3; e++) { Enc *E = &n->e[e]; int ci = CH[e], c = CH[e + 1], h = c / 4;
        for (int b = 0; b < 3; b++) { TAKE(E->w[b], c * KER[b] * ci) TAKE(E->o[b], c) }
        for (int b = 0; b < 3; b++) for (int k = 0; k < DEPTH[b]; k++) { Branch *B = &E->br[b][k];
            TAKE(B->g1, c) TAKE(B->b1, c) TAKE(B->w1, 3 * 2 * h * c) TAKE(B->o1, 2 * h) TAKE(B->dw, 3 * h) TAKE(B->od, h) TAKE(B->g2, h) TAKE(B->b2, h) TAKE(B->w2, c * h) TAKE(B->o2, c) }
        TAKE(E->gw, 3 * c * 3 * c) TAKE(E->go, c) }
    for (int i = 0; i < 6; i++) for (int q = 0; q < 2; q++) { Path *P = &n->p[i][q]; int d = i & 1 ? 256 : 128;
        TAKE(P->g, d) TAKE(P->b, d) for (int s = 0; s < 2; s++) { TAKE(P->wi[s], 4 * d * d) TAKE(P->wh[s], 4 * d * d) TAKE(P->wo[s], 4 * d) } TAKE(P->l, d * 2 * d) TAKE(P->lo, d) }
    for (int j = 0; j < 3; j++) { Dec *D = &n->d[j]; int c = CH[3 - j], co = CH[2 - j];
        TAKE(D->fw, 3 * 2 * c * 3 * c) TAKE(D->fo, 2 * c) for (int b = 0; b < 3; b++) { TAKE(D->w[b], KER[b] * co * c) TAKE(D->o[b], co) } }
    if (w != end) { stikko_net_close(n); return NULL; }
    // memory for the pictures, once
    size_t big = (size_t)(MAXF + 2) * 32 * TS, low = (size_t)(60 + 2) * 256 * TS, s0 = 2 * big + low, need = 0; float **P[] = {&n->x0, &n->x1, &n->x2, &n->skip[0], &n->skip[1], &n->skip[2], &n->tmp, &n->tr, &n->to, &n->gates, &n->hs, &n->cell, &n->cs, &n->sn, &n->ics, &n->isn};
    size_t S[] = {big + 1024 * TS, s0, s0, big, (size_t)(186 + 2) * 64 * TS, (size_t)(57 + 2) * 128 * TS, 1024 * TS * 2, (size_t)T * 256 * 64, (size_t)T * 512 * 64, 1024 * TS, 512 * TS, 512 * TS, T * K, T * K, K * T, K * T};
    for (int i = 0; i < 16; i++) need += (S[i] + 31) & ~31;
    if (!(n->mem = calloc(need, sizeof(float)))) { stikko_net_close(n); return NULL; }
    float *m = n->mem; for (int i = 0; i < 16; i++) { *P[i] = m; m += (S[i] + 31) & ~31; }
    // the Fourier transform over time, as matrices (as in the network: "ortho")
    double r = 1 / sqrt((double)T);
    for (int t = 0; t < T; t++) for (int k = 0; k < K; k++) { double a = 2 * M_PI * ((long)k * t % T) / T, g = k == 0 || k == K - 1 ? 1 : 2;
        n->cs[t * K + k] = cos(a) * r; n->sn[t * K + k] = -sin(a) * r; n->ics[k * T + t] = g * cos(a) * r; n->isn[k * T + t] = -g * sin(a) * r; }
    return n;
}

// GroupNorm with one group: (x - mean) / sd over everything, then a gain and an offset for each channel. lines: x + (f c + i) * s
static void norm(const float *x, float *y, int F, int c, int len, int s, const float *g, const float *b) {
    double sum = 0, sq = 0;
    for (int i = 0; i < F * c; i++) { const float *p = x + (size_t)i * s; v8 a = 0.f, q = 0.f; int t = 0; for (; t + 8 <= len; t += 8) { v8 v = ld(p + t); a += v; q += v * v; }
        float u = 0, w = 0; for (; t < len; t++) { u += p[t]; w += p[t] * p[t]; } for (int k = 0; k < 8; k++) { u += a[k]; w += q[k]; } sum += u; sq += w; }
    double N = (double)F * c * len, mean = sum / N, inv = 1 / sqrt(sq / N - mean * mean + 1e-5);
    for (int f = 0; f < F; f++) for (int i = 0; i < c; i++) { const float *p = x + ((size_t)f * c + i) * s; float *o = y + ((size_t)f * c + i) * s, k = (float)(inv * g[i]), d = (float)(b[i] - mean * inv * g[i]);
        int t = 0; for (; t + 8 <= len; t += 8) st(o + t, ld(p + t) * k + d); for (; t < len; t++) o[t] = p[t] * k + d; }
}
static void addto(float *y, const float *x, int len) { int t = 0; for (; t + 8 <= len; t += 8) st(y + t, ld(y + t) + ld(x + t)); for (; t < len; t++) y[t] += x[t]; }
static void addc(float *y, float v, int len) { int t = 0; for (; t + 8 <= len; t += 8) st(y + t, ld(y + t) + v); for (; t < len; t++) y[t] += v; }

// one residual branch of the encoder, for one bin: x [c][TS], u: scratch of 2 c lines
static void branch(const Branch *B, float *x, int c, float *u) {
    int h = c / 4; float *a = u, *b = u + c * TS;   // a: normalized (zeros at the ends), then the gated h lines; b: 2 h lines
    norm(x + 1, a + 1, 1, c, T, TS, B->g1, B->b1); for (int i = 0; i < c; i++) a[i * TS] = a[i * TS + TS - 1] = 0;
    for (int m = 0; m < 3; m++) gemm(2 * h, c, T, B->w1 + m * 2 * h * c, c, a + m, TS, m ? 1.f : 0.f, b + 1, TS);
    for (int i = 0; i < h; i++) { float *p = b + i * TS + 1, *q = b + (h + i) * TS + 1, *o = a + i * TS + 1; v8 k = B->o1[i], l = B->o1[h + i];
        for (int t = 0; t < T; t += 8) st(o + t, (ld(p + t) + k) * sigv(ld(q + t) + l)); a[i * TS] = a[i * TS + TS - 1] = 0; }
    for (int i = 0; i < h; i++) { const float *w = B->dw + 3 * i, *p = a + i * TS; float *o = b + i * TS + 1; v8 k = B->od[i]; for (int t = 0; t < T; t += 8) st(o + t, ld(p + t) * w[0] + ld(p + t + 1) * w[1] + ld(p + t + 2) * w[2] + k); }
    norm(b + 1, a + 1, 1, h, T, TS, B->g2, B->b2);
    for (int i = 0; i < h; i++) { float *p = a + i * TS + 1; for (int t = 0; t < T; t += 8) { v8 v = ld(p + t); st(p + t, v * sigv(v)); } }
    gemm(c, h, T, B->w2, h, a + 1, TS, 1.f, x + 1, TS); for (int i = 0; i < c; i++) addc(x + i * TS + 1, B->o2[i], T);
}
static void gelu(float *p) {   // exact: x times the normal distribution's cumulative
    for (int t = 0; t < T; t += 8) { v8 x = ld(p + t), a = x * .70710678118654752f; i8 neg = a < (v8)0.f; a = sel(neg, -a, a);
        v8 q = 1.f / (1.f + .3275911f * a), e = q * (.254829592f + q * (-.284496736f + q * (1.421413741f + q * (-1.453152027f + q * 1.061405429f)))) * expv(-a * a) * .5f;
        st(p + t, x * sel(neg, e, 1.f - e)); }
}
// 3 by 3 over bins and time: w [3 times][co][3 ci]; x has an empty bin on both sides and empty ends
static void conv33(const float *w, const float *o, const float *x, int F, int ci, int co, float *y) {
    for (int f = 0; f < F; f++) { float *q = y + (size_t)f * co * TS + 1; const float *p = x + ((ptrdiff_t)f - 1) * ci * TS;
        for (int m = 0; m < 3; m++) gemm(co, 3 * ci, T, w + m * co * 3 * ci, 3 * ci, p + m, TS, m ? 1.f : 0.f, q, TS);
        for (int i = 0; i < co; i++) addc(q + i * TS, o[i], T); }
}

// x [F][ci] -> y [F'][c], skip the same before the last step. Returns F'
static int encode(StikkoNet *n, int e, const float *x, int F, float *y, float *skip, int len[3]) {
    const Enc *E = &n->e[e]; int ci = CH[e], c = CH[e + 1], nb[3], at = 0, out = 0; bands(F, nb);
    for (int b = 0; b < 3; b++) { int s = STEP[b], k = KER[b], pad = b ? down(nb[b], s) * s - nb[b] : 2, left = pad / 2, G = b ? down(nb[b], s) : nb[b]; len[b] = G;
        for (int g = 0; g < G; g++, out++) { float *q = skip + (size_t)out * c * TS; int f0 = g * s - left, a = f0 < 0 ? -f0 : 0, z = f0 + k > nb[b] ? nb[b] - f0 : k;   // the part of the kernel that is inside the band
            gemm(c, (z - a) * ci, T, E->w[b] + a * ci, k * ci, x + (size_t)(at + f0 + a) * ci * TS + 1, TS, 0.f, q + 1, TS);
            for (int i = 0; i < c; i++) { addc(q + i * TS + 1, E->o[b][i], T); }
            for (int d = 0; d < DEPTH[b]; d++) branch(&E->br[b][d], q, c, n->tmp);
            for (int i = 0; i < c; i++) { gelu(q + i * TS + 1); q[i * TS] = q[i * TS + TS - 1] = 0; } }
        at += nb[b]; }
    memset(skip + (size_t)out * c * TS, 0, c * TS * sizeof(float)); memset(skip - c * TS, 0, c * TS * sizeof(float));
    conv33(E->gw, E->go, skip, out, c, c, y);
    return out;
}

// a bidirectional LSTM and the layer after it. x: S steps of [d][N], lines s apart, steps x_step apart; y the same (added to when add)
static void lstm(StikkoNet *n, const Path *P, const float *x, size_t step, int s, int S, int N, int d, float *y, int add) {
    float *O = n->to, *G = n->gates; int N8 = (N + 7) & ~7;
    for (int dir = 0; dir < 2; dir++) { float *C = n->cell; memset(C, 0, (size_t)d * N8 * sizeof(float)); const float *H = NULL;
        for (int q = 0; q < S; q++) { int i = dir ? S - 1 - q : q; float *o = O + ((size_t)i * 2 + dir) * d * N8;
            gemm(4 * d, d, N, P->wi[dir], d, x + i * step, s, 0.f, G, N8); if (H) gemm(4 * d, d, N, P->wh[dir], d, H, N8, 1.f, G, N8);
            const float *B = P->wo[dir];
            for (int u = 0; u < d; u++) { float *g0 = G + (size_t)u * N8, *g1 = g0 + (size_t)d * N8, *g2 = g1 + (size_t)d * N8, *g3 = g2 + (size_t)d * N8, *c = C + (size_t)u * N8, *h = o + (size_t)u * N8; v8 b0 = B[u], b1 = B[d + u], b2 = B[2 * d + u], b3 = B[3 * d + u];
                for (int t = 0; t < N; t += 8) { v8 v = sigv(ld(g1 + t) + b1) * ld(c + t) + sigv(ld(g0 + t) + b0) * tanhv(ld(g2 + t) + b2); st(c + t, v); st(h + t, sigv(ld(g3 + t) + b3) * tanhv(v)); } }
            H = o; } }
    for (int i = 0; i < S; i++) { float *o = y + i * step; gemm(d, 2 * d, N, P->l, 2 * d, O + (size_t)i * 2 * d * N8, N8, add ? 1.f : 0.f, o, s); for (int u = 0; u < d; u++) addc(o + (size_t)u * s, P->lo[u], N); }
}
static void flip(const float *x, float *y, int F, int d, int len, int s, int lf, int back) {   // [f][c][t] <-> [t][c][f]
    for (int c = 0; c < d; c++) for (int f0 = 0; f0 < F; f0 += 8) for (int t0 = 0; t0 < len; t0 += 8) { int f1 = f0 + 8 < F ? f0 + 8 : F, t1 = t0 + 8 < len ? t0 + 8 : len;
        if (back) { for (int f = f0; f < f1; f++) { float *o = y + ((size_t)f * d + c) * s; for (int t = t0; t < t1; t++) o[t] += x[((size_t)t * d + c) * lf + f]; } }
        else for (int f = f0; f < f1; f++) { const float *p = x + ((size_t)f * d + c) * s; for (int t = t0; t < t1; t++) y[((size_t)t * d + c) * lf + f] = p[t]; } }
}

static void decode(StikkoNet *n, int j, float *x, const float *skip, int F, const int len[3], const int want[3], float *u, float *y) {
    const Dec *D = &n->d[j]; int c = CH[3 - j], co = CH[2 - j], at = 0, out = 0;
    for (size_t i = 0; i < (size_t)F * c; i++) { addto(x + i * TS + 1, skip + i * TS + 1, T); x[i * TS] = x[i * TS + TS - 1] = 0; }
    memset(x - c * TS, 0, c * TS * sizeof(float)); memset(x + (size_t)F * c * TS, 0, c * TS * sizeof(float));
    conv33(D->fw, D->fo, x, F, c, 2 * c, u);
    for (int f = 0; f < F; f++) for (int i = 0; i < c; i++) { float *p = u + ((size_t)f * 2 * c + i) * TS + 1, *g = p + (size_t)c * TS, *o = x + ((size_t)f * c + i) * TS + 1; for (int t = 0; t < T; t += 8) st(o + t, ld(p + t) * sigv(ld(g + t))); }
    for (int b = 0; b < 3; b++) { int k = KER[b], s = STEP[b], cut = b ? (len[b] * s - want[b]) / 2 : 1;
        if (!b) for (int f = 0; f < want[0]; f++, out++) { int a = f ? 0 : 1, z = f + 1 < len[0] ? 3 : 2; float *o = y + (size_t)out * co * TS + 1;   // overlapping: a convolution
            gemm(co, (z - a) * c, T, D->w[0] + a * c, 3 * c, x + (size_t)(f - 1 + a) * c * TS + 1, TS, 0.f, o, TS); }
        else for (int g = 0; g < len[b]; g++) { int f0 = g * s - cut, a = f0 < 0 ? -f0 : 0, z = f0 + k > want[b] ? want[b] - f0 : k; if (z <= a) continue;
            gemm((z - a) * co, c, T, D->w[b] + (size_t)a * co * c, c, x + (size_t)(at + g) * c * TS + 1, TS, 0.f, y + (size_t)(out + f0 + a) * co * TS + 1, TS); }
        if (b) out += want[b]; for (int f = out - want[b]; f < out; f++) for (int i = 0; i < co; i++) addc(y + ((size_t)f * co + i) * TS + 1, D->o[b][i], T);
        at += len[b]; }
}

int stikko_net_run(StikkoNet *n, const float *in, float *res) {
    // [4][f][t] -> [f][4][t], mean 0 and sd 1
    double sum = 0, sq = 0; for (size_t i = 0; i < 4 * FR; i++) { const float *p = in + i * T; v8 a = 0.f, q = 0.f; for (int t = 0; t < T; t += 8) { v8 v = ld(p + t); a += v; q += v * v; } float u = 0, w = 0; for (int k = 0; k < 8; k++) { u += a[k]; w += q[k]; } sum += u; sq += w; }
    double N = 4.0 * FR * T, mean = sum / N, sd = sqrt(fmax(0, sq / N - mean * mean)); float k = (float)(1 / (1e-5 + sd)), m = (float)mean, sdf = (float)sd;
    float *x = n->x0; for (int f = 0; f < FR; f++) for (int c = 0; c < 4; c++) { const float *p = in + ((size_t)c * FR + f) * T; float *o = x + ((size_t)f * 4 + c) * TS + 1; for (int t = 0; t < T; t += 8) st(o + t, (ld(p + t) - m) * k); }
    int F[4] = {FR, 0, 0, 0}, len[3][3], want[3][3]; float *a = n->x1 + 256 * TS, *b = n->x2 + 256 * TS, *sk[3] = {n->skip[0] + 32 * TS, n->skip[1] + 64 * TS, n->skip[2] + 128 * TS};
    const float *cur = x; for (int e = 0; e < 3; e++) { bands(F[e], want[e]); PROF(1, F[e + 1] = encode(n, e, cur, F[e], a, sk[e], len[e])) float *z = a; a = b; b = z; cur = z; }
    // the middle: over the bins and over time in turn, six times, and every second time on the time axis' own Fourier transform
    int Q = F[3], LF = (Q + 7) & ~7; float *y = b, *w = a;   // y: the picture
    for (int i = 0; i < 6; i++) { int d = i & 1 ? 256 : 128, L = i & 1 ? K : T; const Path *P = n->p[i];
        norm(y + 1, w + 1, Q, d, L, TS, P[0].g, P[0].b); PROF(2, lstm(n, &P[0], w + 1, (size_t)d * TS, TS, Q, L, d, y + 1, 1))
        norm(y + 1, w + 1, Q, d, L, TS, P[1].g, P[1].b); PROF(4, flip(w + 1, n->tr, Q, d, L, TS, LF, 0)) PROF(3, lstm(n, &P[1], n->tr, (size_t)d * LF, LF, L, Q, d, n->tr, 0)) PROF(4, flip(n->tr, y + 1, Q, d, L, TS, LF, 1))
        for (int f = 0; f < Q; f++) if (i & 1) { const float *p = y + (size_t)f * 256 * TS + 1; float *o = w + (size_t)f * 128 * TS + 1; gemm(128, K, T, p, TS, n->ics, T, 0.f, o, TS); gemm(128, K, T, p + 128 * TS, TS, n->isn, T, 1.f, o, TS); }
            else { const float *p = y + (size_t)f * 128 * TS + 1; float *o = w + (size_t)f * 256 * TS + 1; gemm(128, T, K, p, TS, n->cs, K, 0.f, o, TS); gemm(128, T, K, p, TS, n->sn, K, 0.f, o + 128 * TS, TS); }
        float *z = y; y = w; w = z; }
    float *o = n->x0 + 256 * TS; for (int j = 0; j < 3; j++) { int e = 2 - j; PROF(5, decode(n, j, y, sk[e], F[e + 1], len[e], want[e], w, o)) float *z = y; y = o; o = z; }
    for (int f = 0; f < FR; f++) for (int c = 0; c < 4; c++) { const float *p = y + ((size_t)f * 4 + c) * TS + 1; float *q = res + ((size_t)c * FR + f) * T; for (int t = 0; t < T; t += 8) st(q + t, ld(p + t) * sdf + m); }
    return 0;
}
