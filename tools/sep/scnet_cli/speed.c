// Where the time of the drum separation network goes: speed WEIGHTS.bin (stikko_net.c built with -DSTIKKO_PROF), on noise.
#include "stikko_net.h"
#include <stdio.h>
#include <stdlib.h>
#include <time.h>
extern double stikko_prof[8];
int main(int c, char **v) {
    size_t N = 4 * (size_t)STIKKO_NET_BINS * STIKKO_NET_FRAMES; float *x = malloc(4 * N), *y = malloc(4 * N); if (c < 2 || !x || !y) return 2;
    unsigned s = 1; for (size_t i = 0; i < N; i++) { s = s * 1664525u + 1013904223u; x[i] = ((s >> 8) / 16777216.f - .5f) * .01f; }
    StikkoNet *n = stikko_net_open(v[1]); if (!n) { puts("no network"); return 1; }
    for (int i = 0; i < 6; i++) { struct timespec a, b; for (int k = 0; k < 8; k++) stikko_prof[k] = 0;
        clock_gettime(CLOCK_MONOTONIC, &a); stikko_net_run(n, x, y); clock_gettime(CLOCK_MONOTONIC, &b);
        printf("%.3f s: matrices %.3f | encoder %.3f, over bins %.3f, over time %.3f, turning %.3f, decoder %.3f\n", b.tv_sec - a.tv_sec + (b.tv_nsec - a.tv_nsec) * 1e-9, stikko_prof[0], stikko_prof[1], stikko_prof[2], stikko_prof[3], stikko_prof[4], stikko_prof[5]); }
    stikko_net_close(n); return 0;
}
