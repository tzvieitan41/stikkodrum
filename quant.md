# Drum separation model in 8 bits

6 pieces of song-like material (6.5 s each). Closeness = drum estimate vs the original model, dB (higher = closer; 30+ is inaudible in practice).

| model | size MB | closeness dB | ms per piece (1 thread) |
|---|---|---|---|
| fp32 | 35.6 | inf | 82 |
| q8-mm | 23.2 | 23.9 | 70 |
| q8-lstm | 21.5 | 39.1 | 47 |
| q8-all | 9.0 | 23.9 | 35 |
| q8-all-pc | 9.1 | 24.2 | 36 |

Commit: cfa1997
