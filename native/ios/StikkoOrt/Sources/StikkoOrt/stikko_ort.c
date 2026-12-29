#include "stikko_ort.h"
#if __has_include(<onnxruntime/onnxruntime_c_api.h>)
#include <onnxruntime/onnxruntime_c_api.h>
#else
#include "onnxruntime_c_api.h"   // the check on a Mac (tools/sep/scnet_cli)
#endif
#include <stdlib.h>
#include <string.h>

struct stikko_ort { const OrtApi *g; OrtEnv *env; OrtSession *net; OrtMemoryInfo *mem; };

static int bad(const OrtApi *g, OrtStatus *st, char *err, int n) {
    if (!st) return 0;
    strlcpy(err, g->GetErrorMessage(st), (size_t)n); g->ReleaseStatus(st); return 1;
}

stikko_ort *stikko_ort_open(const char *path, int threads, char *err, int n) {
    const OrtApi *g = OrtGetApiBase()->GetApi(ORT_API_VERSION);
    if (!g) { strlcpy(err, "another version of ONNX Runtime", (size_t)n); return NULL; }
    stikko_ort *o = calloc(1, sizeof *o); OrtSessionOptions *so = NULL; o->g = g;
    // without the arena and the memory pattern: about half the memory, the same speed (measured on Android);
    // threads that have nothing to do sleep, for the sound and the picture need the processor too
    int fail = bad(g, g->CreateEnv(ORT_LOGGING_LEVEL_WARNING, "stikko", &o->env), err, n) || bad(g, g->CreateSessionOptions(&so), err, n)
        || bad(g, g->SetIntraOpNumThreads(so, threads), err, n) || bad(g, g->SetSessionGraphOptimizationLevel(so, ORT_ENABLE_ALL), err, n)
        || bad(g, g->DisableCpuMemArena(so), err, n) || bad(g, g->DisableMemPattern(so), err, n)
        || bad(g, g->AddSessionConfigEntry(so, "session.intra_op.allow_spinning", getenv("STIKKO_SPIN") ? "1" : "0"), err, n)
        || bad(g, g->CreateSession(o->env, path, so, &o->net), err, n)
        || bad(g, g->CreateCpuMemoryInfo(OrtDeviceAllocator, OrtMemTypeDefault, &o->mem), err, n);
    if (so) g->ReleaseSessionOptions(so);
    if (fail) { stikko_ort_close(o); return NULL; }
    return o;
}

int stikko_ort_run(stikko_ort *o, float *in, float *out, const int64_t *shape, int dims, char *err, int n) {
    const OrtApi *g = o->g; OrtValue *x = NULL, *y = NULL; size_t bytes = sizeof(float);
    for (int i = 0; i < dims; i++) bytes *= (size_t)shape[i];
    const char *const xs[] = {"x"}, *const ys[] = {"y"};
    int fail = bad(g, g->CreateTensorWithDataAsOrtValue(o->mem, in, bytes, shape, (size_t)dims, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT, &x), err, n)
        || bad(g, g->CreateTensorWithDataAsOrtValue(o->mem, out, bytes, shape, (size_t)dims, ONNX_TENSOR_ELEMENT_DATA_TYPE_FLOAT, &y), err, n)
        || bad(g, g->Run(o->net, NULL, xs, (const OrtValue *const *)&x, 1, ys, 1, &y), err, n);
    if (x) g->ReleaseValue(x);
    if (y) g->ReleaseValue(y);
    return fail;
}

void stikko_ort_close(stikko_ort *o) {
    if (!o) return;
    if (o->mem) o->g->ReleaseMemoryInfo(o->mem);
    if (o->net) o->g->ReleaseSession(o->net);
    if (o->env) o->g->ReleaseEnv(o->env);
    free(o);
}
