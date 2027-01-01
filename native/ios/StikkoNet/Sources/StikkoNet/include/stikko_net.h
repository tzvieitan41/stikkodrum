// SCNet (starrytong, MIT), the drums only, written out for this one network: plain C on the matrix routines that every Apple
// device has (Accelerate). The weights are models/scnet/scnet-drums-f16.bin, in the order in which they are read here
// (tools/sep/scnet_pack.py).
#ifndef STIKKO_NET_H
#define STIKKO_NET_H
#define STIKKO_NET_BINS 2049     // bins of a 4096 spectrum
#define STIKKO_NET_FRAMES 240    // frames at a time
typedef struct StikkoNet StikkoNet;
// NULL when the file is missing or not the right one
StikkoNet *stikko_net_open(const char *path);
StikkoNet *stikko_net_load(const void *file, long bytes);   // the same from memory; the file's bytes are not needed afterwards
// x and y: [4][BINS][FRAMES], the spectra of left (re, im) and right (re, im). One call at a time. 0 when it went well.
int stikko_net_run(StikkoNet *n, const float *x, float *y);
void stikko_net_close(StikkoNet *n);
#endif
