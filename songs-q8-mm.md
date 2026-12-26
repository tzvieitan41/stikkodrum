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
| kick | 2399 | 2155 | 84% | 93% | 88% | 87% | +1.6 | nothing 267, hh closed 51, snare 44 |
| snare | 2965 | 2432 | 75% | 91% | 82% | 78% | +1.4 | nothing 597, kick 104, hh closed 78 |
| hh closed | 3240 | 2954 | 68% | 75% | 71% | 72% | +1.0 | nothing 677, snare 253, kick 170 |
| hh open | 109 | 106 | 55% | 57% | 56% | 57% | +2.2 | kick 17, snare 13, nothing 13 |
| tom high | 47 | 46 | 51% | 52% | 52% | 51% | -0.3 | nothing 13, snare 8, hh closed 2 |
| tom mid | 34 | 17 | 21% | 41% | 27% | 21% | +0.5 | tom high 9, tom floor 9, snare 5 |
| tom floor | 71 | 47 | 35% | 53% | 42% | 35% | +0.6 | snare 17, kick 10, nothing 10 |
| ride | 2025 | 920 | 42% | 92% | 57% | 43% | +0.2 | nothing 485, snare 303, hh closed 282 |
| crash | 82 | 77 | 56% | 60% | 58% | 62% | +2.3 | kick 22, nothing 9, ride 8 |

