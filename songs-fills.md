# Accuracy on song-like material (whole app, with drum separation)

60 songs, 25.4 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current | mix-v3.json |
|---|---|---|
| overall F1 | 66% | 61% |
| any-drum onsets found / correct | 66% / 85% | 69% / 77% |
| timing error median / 90% (ms) | 4.4 / 14.7 | 4.6 / 15.9 |
| snare: quiet (ghost) / loud found | 13% / 83% | 16% / 83% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2068 | 1891 | 81% | 89% | 85% | 84% | +1.8 | nothing 273, hh closed 45, snare 38 |
| snare | 3544 | 2559 | 65% | 90% | 76% | 67% | +0.0 | nothing 1041, kick 90, hh closed 66 |
| hh closed | 2262 | 2260 | 55% | 55% | 55% | 58% | +0.6 | nothing 630, snare 210, kick 180 |
| hh open | 104 | 63 | 23% | 38% | 29% | 24% | +1.1 | nothing 29, hh closed 22, snare 17 |
| tom high | 321 | 182 | 28% | 49% | 35% | 30% | +0.5 | nothing 146, tom floor 21, tom mid 20 |
| tom mid | 90 | 100 | 21% | 19% | 20% | 23% | +1.7 | nothing 25, tom high 20, snare 12 |
| tom floor | 347 | 193 | 26% | 47% | 34% | 29% | +1.3 | nothing 130, snare 51, kick 43 |
| ride | 1895 | 1109 | 45% | 76% | 56% | 45% | -0.8 | nothing 373, kick 308, hh closed 272 |
| crash | 115 | 138 | 53% | 44% | 48% | 57% | -0.2 | kick 34, nothing 17, snare 14 |

## mix-v3.json

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2068 | 1757 | 77% | 90% | 83% | 79% | +1.4 | nothing 278, hh closed 120, snare 67 |
| snare | 3544 | 3004 | 66% | 78% | 72% | 69% | +0.0 | nothing 907, hh closed 188, kick 72 |
| hh closed | 2262 | 3372 | 61% | 41% | 49% | 64% | +0.7 | nothing 534, kick 180, snare 174 |
| hh open | 104 | 65 | 19% | 31% | 24% | 21% | +2.4 | snare 27, hh closed 26, nothing 25 |
| tom high | 321 | 169 | 20% | 37% | 26% | 21% | +0.4 | nothing 150, hh closed 33, tom floor 33 |
| tom mid | 90 | 16 | 3% | 19% | 6% | 3% | +4.4 | nothing 42, tom high 17, tom floor 15 |
| tom floor | 347 | 249 | 27% | 37% | 31% | 29% | +1.8 | nothing 132, snare 53, kick 44 |
| ride | 1895 | 845 | 34% | 75% | 46% | 34% | -0.7 | hh closed 499, snare 396, kick 305 |
| crash | 115 | 126 | 38% | 35% | 37% | 43% | -0.1 | kick 44, snare 26, nothing 19 |


Commit: cdb7bbc
