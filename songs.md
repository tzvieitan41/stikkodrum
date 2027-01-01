# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.8 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current | mix-v3.json |
|---|---|---|
| overall F1 | 85% | 74% |
| any-drum onsets found / correct | 83% / 95% | 76% / 91% |
| timing error median / 90% (ms) | 4.3 / 16.9 | 4.3 / 16.4 |
| snare: quiet (ghost) / loud found | 35% / 94% | 31% / 92% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2399 | 2126 | 86% | 97% | 91% | 87% | -0.5 | nothing 168, hh closed 84, ride 82 |
| snare | 2965 | 2380 | 79% | 98% | 88% | 79% | +0.9 | nothing 443, hh closed 101, kick 97 |
| hh closed | 3240 | 3798 | 92% | 79% | 85% | 94% | -0.2 | nothing 243, snare 5, hh open 4 |
| hh open | 109 | 80 | 41% | 56% | 48% | 41% | +0.0 | hh closed 49, kick 31, snare 13 |
| tom high | 47 | 34 | 62% | 85% | 72% | 62% | +0.3 | nothing 9, tom mid 6, snare 3 |
| tom mid | 34 | 21 | 41% | 67% | 51% | 44% | -0.2 | tom floor 11, tom high 4, nothing 4 |
| tom floor | 71 | 87 | 87% | 71% | 78% | 87% | +0.8 | nothing 4, kick 3, hh closed 2 |
| ride | 2025 | 1567 | 71% | 91% | 80% | 74% | -2.4 | hh closed 344, nothing 183, kick 146 |
| crash | 82 | 56 | 55% | 80% | 65% | 56% | +1.6 | kick 29, ride 21, snare 6 |

## mix-v3.json

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2399 | 2026 | 81% | 95% | 87% | 82% | -0.1 | nothing 285, hh closed 117, snare 60 |
| snare | 2965 | 2561 | 77% | 89% | 83% | 77% | +0.9 | nothing 477, hh closed 125, kick 96 |
| hh closed | 3240 | 3729 | 79% | 68% | 73% | 82% | +0.2 | nothing 429, snare 133, kick 118 |
| hh open | 109 | 60 | 38% | 68% | 49% | 38% | +2.8 | snare 30, hh closed 30, kick 21 |
| tom high | 47 | 51 | 32% | 29% | 31% | 32% | -0.5 | nothing 19, snare 9, hh closed 7 |
| tom mid | 34 | 15 | 9% | 20% | 12% | 9% | +1.8 | nothing 18, snare 6, tom floor 5 |
| tom floor | 71 | 87 | 37% | 30% | 33% | 37% | +1.7 | snare 18, kick 14, hh closed 11 |
| ride | 2025 | 784 | 31% | 80% | 45% | 32% | -1.2 | hh closed 469, nothing 467, snare 377 |
| crash | 82 | 78 | 66% | 69% | 68% | 67% | +1.1 | kick 18, ride 7, nothing 6 |


Commit: b050f0e
