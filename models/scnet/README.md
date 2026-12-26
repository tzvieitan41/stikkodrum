# SCNet, drums only (Android app)

`scnet-drums-q8.onnx` (17 MB): [SCNet](https://github.com/starrytong/SCNet) (MIT, see LICENSE), the MUSDB18-HQ checkpoint, only the drums output, without its STFT, 240 frames, the weights of the LSTM and matrix layers in 8 bits. Made by `tools/sep/scnet_onnx.py`.

Used by `native/android/ScnetCore.java` (ONNX Runtime, in the Android app only) and by `lab/scnet-speed.html`. Not in the site's or the iPhone app's files. The hits on its drum track are found with `models/htd/hits.json`.
