# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.8 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current | mix-v3.json |
|---|---|---|
| overall F1 | 74% | 70% |
| any-drum onsets found / correct | 70% / 91% | 70% / 89% |
| timing error median / 90% (ms) | 4.0 / 15.3 | 4.1 / 15.3 |
| snare: quiet (ghost) / loud found | 20% / 91% | 22% / 91% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2399 | 2149 | 84% | 93% | 88% | 87% | +1.5 | nothing 284, hh closed 50, snare 35 |
| snare | 2965 | 2331 | 73% | 93% | 82% | 76% | +1.3 | nothing 642, kick 97, hh closed 85 |
| hh closed | 3240 | 2950 | 66% | 72% | 69% | 70% | +1.0 | nothing 668, snare 327, kick 190 |
| hh open | 109 | 83 | 51% | 67% | 58% | 52% | +2.7 | snare 18, kick 15, nothing 14 |
| tom high | 47 | 52 | 38% | 35% | 36% | 38% | +0.6 | nothing 22, snare 5, hh closed 1 |
| tom mid | 34 | 15 | 9% | 20% | 12% | 9% | +3.6 | nothing 14, tom floor 8, tom high 6 |
| tom floor | 71 | 39 | 32% | 59% | 42% | 32% | +0.4 | kick 17, nothing 15, snare 14 |
| ride | 2025 | 1034 | 40% | 78% | 53% | 41% | +0.4 | nothing 495, hh closed 318, kick 282 |
| crash | 82 | 64 | 43% | 55% | 48% | 50% | +2.8 | kick 29, ride 14, nothing 12 |

## mix-v3.json

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2399 | 2015 | 80% | 95% | 86% | 82% | +1.8 | nothing 337, hh closed 82, snare 57 |
| snare | 2965 | 2548 | 74% | 86% | 79% | 77% | +1.3 | nothing 613, kick 95, hh closed 86 |
| hh closed | 3240 | 3046 | 64% | 68% | 66% | 67% | +1.2 | nothing 682, snare 302, kick 224 |
| hh open | 109 | 62 | 37% | 65% | 47% | 38% | +3.8 | snare 30, kick 18, nothing 15 |
| tom high | 47 | 49 | 32% | 31% | 31% | 32% | -0.5 | nothing 21, snare 8, hh closed 5 |
| tom mid | 34 | 18 | 9% | 17% | 12% | 9% | +1.7 | nothing 16, snare 7, tom floor 6 |
| tom floor | 71 | 88 | 38% | 31% | 34% | 38% | +1.3 | snare 18, kick 14, nothing 10 |
| ride | 2025 | 684 | 27% | 80% | 41% | 28% | +0.5 | nothing 494, snare 426, hh closed 423 |
| crash | 82 | 92 | 59% | 52% | 55% | 66% | +1.6 | kick 18, nothing 13, ride 7 |


Commit: b5e3567
