# Accuracy on song-like material (whole app, with drum separation)

60 songs, 24.9 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current | mix-v3.json |
|---|---|---|
| overall F1 | 51% | 46% |
| any-drum onsets found / correct | 53% / 84% | 57% / 77% |
| timing error median / 90% (ms) | 4.7 / 17.7 | 4.9 / 18.8 |
| snare: quiet (ghost) / loud found | 10% / 79% | 14% / 80% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2245 | 1338 | 48% | 81% | 60% | 51% | +2.3 | nothing 778, snare 179, hh closed 140 |
| snare | 3146 | 2439 | 61% | 79% | 69% | 63% | +0.5 | nothing 1064, kick 55, hh closed 37 |
| hh closed | 2678 | 1420 | 29% | 55% | 38% | 31% | +1.0 | nothing 1219, snare 439, kick 190 |
| hh open | 142 | 56 | 8% | 20% | 11% | 8% | +3.5 | nothing 66, snare 38, kick 16 |
| tom high | 282 | 148 | 17% | 32% | 22% | 19% | +1.0 | nothing 164, snare 37, tom floor 14 |
| tom mid | 106 | 36 | 9% | 28% | 14% | 10% | +0.6 | nothing 55, tom high 16, snare 14 |
| tom floor | 263 | 141 | 6% | 12% | 8% | 8% | +0.9 | nothing 159, snare 47, kick 15 |
| ride | 1730 | 991 | 32% | 56% | 41% | 33% | -0.9 | nothing 556, kick 278, snare 259 |
| crash | 108 | 107 | 19% | 20% | 20% | 25% | -0.0 | kick 41, nothing 31, snare 21 |

## mix-v3.json

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2245 | 849 | 32% | 86% | 47% | 34% | +1.5 | nothing 768, snare 330, hh closed 310 |
| snare | 3146 | 3165 | 63% | 62% | 62% | 66% | +0.5 | nothing 975, hh closed 77, ride 60 |
| hh closed | 2678 | 2302 | 36% | 42% | 39% | 39% | +0.4 | nothing 1048, snare 414, ride 158 |
| hh open | 142 | 78 | 10% | 18% | 13% | 10% | +3.2 | nothing 49, snare 43, hh closed 23 |
| tom high | 282 | 154 | 12% | 22% | 16% | 13% | +1.1 | nothing 136, snare 67, hh closed 30 |
| tom mid | 106 | 10 | 2% | 20% | 3% | 2% | +2.4 | nothing 42, snare 29, tom floor 21 |
| tom floor | 263 | 198 | 11% | 15% | 13% | 12% | +1.8 | nothing 123, snare 68, hh closed 23 |
| ride | 1730 | 891 | 26% | 50% | 34% | 27% | +0.1 | nothing 537, snare 422, hh closed 241 |
| crash | 108 | 114 | 31% | 29% | 30% | 38% | -1.9 | nothing 30, snare 22, kick 21 |


Commit: cdb7bbc
