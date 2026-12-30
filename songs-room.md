# Accuracy on song-like material (whole app, with drum separation)

60 songs, 24.9 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current |
|---|---|
| overall F1 | 71% |
| any-drum onsets found / correct | 70% / 91% |
| timing error median / 90% (ms) | 4.8 / 16.4 |
| snare: quiet (ghost) / loud found | 15% / 88% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2245 | 1801 | 71% | 88% | 78% | 72% | -0.4 | nothing 364, hh closed 189, snare 74 |
| snare | 3146 | 2275 | 69% | 95% | 80% | 69% | +0.1 | nothing 822, hh closed 88, kick 68 |
| hh closed | 2678 | 3425 | 76% | 59% | 67% | 79% | +0.4 | nothing 568, kick 43, snare 37 |
| hh open | 142 | 31 | 9% | 42% | 15% | 10% | +1.2 | hh closed 64, snare 38, nothing 37 |
| tom high | 282 | 134 | 36% | 75% | 49% | 37% | +0.9 | nothing 138, tom floor 21, snare 14 |
| tom mid | 106 | 21 | 13% | 67% | 22% | 13% | +2.3 | nothing 43, tom high 23, tom floor 14 |
| tom floor | 263 | 145 | 34% | 61% | 44% | 34% | +1.5 | nothing 131, snare 24, kick 10 |
| ride | 1730 | 1051 | 54% | 89% | 67% | 55% | -1.8 | hh closed 574, kick 252, snare 195 |
| crash | 108 | 76 | 50% | 71% | 59% | 50% | -3.7 | kick 30, nothing 16, ride 13 |


Commit: 692a051
