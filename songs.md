# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.8 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current | mix-v3.json |
|---|---|---|
| overall F1 | 74% | 70% |
| any-drum onsets found / correct | 72% / 91% | 70% / 89% |
| timing error median / 90% (ms) | 4.0 / 15.3 | 4.1 / 15.4 |
| snare: quiet (ghost) / loud found | 24% / 92% | 23% / 91% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2399 | 2152 | 84% | 93% | 88% | 87% | +1.6 | nothing 267, hh closed 60, snare 45 |
| snare | 2965 | 2426 | 75% | 91% | 82% | 78% | +1.4 | nothing 598, kick 105, hh closed 78 |
| hh closed | 3240 | 2948 | 65% | 72% | 69% | 70% | +1.0 | nothing 679, snare 316, kick 177 |
| hh open | 109 | 84 | 51% | 67% | 58% | 53% | +2.6 | snare 18, kick 15, nothing 13 |
| tom high | 47 | 47 | 51% | 51% | 51% | 51% | -0.3 | nothing 13, snare 8, hh closed 1 |
| tom mid | 34 | 18 | 21% | 39% | 27% | 21% | +0.5 | tom high 9, tom floor 9, snare 5 |
| tom floor | 71 | 47 | 35% | 53% | 42% | 35% | +0.6 | snare 17, kick 10, nothing 9 |
| ride | 2025 | 1040 | 40% | 78% | 53% | 41% | +0.3 | nothing 486, hh closed 319, snare 295 |
| crash | 82 | 77 | 56% | 60% | 58% | 62% | +2.3 | kick 22, ride 13, nothing 9 |

## mix-v3.json

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2399 | 2019 | 80% | 95% | 87% | 82% | +1.7 | nothing 333, hh closed 81, snare 57 |
| snare | 2965 | 2549 | 74% | 86% | 79% | 77% | +1.3 | nothing 609, kick 96, hh closed 88 |
| hh closed | 3240 | 3043 | 64% | 68% | 66% | 67% | +1.1 | nothing 683, snare 302, kick 224 |
| hh open | 109 | 63 | 37% | 63% | 47% | 38% | +3.2 | snare 30, kick 18, nothing 15 |
| tom high | 47 | 51 | 32% | 29% | 31% | 32% | -0.5 | nothing 22, snare 7, hh closed 5 |
| tom mid | 34 | 18 | 9% | 17% | 12% | 9% | +1.4 | nothing 17, snare 7, tom floor 6 |
| tom floor | 71 | 87 | 38% | 31% | 34% | 38% | +1.3 | snare 18, kick 14, nothing 9 |
| ride | 2025 | 691 | 27% | 80% | 41% | 28% | +0.6 | nothing 491, snare 428, hh closed 422 |
| crash | 82 | 92 | 59% | 52% | 55% | 66% | +1.6 | kick 18, nothing 13, ride 7 |


Commit: cdb7bbc
