# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.8 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current |
|---|---|
| overall F1 | 73% |
| any-drum onsets found / correct | 70% / 91% |
| timing error median / 90% (ms) | 4.1 / 15.3 |
| snare: quiet (ghost) / loud found | 20% / 91% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2399 | 2096 | 82% | 94% | 87% | 85% | +1.8 | nothing 297, hh closed 66, ride 45 |
| snare | 2965 | 2389 | 73% | 91% | 81% | 76% | +1.3 | nothing 644, kick 97, hh closed 68 |
| hh closed | 3240 | 2714 | 62% | 74% | 67% | 65% | +1.1 | nothing 706, snare 340, kick 261 |
| hh open | 109 | 70 | 43% | 67% | 53% | 44% | +1.9 | kick 22, snare 15, nothing 15 |
| tom high | 47 | 39 | 28% | 33% | 30% | 28% | +0.6 | nothing 26, snare 5, hh closed 2 |
| tom mid | 34 | 8 | 0% | 0% | 0% | 0% |  | nothing 16, tom floor 8, tom high 6 |
| tom floor | 71 | 46 | 30% | 46% | 36% | 30% | -0.1 | nothing 17, kick 16, snare 16 |
| ride | 2025 | 1039 | 40% | 78% | 53% | 41% | +0.4 | nothing 473, snare 342, hh closed 297 |
| crash | 82 | 81 | 48% | 48% | 48% | 55% | +1.4 | kick 29, ride 15, nothing 9 |

