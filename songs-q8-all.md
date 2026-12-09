# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.8 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current |
|---|---|
| overall F1 | 72% |
| any-drum onsets found / correct | 70% / 91% |
| timing error median / 90% (ms) | 4.0 / 15.3 |
| snare: quiet (ghost) / loud found | 19% / 91% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2399 | 2103 | 82% | 93% | 87% | 85% | +1.9 | nothing 304, hh closed 60, snare 38 |
| snare | 2965 | 2391 | 73% | 90% | 81% | 76% | +1.3 | nothing 652, kick 98, hh closed 66 |
| hh closed | 3240 | 2701 | 61% | 73% | 66% | 64% | +1.2 | nothing 725, snare 338, kick 268 |
| hh open | 109 | 71 | 43% | 66% | 52% | 44% | +2.2 | kick 23, nothing 16, snare 15 |
| tom high | 47 | 43 | 30% | 33% | 31% | 30% | +0.9 | nothing 27, snare 4, hh closed 2 |
| tom mid | 34 | 10 | 3% | 10% | 5% | 3% | +1.8 | nothing 14, tom floor 8, tom high 6 |
| tom floor | 71 | 50 | 32% | 46% | 38% | 32% | +0.5 | nothing 17, snare 16, kick 15 |
| ride | 2025 | 992 | 38% | 77% | 51% | 39% | +0.6 | nothing 474, snare 364, hh closed 307 |
| crash | 82 | 82 | 48% | 48% | 48% | 55% | +1.6 | kick 29, ride 13, nothing 9 |

