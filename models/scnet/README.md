# SCNet, drums only (the apps)

[SCNet](https://github.com/starrytong/SCNet) (MIT, see LICENSE; the author confirmed the weights are MIT as well, issue 35), the MUSDB18-HQ checkpoint, only the drums output, without its STFT, 240 frames.

- `scnet-drums-q8.onnx` (17 MB), the iPhone and Android apps: the weights of the LSTM and matrix layers in 8 bits. Made by `tools/sep/scnet_onnx.py`, used by `native/ios/ScnetCore.swift` and `native/android/ScnetCore.java` (both on ONNX Runtime) and by `lab/scnet-speed.html`. Checked by `.github/workflows/scnet-swift.yml` and `scnet-java.yml`.
- `scnet.mlpackage` (22 MB), not in the apps any more: the same network in Core ML, which the iPhone app used in 1.7.x. It took 3.4 s for a 5 s piece on an iPhone 16e. Made by `tools/sep/scnet_coreml.py`.

Not in the site's files. The hits on its drum track are found with `models/htd/hits.json`. On 540 test songs, with the hit model of 1.4.1, the hits are as good as with HTDemucs, which the iPhone app used until 1.6.0: F1 77.7 and 77.8 (the site's Open-Unmix: 73.7).
