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
| kick | 2399 | 2155 | 84% | 93% | 88% | 87% | +1.6 | nothing 267, hh closed 51, snare 46 |
| snare | 2965 | 2431 | 75% | 91% | 82% | 78% | +1.4 | nothing 598, kick 105, hh closed 77 |
| hh closed | 3240 | 2956 | 68% | 74% | 71% | 72% | +1.0 | nothing 679, snare 253, kick 171 |
| hh open | 109 | 106 | 56% | 58% | 57% | 58% | +2.2 | kick 16, snare 13, nothing 13 |
| tom high | 47 | 49 | 51% | 49% | 50% | 51% | -0.3 | nothing 13, snare 8, hh closed 2 |
| tom mid | 34 | 16 | 18% | 38% | 24% | 18% | +1.6 | tom high 10, tom floor 9, snare 5 |
| tom floor | 71 | 48 | 37% | 54% | 44% | 37% | +1.6 | snare 16, kick 9, nothing 9 |
| ride | 2025 | 915 | 41% | 92% | 57% | 43% | +0.2 | nothing 486, snare 305, hh closed 283 |
| crash | 82 | 76 | 56% | 61% | 58% | 62% | +2.3 | kick 22, nothing 9, ride 8 |

