# SCNet, drums only (the apps)

[SCNet](https://github.com/starrytong/SCNet) (MIT, see LICENSE; the author confirmed the weights are MIT as well, issue 35), the MUSDB18-HQ checkpoint, only the drums output, without its STFT, 240 frames.

- `scnet-drums-f16.bin` (20 MB), the iPhone app and, from 1.20.0, the site (`scnet-worker.js`): the weights in 16 bits, as `native/ios/StikkoNet` reads them (the network in C, on Accelerate). Made by `tools/sep/scnet_pack.py`, checked by `.github/workflows/scnet-swift.yml`. Against torch: 65 dB (the 8-bit file: 29 dB).
- `scnet-drums-q8.onnx` (17 MB), the Android app: the weights of the LSTM and matrix layers in 8 bits. Made by `tools/sep/scnet_onnx.py`, used by `native/android/ScnetCore.java` (on ONNX Runtime) and by `lab/scnet-speed.html`. Checked by `scnet-java.yml`.
- `scnet.mlpackage` (22 MB), not in the apps any more: the same network in Core ML, which the iPhone app used in 1.7.x. It took 3.4 s for a 5 s piece on an iPhone 16e. Made by `tools/sep/scnet_coreml.py`.

Only this file goes to the site's users. The hits on its drum track are found with `models/htd/hits.json`. On 540 test songs, with the hit model of 1.4.1, the hits are as good as with HTDemucs, which the iPhone app used until 1.6.0: F1 77.7 and 77.8 (the site's Open-Unmix: 73.7).
