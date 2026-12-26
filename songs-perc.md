# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.4 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current | mix-v3.json |
|---|---|---|
| overall F1 | 65% | 59% |
| any-drum onsets found / correct | 64% / 85% | 68% / 73% |
| timing error median / 90% (ms) | 5.3 / 19.1 | 5.8 / 19.8 |
| snare: quiet (ghost) / loud found | 10% / 86% | 13% / 86% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2125 | 1939 | 84% | 92% | 88% | 88% | +1.4 | nothing 245, snare 45, hh closed 42 |
| snare | 2524 | 1938 | 67% | 87% | 75% | 70% | -0.7 | nothing 637, kick 110, hh closed 104 |
| hh closed | 4015 | 2882 | 49% | 68% | 57% | 54% | -0.4 | nothing 1281, snare 430, kick 374 |
| hh open | 77 | 96 | 26% | 21% | 23% | 27% | +1.9 | kick 21, hh closed 16, ride 13 |
| tom high | 65 | 62 | 40% | 42% | 41% | 42% | +0.9 | nothing 23, snare 9, hh closed 3 |
| tom mid | 21 | 106 | 14% | 3% | 5% | 14% | +6.3 | nothing 9, tom high 5, snare 3 |
| tom floor | 60 | 31 | 28% | 55% | 37% | 30% | +0.9 | nothing 20, kick 6, snare 6 |
| ride | 1389 | 674 | 28% | 57% | 37% | 28% | -0.1 | nothing 349, kick 323, hh closed 297 |
| crash | 91 | 129 | 38% | 27% | 32% | 44% | +0.0 | kick 40, ride 16, snare 14 |

## mix-v3.json

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2125 | 1735 | 77% | 94% | 84% | 80% | +1.5 | nothing 279, hh closed 164, snare 73 |
| snare | 2524 | 2478 | 68% | 69% | 68% | 72% | -0.7 | nothing 555, hh closed 180, kick 91 |
| hh closed | 4015 | 4339 | 56% | 52% | 54% | 61% | -0.6 | nothing 1027, snare 417, kick 298 |
| hh open | 77 | 143 | 12% | 6% | 8% | 12% | +9.6 | hh closed 28, kick 26, snare 17 |
| tom high | 65 | 82 | 17% | 13% | 15% | 17% | +1.7 | nothing 25, snare 16, hh closed 10 |
| tom mid | 21 | 12 | 0% | 0% | 0% | 0% |  | nothing 6, snare 5, tom floor 5 |
| tom floor | 60 | 116 | 32% | 16% | 22% | 33% | +1.6 | nothing 17, snare 11, hh closed 10 |
| ride | 1389 | 390 | 13% | 45% | 20% | 13% | +0.1 | hh closed 585, kick 356, snare 348 |
| crash | 91 | 116 | 27% | 22% | 24% | 34% | -5.6 | kick 46, snare 17, nothing 16 |


Commit: cdb7bbc
