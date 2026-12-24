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

## ONNX Runtime Web

- Files: `vendor/ort.wasm.min.js`, `vendor/ort-wasm-simd-threaded.mjs`, `vendor/ort-wasm-simd-threaded.wasm`.
- Package: onnxruntime-web 1.19.2.
- Licence: **MIT**. Copyright Microsoft. Commercial use is allowed.
- Loaded only when a song is separated, not during service-worker install.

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
  - All CC0 like their sources. Commercial use: **allowed**.

## Drum kit picture

`kit.jpg` is an AI-generated image supplied by the project owner (replaced in December 2026 by a sharper one, with a larger snare; it carries no manufacturer logos). A fully original rendering is planned before a commercial release.

`kits/rock.jpg` (the heavy rock kit seen from above) is an AI-generated image made by the project owner by editing `kit.jpg`; it carries no manufacturer logos.

## Test audio

The test songs in `test/` are synthesized by `test/synth.js` (no sampled recordings).

## Snare articulations (`sounds/snare-kit.wav`)
Center hits, rimshots and cross-sticks of the 14x8" aluminum snare from **Frankensnare** by Karoryfer Samples
(https://github.com/sfzinstruments/karoryfer.frankensnare), released free and open source and listed as
public domain / CC0-1.0. The top, bottom and overhead microphones were mixed to mono, trimmed and packed into
one file; `SNK_IDX` in `app.js` lists where each take starts.

## Demo song (`demo/demo.mp3`, `demo/demo.json`)
- Drums: one performance from the **Expanded Groove MIDI Dataset (E-GMD)** by Google Magenta (drummer9, session 1, rock, 100 bpm, kit "Acoustic Kit"), https://magenta.tensorflow.org/datasets/e-gmd
- Licence: **CC BY 4.0**. Commercial use: **allowed** with attribution (shown in the app's About screen). Changes: cut to 50 s, faded out, mixed with a band part.
- The hits in `demo/demo.json` are the drummer's own recorded MIDI notes, aligned to the audio.
- Band part (bass, chords, guitar, electric piano): generated from scratch by `tools/demo/make_demo.py`; no samples, no third-party recordings.

