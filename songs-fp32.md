# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.8 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current |
|---|---|
| overall F1 | 85% |
| any-drum onsets found / correct | 81% / 96% |
| timing error median / 90% (ms) | 4.3 / 17.2 |
| snare: quiet (ghost) / loud found | 30% / 95% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2399 | 2110 | 84% | 96% | 90% | 86% | -0.3 | nothing 216, ride 80, hh closed 62 |
| snare | 2965 | 2388 | 79% | 98% | 87% | 79% | +0.8 | nothing 502, kick 62, hh closed 42 |
| hh closed | 3240 | 3519 | 91% | 84% | 87% | 93% | -0.2 | nothing 267, kick 13, snare 12 |
| hh open | 109 | 33 | 22% | 73% | 34% | 22% | +1.4 | kick 37, snare 31, hh closed 13 |
| tom high | 47 | 40 | 57% | 68% | 62% | 57% | +0.3 | nothing 9, snare 6, hh closed 3 |
| tom mid | 34 | 13 | 32% | 85% | 47% | 35% | -0.6 | nothing 9, tom floor 6, tom high 5 |
| tom floor | 71 | 40 | 44% | 78% | 56% | 44% | +0.6 | kick 14, snare 10, nothing 10 |
| ride | 2025 | 1527 | 68% | 90% | 77% | 72% | -2.4 | hh closed 282, nothing 234, kick 143 |
| crash | 82 | 50 | 39% | 64% | 48% | 39% | +0.9 | kick 42, ride 31, snare 9 |

