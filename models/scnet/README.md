# SCNet, drums only (the apps)

[SCNet](https://github.com/starrytong/SCNet) (MIT, see LICENSE; the author confirmed the weights are MIT as well, issue 35), the MUSDB18-HQ checkpoint, only the drums output, without its STFT, 240 frames.

- `scnet.mlpackage` (38 MB), the iPhone app: Core ML, the convolutions in 16 bits, the norms and the LSTMs in 32. Made by `tools/sep/scnet_coreml.py`, used by `native/ios/ScnetCore.swift`, checked by `.github/workflows/scnet-swift.yml`. `scripts/build-ios.sh` compiles it into the app.
- `scnet-drums-q8.onnx` (17 MB), the Android app: the weights of the LSTM and matrix layers in 8 bits. Made by `tools/sep/scnet_onnx.py`, used by `native/android/ScnetCore.java` (ONNX Runtime) and by `lab/scnet-speed.html`.

Not in the site's files. The hits on its drum track are found with `models/htd/hits.json`. On 540 test songs, with the hit model of 1.4.1, the hits are as good as with HTDemucs, which the iPhone app used until 1.6.0: F1 77.7 and 77.8 (the site's Open-Unmix: 73.7).
