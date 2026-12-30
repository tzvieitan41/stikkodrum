# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.8 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current |
|---|---|
| overall F1 | 85% |
| any-drum onsets found / correct | 83% / 96% |
| timing error median / 90% (ms) | 4.3 / 17.1 |
| snare: quiet (ghost) / loud found | 34% / 94% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2399 | 2124 | 86% | 97% | 91% | 87% | -0.5 | nothing 164, hh closed 86, ride 84 |
| snare | 2965 | 2386 | 79% | 98% | 88% | 79% | +0.9 | nothing 433, hh closed 103, kick 92 |
| hh closed | 3240 | 3775 | 92% | 79% | 85% | 94% | -0.2 | nothing 247, snare 6, hh open 5 |
| hh open | 109 | 86 | 35% | 44% | 39% | 35% | +0.0 | hh closed 55, kick 32, snare 18 |
| tom high | 47 | 36 | 62% | 81% | 70% | 62% | +0.6 | nothing 9, tom mid 5, snare 4 |
| tom mid | 34 | 17 | 29% | 59% | 39% | 32% | -0.6 | tom floor 13, tom high 5, nothing 4 |
| tom floor | 71 | 91 | 87% | 68% | 77% | 87% | +0.8 | nothing 4, kick 3, hh closed 2 |
| ride | 2025 | 1581 | 71% | 91% | 80% | 75% | -2.3 | hh closed 339, nothing 182, kick 138 |
| crash | 82 | 62 | 59% | 77% | 67% | 61% | +0.8 | kick 25, ride 19, snare 6 |


Commit: 692a051
