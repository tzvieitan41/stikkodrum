#!/bin/bash
# The drum separator for the browser: native/ios/StikkoNet in C -> stikko-net.wasm, and stikko-net-fma.wasm for browsers with the
# newer multiply-and-add instruction. Needs Zig as the C compiler (pip install ziglang). Run it after a change in the C, and commit both.
set -e; cd "$(dirname "$0")/.."
ZIG="${ZIG:-python3 -m ziglang}"
build(){ $ZIG cc -target wasm32-wasi -mexec-model=reactor -O3 -fno-math-errno -msimd128 $1 -Inative/ios/StikkoNet/Sources/StikkoNet/include -Wl,--strip-all -Wl,--max-memory=536870912 -Wno-unused native/web/stikko_web.c -o $2; }
build "" stikko-net.wasm
build "-mrelaxed-simd" stikko-net-fma.wasm
ls -l stikko-net*.wasm
