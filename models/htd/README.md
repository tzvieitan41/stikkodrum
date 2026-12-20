# HTDemucs for the iPhone app

- `htd.mlpackage`: HTDemucs (Meta, MIT licence, github.com/facebookresearch/demucs) as Core ML, 16-bit with the norms
  in 32-bit, without its STFT (native/ios/HtdCore.swift does it). Made by tools/sep/htd_coreml.py on branch sep-exp
  (.github/workflows/coreml.yml). `weight.bin` is kept in two halves (GitHub takes at most 100MB a file):
  scripts/build-ios.sh joins them and compiles the model into the app. Not used by the web app.
- `hits.json`: the hit model, used by the app in place of the one in index.html when the drums come from HTDemucs.
  Since 0.26.0 mix-d3ra (branch sep-exp, tools/bench/models/htd/): trained on HTDemucs drum tracks of the five song
  sets and of 3600 songs with produced pop drums (tools/bench/produced.py: drum-machine and sample kits, dance beats).
  It carries its own first pass (`first`, the plain mix-d3p) and two settings of the detector (`tkTom`, `tomRun.k`).
  Scores (overall F1, drum track from HTDemucs; d1r = 0.24/0.25): songs 84/84, percussion 75/75, concerts 74/75,
  fills 75/74, room 63/63, produced pop 46/71. Weaker than d1r on the open hi-hat of acoustic kits (3-15 points).
  On a disco excerpt of a real song: off-beat hi-hats 0/19 -> 10/19, toms drawn on the kicks 17 -> 8.
- `coreml-meta.json`: shapes, and numbers to check the model with (tools/sep/coreml_check.py).
