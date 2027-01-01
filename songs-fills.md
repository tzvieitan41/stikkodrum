# Accuracy on song-like material (whole app, with drum separation)

60 songs, 25.4 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current | mix-v3.json |
|---|---|---|
| overall F1 | 83% | 63% |
| any-drum onsets found / correct | 75% / 95% | 73% / 78% |
| timing error median / 90% (ms) | 4.4 / 14.1 | 4.5 / 15.2 |
| snare: quiet (ghost) / loud found | 21% / 90% | 20% / 86% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2068 | 1800 | 84% | 96% | 89% | 85% | -0.5 | nothing 222, ride 49, snare 38 |
| snare | 3544 | 2644 | 73% | 97% | 83% | 73% | -0.2 | nothing 828, kick 61, hh closed 46 |
| hh closed | 2262 | 2218 | 81% | 83% | 82% | 82% | +0.0 | nothing 364, kick 29, snare 29 |
| hh open | 104 | 27 | 15% | 59% | 24% | 15% | -2.6 | hh closed 37, nothing 34, snare 20 |
| tom high | 321 | 221 | 55% | 81% | 66% | 56% | +0.9 | nothing 96, tom floor 21, kick 19 |
| tom mid | 90 | 33 | 30% | 82% | 44% | 30% | +0.8 | tom high 23, tom floor 23, nothing 15 |
| tom floor | 347 | 241 | 50% | 72% | 59% | 50% | +1.5 | nothing 106, snare 32, kick 28 |
| ride | 1895 | 1778 | 85% | 90% | 88% | 87% | -1.8 | nothing 187, kick 54, hh closed 38 |
| crash | 115 | 60 | 39% | 75% | 51% | 42% | +0.7 | kick 50, ride 31, snare 20 |

## mix-v3.json

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2068 | 1765 | 78% | 91% | 84% | 79% | -0.7 | nothing 249, hh closed 127, snare 63 |
| snare | 3544 | 3009 | 69% | 81% | 75% | 70% | -0.3 | nothing 782, hh closed 203, kick 73 |
| hh closed | 2262 | 3814 | 69% | 41% | 52% | 72% | -0.2 | nothing 444, kick 134, snare 111 |
| hh open | 104 | 62 | 21% | 35% | 27% | 21% | +1.8 | hh closed 33, snare 28, nothing 21 |
| tom high | 321 | 164 | 20% | 39% | 26% | 20% | +0.5 | nothing 137, snare 45, hh closed 35 |
| tom mid | 90 | 17 | 3% | 18% | 6% | 3% | +3.9 | nothing 40, tom high 17, tom floor 17 |
| tom floor | 347 | 249 | 28% | 39% | 32% | 28% | +1.8 | nothing 119, snare 59, kick 46 |
| ride | 1895 | 942 | 38% | 76% | 50% | 38% | -1.9 | hh closed 554, snare 341, kick 278 |
| crash | 115 | 72 | 40% | 64% | 49% | 41% | -0.6 | kick 44, snare 25, nothing 16 |


Commit: b050f0e
