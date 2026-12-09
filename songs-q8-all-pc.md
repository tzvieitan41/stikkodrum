# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.8 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current |
|---|---|
| overall F1 | 72% |
| any-drum onsets found / correct | 70% / 91% |
| timing error median / 90% (ms) | 4.1 / 15.3 |
| snare: quiet (ghost) / loud found | 19% / 91% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2399 | 2097 | 82% | 94% | 87% | 85% | +1.9 | nothing 304, hh closed 59, snare 38 |
| snare | 2965 | 2389 | 73% | 90% | 81% | 75% | +1.3 | nothing 656, kick 96, hh closed 68 |
| hh closed | 3240 | 2690 | 61% | 73% | 66% | 64% | +1.3 | nothing 720, snare 340, kick 270 |
| hh open | 109 | 74 | 43% | 64% | 51% | 44% | +1.9 | kick 23, snare 16, ride 14 |
| tom high | 47 | 42 | 28% | 31% | 29% | 28% | +0.3 | nothing 27, snare 5, hh closed 2 |
| tom mid | 34 | 13 | 0% | 0% | 0% | 0% |  | nothing 16, tom floor 8, tom high 5 |
| tom floor | 71 | 49 | 32% | 47% | 38% | 32% | +0.4 | kick 17, snare 16, nothing 13 |
| ride | 2025 | 1010 | 39% | 77% | 51% | 40% | +0.5 | nothing 488, snare 348, hh closed 292 |
| crash | 82 | 83 | 46% | 46% | 46% | 54% | +1.6 | kick 30, ride 13, nothing 9 |

