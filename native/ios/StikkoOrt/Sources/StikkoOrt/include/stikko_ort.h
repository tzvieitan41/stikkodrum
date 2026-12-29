// A network with one input "x" and one output "y" (32-bit floats) on ONNX Runtime's processor code, for ScnetCore.swift.
#ifndef STIKKO_ORT_H
#define STIKKO_ORT_H
#include <stdint.h>
typedef struct stikko_ort stikko_ort;
// NULL when it fails; why goes into err (errLen bytes)
stikko_ort *_Nullable stikko_ort_open(const char *_Nonnull path, int threads, char *_Nonnull err, int errLen);
// in and out hold the whole shape (dims numbers, the same for both); 0 when all went well
int stikko_ort_run(stikko_ort *_Nonnull o, float *_Nonnull in, float *_Nonnull out, const int64_t *_Nonnull shape, int dims, char *_Nonnull err, int errLen);
void stikko_ort_close(stikko_ort *_Nullable o);
#endif
