# Android speed test of the stronger drum separation
A small app of its own (com.stikkodrum.bench), not part of StikkoDrum. It runs SCNet and HTDemucs with ONNX Runtime on the phone,
measures the time of one piece of sound, checks the numbers against a server's, and shows how long a 4-minute song would take.
Made for Firebase Test Lab (real phones): a Game Loop test with the app file alone, or an Instrumentation test with two files, app and test. Built by
.github/workflows/android-bench.yml, which also runs it on an emulator and puts the files in the release "android-bench".
The models are copied from lab/models at build time.
