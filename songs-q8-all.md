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
| kick | 2399 | 2153 | 84% | 93% | 88% | 87% | +1.6 | nothing 267, hh closed 51, snare 49 |
| snare | 2965 | 2429 | 75% | 91% | 82% | 78% | +1.4 | nothing 598, kick 106, hh closed 77 |
| hh closed | 3240 | 2952 | 68% | 74% | 71% | 72% | +1.0 | nothing 675, snare 255, kick 173 |
| hh open | 109 | 106 | 55% | 57% | 56% | 57% | +2.1 | kick 17, snare 13, nothing 13 |
| tom high | 47 | 52 | 51% | 46% | 48% | 51% | -0.3 | nothing 13, snare 8, hh closed 2 |
| tom mid | 34 | 15 | 15% | 33% | 20% | 15% | +1.6 | tom high 11, tom floor 9, snare 5 |
| tom floor | 71 | 47 | 35% | 53% | 42% | 35% | +0.6 | snare 17, kick 10, nothing 9 |
| ride | 2025 | 915 | 41% | 92% | 57% | 43% | +0.1 | nothing 486, snare 303, hh closed 285 |
| crash | 82 | 76 | 56% | 61% | 58% | 62% | +2.3 | kick 22, nothing 9, ride 8 |

