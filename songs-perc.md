# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.4 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current | mix-v3.json |
|---|---|---|
| overall F1 | 82% | 63% |
| any-drum onsets found / correct | 76% / 95% | 75% / 75% |
| timing error median / 90% (ms) | 5.2 / 17.7 | 5.5 / 18.7 |
| snare: quiet (ghost) / loud found | 16% / 91% | 20% / 89% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2125 | 1886 | 86% | 97% | 91% | 87% | -1.6 | nothing 153, hh closed 110, snare 37 |
| snare | 2524 | 1854 | 72% | 98% | 83% | 72% | -1.3 | nothing 520, hh closed 130, kick 92 |
| hh closed | 4015 | 3940 | 80% | 82% | 81% | 83% | -0.9 | nothing 680, kick 65, ride 39 |
| hh open | 77 | 84 | 31% | 29% | 30% | 31% | -3.1 | hh closed 41, kick 18, nothing 11 |
| tom high | 65 | 52 | 60% | 75% | 67% | 60% | +0.7 | nothing 10, snare 5, tom mid 5 |
| tom mid | 21 | 13 | 29% | 46% | 35% | 29% | +6.2 | tom floor 6, tom high 4, nothing 4 |
| tom floor | 60 | 53 | 63% | 72% | 67% | 63% | +1.5 | nothing 15, tom high 3, kick 2 |
| ride | 1389 | 960 | 63% | 92% | 75% | 65% | -2.3 | hh closed 275, kick 199, snare 104 |
| crash | 91 | 79 | 56% | 65% | 60% | 56% | -5.5 | kick 32, snare 15, hh closed 15 |

## mix-v3.json

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2125 | 1752 | 78% | 95% | 86% | 80% | -1.2 | nothing 222, hh closed 195, snare 79 |
| snare | 2524 | 2489 | 71% | 72% | 72% | 72% | -1.5 | nothing 449, hh closed 203, kick 93 |
| hh closed | 4015 | 5173 | 69% | 54% | 61% | 75% | -1.4 | nothing 739, snare 235, kick 207 |
| hh open | 77 | 148 | 13% | 7% | 9% | 13% | +12.3 | hh closed 35, kick 25, snare 16 |
| tom high | 65 | 80 | 18% | 15% | 17% | 18% | +1.7 | nothing 20, snare 19, hh closed 13 |
| tom mid | 21 | 12 | 0% | 0% | 0% | 0% |  | tom floor 6, snare 5, hh closed 5 |
| tom floor | 60 | 115 | 33% | 17% | 23% | 33% | +1.5 | nothing 14, snare 12, hh closed 11 |
| ride | 1389 | 402 | 13% | 46% | 21% | 14% | -0.2 | hh closed 683, kick 353, snare 339 |
| crash | 91 | 53 | 32% | 55% | 40% | 32% | -2.3 | kick 47, snare 17, hh closed 15 |


Commit: b050f0e
