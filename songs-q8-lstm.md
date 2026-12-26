# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.8 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current |
|---|---|
| overall F1 | 75% |
| any-drum onsets found / correct | 72% / 91% |
| timing error median / 90% (ms) | 4.0 / 15.4 |
| snare: quiet (ghost) / loud found | 24% / 92% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2399 | 2151 | 84% | 93% | 88% | 87% | +1.6 | nothing 262, hh closed 53, snare 48 |
| snare | 2965 | 2430 | 75% | 91% | 82% | 78% | +1.4 | nothing 600, kick 104, hh closed 76 |
| hh closed | 3240 | 2954 | 68% | 75% | 71% | 72% | +1.0 | nothing 674, snare 253, kick 173 |
| hh open | 109 | 105 | 57% | 59% | 58% | 59% | +2.0 | kick 15, snare 13, nothing 13 |
| tom high | 47 | 48 | 51% | 50% | 51% | 51% | -0.3 | nothing 13, snare 8, hh closed 2 |
| tom mid | 34 | 17 | 21% | 41% | 27% | 21% | +0.5 | tom high 10, tom floor 8, snare 5 |
| tom floor | 71 | 46 | 35% | 54% | 43% | 35% | +0.6 | snare 17, kick 10, nothing 9 |
| ride | 2025 | 920 | 42% | 92% | 57% | 43% | +0.2 | nothing 484, snare 303, hh closed 281 |
| crash | 82 | 78 | 57% | 60% | 59% | 63% | +2.3 | kick 21, nothing 9, ride 8 |

