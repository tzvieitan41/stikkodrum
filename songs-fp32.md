# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.8 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current |
|---|---|
| overall F1 | 72% |
| any-drum onsets found / correct | 70% / 91% |
| timing error median / 90% (ms) | 4.1 / 15.2 |
| snare: quiet (ghost) / loud found | 20% / 91% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2399 | 2089 | 82% | 94% | 88% | 85% | +1.8 | nothing 298, hh closed 67, ride 42 |
| snare | 2965 | 2389 | 73% | 91% | 81% | 76% | +1.2 | nothing 643, kick 96, hh closed 69 |
| hh closed | 3240 | 2696 | 61% | 74% | 67% | 64% | +1.2 | nothing 716, snare 349, kick 258 |
| hh open | 109 | 68 | 41% | 66% | 51% | 42% | +1.0 | kick 24, snare 16, ride 15 |
| tom high | 47 | 39 | 30% | 36% | 33% | 30% | +1.1 | nothing 24, snare 6, hh closed 2 |
| tom mid | 34 | 5 | 0% | 0% | 0% | 0% |  | nothing 17, tom floor 7, tom high 6 |
| tom floor | 71 | 44 | 31% | 50% | 38% | 31% | +0.5 | kick 17, nothing 17, snare 16 |
| ride | 2025 | 1030 | 39% | 77% | 52% | 41% | +0.4 | nothing 488, snare 339, hh closed 297 |
| crash | 82 | 83 | 46% | 46% | 46% | 54% | +1.2 | kick 28, ride 15, nothing 10 |

