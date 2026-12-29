# Credits and licences

This app ships third-party components so drum separation can run entirely in the browser. No network call is made at playback time after the files have been downloaded with the site.

## Open-Unmix UMX-HQ drums

- What: the drums network from Open-Unmix UMX-HQ, weights published by Inria / SigSep (Fabian-Robert Stöter, Antoine Liutkus and co-authors), trained on MUSDB18-HQ.
- Files in this repo: `models/umxhq-drums.onnx` (35,623,507 bytes, the original) and `models/umxhq-drums-q8.onnx` (9,126,376 bytes, SHA-256 `bafb9d8b88fd94490ea26d641013743a8dc5995c991f47bb950909ccbcd61dcb`), the one the app uses: the same network with its LSTM and matrix weights stored as 8-bit integers (onnxruntime dynamic quantization, one scale per output channel; `tools/sep/quantize.py`). Same accuracy on the song benchmark; a quarter of the size.
- SHA-256 of the original: `471628e1e48138a634f962a89f622929980cf5485ed0a4e6e648e9dfcd1145d9`
- Source weights: [Zenodo 3370489](https://doi.org/10.5281/zenodo.3370489), file `drums-9619578f.pth`.
- ONNX export used here: [MixDirective/open-unmix-umxhq-drums-onnx](https://huggingface.co/MixDirective/open-unmix-umxhq-drums-onnx) (weights unchanged, STFT left outside the graph).
- Licence: **MIT**. Copyright (c) 2019 Inria. See `models/UMX-LICENSE`.
- Commercial use: **allowed**. MIT permits use, modification, and sale. It does not grant any rights in the songs a user uploads; those stay with their owners.
- The heavier `umxl` weights are CC BY-NC-SA and are **not** included.

Please cite Stöter, Uhlich, Liutkus, Mitsufuji, “Open-Unmix — A Reference Implementation for Music Source Separation”, Journal of Open Source Software, 2019.

## SCNet (iPhone and Android apps)

- What: SCNet by starrytong, the MUSDB18-HQ checkpoint, drums only, in 8 bits (`models/scnet/scnet-drums-q8.onnx`), run with Microsoft's ONNX Runtime (MIT): `com.microsoft.onnxruntime:onnxruntime-android` on Android, and on the iPhone, from 1.8.0, [Microsoft.ML.OnnxRuntime](https://www.nuget.org/packages/Microsoft.ML.OnnxRuntime) from NuGet (`scripts/ort-ios.sh`). (1.7.x on the iPhone: the same network in Core ML.)
- Source: [starrytong/SCNet](https://github.com/starrytong/SCNet). Licence: **MIT**. Copyright (c) 2024 starrytong. The author confirmed that the released weights are MIT too and may be passed on in other formats, with attribution: [issue 35](https://github.com/starrytong/SCNet/issues/35). Commercial use is allowed.

## HTDemucs (iPhone app up to 1.6.0, no longer used)

- Replaced in 1.7.0. Its code is MIT (Copyright (c) Meta Platforms, Inc. and affiliates), but the licence of its trained weights is not settled: the author's page for them, [adefossez/HTDemucs](https://huggingface.co/adefossez/HTDemucs), marks them MIT, while the [README](https://github.com/adefossez/demucs) of his code says it is not clear, because of the data they were trained on (checked on 29 December 2026).

## ONNX Runtime Web

- Files: `vendor/ort.wasm.min.js`, `vendor/ort-wasm-simd-threaded.mjs`, `vendor/ort-wasm-simd-threaded.wasm`.
- Package: onnxruntime-web 1.19.2.
- Licence: **MIT**. Copyright Microsoft. Commercial use is allowed.
- Loaded only when a song is separated, not during service-worker install.

## Capacitor (iPhone and Android apps)

- What: the shell of the apps and its official plugins (`@capacitor/*`), with Ionic's ion-ios-filesystem.
- Licence: **MIT**. Copyright 2020-present Ionic; Copyright (c) 2025 Ionic (ion-ios-filesystem). Commercial use is allowed.

## Drum sounds (tap to play)

- Files: `sounds/*.wav` — trimmed, faded and level-matched copies of the Sonic Pi drum samples (`drum_bass_hard`, `drum_snare_hard`, `drum_cymbal_closed`, `drum_cymbal_open`, `drum_cymbal_pedal`, `drum_tom_hi_hard`, `drum_tom_mid_hard`, `drum_tom_lo_hard`, `drum_cymbal_soft`, `drum_cymbal_hard`, `drum_splash_hard`).
- Source: [sonic-pi-net/sonic-pi](https://github.com/sonic-pi-net/sonic-pi), `etc/samples`. Originally recorded by menegass on freesound.org.
- Licence: **CC0 1.0** (public domain). Commercial use: **allowed**. The Sonic Pi samples README is kept as `sounds/SONIC-PI-SAMPLES-README.md`.
- The ride uses the soft crash recording played slower; the library has no ride cymbal.
- The ride's bell and edge (`sounds/ride-bell.wav`, `sounds/ride-edge.wav`) are made by `tools/make_ride_sounds.py` from those same CC0 recordings plus synthesized bell partials and noise; CC0 like their sources.
- The other kits (`sounds/kits/`, made by `tools/make_kits.py`):
  - `rock`: the same Sonic Pi recordings plus `drum_heavy_kick` (recorded by Zajo on freesound.org, CC0), saturated, compressed and with a room.
  - `e808`, `d909`: made from scratch in code (sine and noise synthesis); nothing recorded.
  - `lofi`: the acoustic kit above, filtered, crushed and saturated.
  - `eighties`: synthesized in code together with the acoustic kit above, with a gated reverb.
  - `jazz`: a kit played with brushes, recordings of **Swirly Drums** by Karoryfer Samples ([sfzinstruments/karoryfer.swirly-drums](https://github.com/sfzinstruments/karoryfer.swirly-drums), listed as CC0 1.0 on https://sfzinstruments.github.io/drums/), trimmed, levelled and with a little room.
  - All CC0 like their sources. Commercial use: **allowed**.

## Drum kit picture

The drum kit photos seen from above, `kit.jpg` (acoustic) and `kits/*.jpg` (one per drum kit), are AI-generated images made by the project owner in December 2026, all edited from one AI-generated photo; they carry no manufacturer logos.

## Test audio

The test songs in `test/` are synthesized by `test/synth.js` (no sampled recordings).

## Snare articulations (`sounds/snare-kit.wav`)
Center hits, rimshots and cross-sticks of the 14x8" aluminum snare from **Frankensnare** by Karoryfer Samples
(https://github.com/sfzinstruments/karoryfer.frankensnare), released free and open source and listed as
public domain / CC0-1.0. The top, bottom and overhead microphones were mixed to mono, trimmed and packed into
one file; `SNK_IDX` in `app.js` lists where each take starts.

## Demo song (`demo/demo.mp3`, `demo/drums.mp3`, `demo/demo.json`)
- Made by the project owner in **GarageBand** for Mac (December 2026): the GarageBand Drummer ("SoCal" kit) with Apple Loops for the guitars and bass, 110 bpm, E minor.
- Licence: Apple allows using GarageBand's sounds and loops royalty-free in your own compositions, also commercially, as long as the loops are not distributed on their own (https://support.apple.com/en-us/102034). No attribution is required.
- Changes made here: the drum track was added once more on top to bring the drums forward, one beat of silence at the start, a fade-out at the end.
- The hits in `demo/demo.json` were read from the drum track alone by `tools/demo/from_garageband.py`.

## Training data

- The hit model (since 1.4.0 one for the site and the apps) also learned from songs played on recorded acoustic drum kits: **Big Rusty Drums** and **Unruly Drums** by Karoryfer Samples (CC0 1.0), **SM Drums** by Scott McLean, Tod Stillwell and Suleiman Ali (public domain), and **MuldjordKit** by Lars Muldjord and the DrumGizmo team ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). From [sfzinstruments](https://sfzinstruments.github.io/drums/). None of the recordings are in the app.
- Versions 0.44.0 to 1.3.0 of the apps, not the ones after them, also learned from **StemGMD** by A. I. Mezza, R. Giampiccolo, A. Bernardini and A. Sarti, https://doi.org/10.5281/zenodo.7860223, **CC BY 4.0**: the Groove MIDI Dataset played on ten acoustic kits. No recordings from it are in the app.
- The bar patterns that find the beats and the bars (BARS in index.html) were learned from the **Groove MIDI Dataset** by Google Magenta, https://magenta.tensorflow.org/datasets/groove, **CC BY 4.0**. No performances from it are in the app.
- The hit detection was trained on the **Expanded Groove MIDI Dataset (E-GMD)** by Google Magenta, https://magenta.tensorflow.org/datasets/e-gmd, **CC BY 4.0** (credited in the app's About screen). No recordings from it are in the app.
