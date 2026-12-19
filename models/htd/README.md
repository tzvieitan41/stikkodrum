# HTDemucs for the iPhone app

- `htd.mlpackage`: HTDemucs (Meta, MIT licence, github.com/facebookresearch/demucs) as Core ML, 16-bit with the norms
  in 32-bit, without its STFT (native/ios/HtdCore.swift does it). Made by tools/sep/htd_coreml.py on branch sep-exp
  (.github/workflows/coreml.yml). `weight.bin` is kept in two halves (GitHub takes at most 100MB a file):
  scripts/build-ios.sh joins them and compiles the model into the app. Not used by the web app.
- `hits.json`: the hit model mix-d1r, trained on HTDemucs drum tracks (branch sep-exp, tools/bench/models/htd/),
  used by the app in place of the one in index.html when the drums come from HTDemucs.
- `coreml-meta.json`: shapes, and numbers to check the model with (tools/sep/coreml_check.py).
