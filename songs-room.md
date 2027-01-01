# Accuracy on song-like material (whole app, with drum separation)

60 songs, 24.9 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current | mix-v3.json |
|---|---|---|
| overall F1 | 72% | 48% |
| any-drum onsets found / correct | 72% / 91% | 60% / 78% |
| timing error median / 90% (ms) | 4.8 / 16.9 | 4.9 / 17.2 |
| snare: quiet (ghost) / loud found | 16% / 88% | 17% / 82% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2245 | 1846 | 72% | 88% | 79% | 73% | -0.4 | nothing 335, hh closed 186, snare 78 |
| snare | 3146 | 2275 | 69% | 96% | 80% | 70% | +0.1 | nothing 812, hh closed 77, kick 71 |
| hh closed | 2678 | 3521 | 79% | 60% | 68% | 82% | +0.4 | nothing 500, kick 39, snare 20 |
| hh open | 142 | 34 | 10% | 41% | 16% | 11% | +1.9 | hh closed 67, snare 38, nothing 33 |
| tom high | 282 | 146 | 38% | 73% | 50% | 38% | +1.0 | nothing 136, tom floor 17, snare 14 |
| tom mid | 106 | 22 | 13% | 64% | 22% | 14% | +2.4 | nothing 43, tom high 28, tom floor 11 |
| tom floor | 263 | 140 | 35% | 66% | 46% | 35% | +1.5 | nothing 133, snare 20, hh closed 11 |
| ride | 1730 | 1069 | 55% | 88% | 67% | 55% | -1.7 | hh closed 580, kick 249, snare 191 |
| crash | 108 | 73 | 47% | 70% | 56% | 47% | -3.4 | kick 32, hh closed 16, nothing 16 |

## mix-v3.json

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2245 | 850 | 34% | 90% | 49% | 35% | -0.6 | nothing 695, hh closed 355, snare 331 |
| snare | 3146 | 3235 | 65% | 63% | 64% | 66% | -0.2 | nothing 883, hh closed 91, ride 62 |
| hh closed | 2678 | 2584 | 40% | 41% | 40% | 42% | +0.1 | nothing 982, snare 384, ride 167 |
| hh open | 142 | 76 | 11% | 20% | 14% | 11% | +2.9 | nothing 45, snare 44, hh closed 30 |
| tom high | 282 | 151 | 13% | 25% | 17% | 13% | +1.6 | nothing 123, snare 74, hh closed 37 |
| tom mid | 106 | 10 | 2% | 20% | 3% | 2% | +0.5 | nothing 45, snare 27, tom floor 21 |
| tom floor | 263 | 195 | 11% | 15% | 13% | 12% | +2.0 | nothing 119, snare 72, hh closed 24 |
| ride | 1730 | 959 | 29% | 52% | 37% | 30% | -0.8 | nothing 474, snare 403, hh closed 290 |
| crash | 108 | 74 | 35% | 51% | 42% | 36% | -4.1 | kick 23, snare 22, nothing 21 |


Commit: b050f0e
