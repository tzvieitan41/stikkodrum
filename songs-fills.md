# Accuracy on song-like material (whole app, with drum separation)

60 songs, 25.4 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current |
|---|---|
| overall F1 | 83% |
| any-drum onsets found / correct | 75% / 95% |
| timing error median / 90% (ms) | 4.4 / 14.1 |
| snare: quiet (ghost) / loud found | 20% / 90% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2068 | 1794 | 83% | 96% | 89% | 84% | -0.6 | nothing 230, ride 43, snare 41 |
| snare | 3544 | 2642 | 72% | 97% | 83% | 73% | -0.2 | nothing 848, kick 62, hh closed 39 |
| hh closed | 2262 | 2219 | 82% | 83% | 83% | 83% | -0.1 | nothing 344, snare 31, kick 29 |
| hh open | 104 | 27 | 16% | 63% | 26% | 16% | -2.6 | hh closed 35, nothing 34, snare 21 |
| tom high | 321 | 215 | 50% | 74% | 60% | 50% | +0.9 | nothing 100, tom floor 26, kick 16 |
| tom mid | 90 | 38 | 24% | 58% | 34% | 24% | +0.7 | tom high 25, tom floor 23, nothing 17 |
| tom floor | 347 | 243 | 49% | 70% | 57% | 49% | +1.5 | nothing 106, snare 33, kick 25 |
| ride | 1895 | 1783 | 85% | 90% | 87% | 87% | -1.9 | nothing 180, kick 54, snare 42 |
| crash | 115 | 62 | 43% | 79% | 55% | 45% | +0.6 | kick 47, ride 33, snare 20 |


Commit: 692a051
