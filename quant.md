# Drum separation model in 8 bits

6 pieces of song-like material (6.5 s each). Closeness = drum estimate vs the original model, dB (higher = closer; 30+ is inaudible in practice).

| model | size MB | closeness dB | ms per piece (1 thread) |
|---|---|---|---|
| fp32 | 35.6 | inf | 38 |
| q8-mm | 23.2 | 23.9 | 30 |
| q8-lstm | 21.5 | 38.9 | 21 |
| q8-all | 9.0 | 23.9 | 14 |
| q8-all-pc | 9.1 | 26.2 | 15 |

Commit: fb1a9f7
