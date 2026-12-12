# Accuracy on song-like material (whole app, with drum separation)

60 songs, 25.4 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current | mix-v3.json |
|---|---|---|
| overall F1 | 66% | 61% |
| any-drum onsets found / correct | 65% / 85% | 69% / 77% |
| timing error median / 90% (ms) | 4.4 / 14.7 | 4.6 / 15.9 |
| snare: quiet (ghost) / loud found | 13% / 82% | 16% / 83% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2068 | 1906 | 82% | 89% | 86% | 85% | +1.6 | nothing 288, hh closed 31, snare 28 |
| snare | 3544 | 2545 | 64% | 90% | 75% | 67% | +0.1 | nothing 1071, kick 83, hh closed 70 |
| hh closed | 2262 | 2268 | 55% | 55% | 55% | 58% | +0.7 | nothing 620, snare 222, kick 188 |
| hh open | 104 | 63 | 23% | 38% | 29% | 24% | +1.6 | nothing 29, hh closed 22, snare 17 |
| tom high | 321 | 169 | 25% | 47% | 33% | 26% | +0.4 | nothing 168, tom floor 27, kick 20 |
| tom mid | 90 | 19 | 3% | 16% | 6% | 3% | +1.9 | nothing 39, tom floor 24, tom high 15 |
| tom floor | 347 | 184 | 27% | 51% | 35% | 30% | +1.9 | nothing 145, kick 48, snare 41 |
| ride | 1895 | 1106 | 44% | 76% | 56% | 45% | -0.8 | nothing 381, kick 314, hh closed 271 |
| crash | 115 | 113 | 39% | 40% | 39% | 44% | -1.1 | kick 44, snare 21, nothing 21 |

## mix-v3.json

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2068 | 1757 | 77% | 91% | 83% | 79% | +1.4 | nothing 275, hh closed 120, snare 67 |
| snare | 3544 | 3004 | 66% | 78% | 72% | 69% | +0.0 | nothing 907, hh closed 187, kick 71 |
| hh closed | 2262 | 3369 | 61% | 41% | 49% | 64% | +0.7 | nothing 535, kick 182, snare 174 |
| hh open | 104 | 64 | 19% | 31% | 24% | 21% | +2.4 | snare 27, hh closed 25, nothing 25 |
| tom high | 321 | 168 | 20% | 38% | 26% | 21% | +0.4 | nothing 150, tom floor 33, snare 32 |
| tom mid | 90 | 16 | 3% | 19% | 6% | 3% | +4.4 | nothing 43, tom high 17, tom floor 15 |
| tom floor | 347 | 249 | 27% | 37% | 31% | 28% | +1.8 | nothing 133, snare 54, kick 44 |
| ride | 1895 | 848 | 34% | 75% | 46% | 34% | -0.7 | hh closed 504, snare 393, kick 307 |
| crash | 115 | 126 | 38% | 35% | 37% | 43% | -0.1 | kick 44, snare 26, nothing 19 |


Commit: b5e3567
