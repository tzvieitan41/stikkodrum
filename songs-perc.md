# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.4 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current | mix-v3.json |
|---|---|---|
| overall F1 | 65% | 59% |
| any-drum onsets found / correct | 63% / 86% | 68% / 73% |
| timing error median / 90% (ms) | 5.3 / 19.2 | 5.7 / 19.6 |
| snare: quiet (ghost) / loud found | 10% / 85% | 14% / 86% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2125 | 1900 | 83% | 93% | 88% | 87% | +1.4 | nothing 277, hh closed 42, snare 29 |
| snare | 2524 | 1885 | 66% | 88% | 76% | 69% | -0.7 | nothing 656, hh closed 112, kick 108 |
| hh closed | 4015 | 2878 | 48% | 68% | 56% | 54% | -0.4 | nothing 1295, snare 435, kick 378 |
| hh open | 77 | 97 | 26% | 21% | 23% | 27% | +2.2 | kick 20, hh closed 16, ride 13 |
| tom high | 65 | 59 | 25% | 27% | 26% | 28% | +0.4 | nothing 27, snare 13, tom floor 5 |
| tom mid | 21 | 26 | 0% | 0% | 0% | 0% |  | nothing 11, tom high 5, tom floor 4 |
| tom floor | 60 | 58 | 38% | 40% | 39% | 40% | +1.3 | nothing 21, snare 8, kick 5 |
| ride | 1389 | 674 | 28% | 58% | 38% | 28% | -0.2 | nothing 380, kick 311, hh closed 299 |
| crash | 91 | 106 | 27% | 24% | 25% | 35% | -7.1 | kick 50, ride 18, snare 15 |

## mix-v3.json

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2125 | 1734 | 76% | 94% | 84% | 80% | +1.6 | nothing 282, hh closed 165, snare 74 |
| snare | 2524 | 2479 | 68% | 69% | 68% | 71% | -0.7 | nothing 558, hh closed 180, kick 91 |
| hh closed | 4015 | 4334 | 56% | 52% | 54% | 61% | -0.6 | nothing 1030, snare 421, kick 295 |
| hh open | 77 | 144 | 12% | 6% | 8% | 12% | +9.6 | hh closed 28, kick 25, snare 17 |
| tom high | 65 | 82 | 17% | 13% | 15% | 17% | +1.7 | nothing 25, snare 16, hh closed 10 |
| tom mid | 21 | 13 | 0% | 0% | 0% | 0% |  | nothing 7, snare 5, tom floor 4 |
| tom floor | 60 | 115 | 32% | 17% | 22% | 33% | +1.6 | nothing 18, snare 10, hh closed 10 |
| ride | 1389 | 392 | 13% | 45% | 20% | 13% | +0.1 | hh closed 584, kick 355, snare 348 |
| crash | 91 | 115 | 27% | 22% | 24% | 34% | -5.7 | kick 46, snare 17, nothing 16 |


Commit: b5e3567
