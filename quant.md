# Drum separation model in 8 bits

6 pieces of song-like material (6.5 s each). Closeness = drum estimate vs the original model, dB (higher = closer; 30+ is inaudible in practice).

| model | size MB | closeness dB | ms per piece (1 thread) |
|---|---|---|---|
| fp32 | 35.6 | inf | 62 |
| q8-mm | 23.2 | 23.9 | 47 |
| q8-lstm | 21.5 | 38.9 | 37 |
| q8-all | 9.0 | 23.9 | 21 |
| q8-all-pc | 9.1 | 26.2 | 22 |

Commit: be39833
