# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.8 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current |
|---|---|
| overall F1 | 72% |
| any-drum onsets found / correct | 70% / 91% |
| timing error median / 90% (ms) | 4.1 / 15.3 |
| snare: quiet (ghost) / loud found | 19% / 91% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2399 | 2095 | 82% | 94% | 87% | 85% | +1.9 | nothing 307, hh closed 59, ride 42 |
| snare | 2965 | 2389 | 73% | 91% | 81% | 76% | +1.3 | nothing 647, kick 95, hh closed 67 |
| hh closed | 3240 | 2686 | 60% | 73% | 66% | 64% | +1.2 | nothing 734, snare 339, kick 272 |
| hh open | 109 | 71 | 42% | 65% | 51% | 43% | +2.2 | kick 24, snare 15, nothing 15 |
| tom high | 47 | 42 | 28% | 31% | 29% | 28% | +0.3 | nothing 28, snare 4, hh closed 2 |
| tom mid | 34 | 10 | 0% | 0% | 0% | 0% |  | nothing 16, tom floor 8, tom high 5 |
| tom floor | 71 | 48 | 31% | 46% | 37% | 31% | +1.4 | kick 17, snare 16, nothing 16 |
| ride | 2025 | 1002 | 38% | 77% | 51% | 40% | +0.6 | nothing 479, snare 355, hh closed 305 |
| crash | 82 | 84 | 46% | 45% | 46% | 54% | +1.9 | kick 30, ride 15, nothing 9 |

