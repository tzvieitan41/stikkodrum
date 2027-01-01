# Accuracy on song-like material (whole app, with drum separation)

60 songs, 32.5 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current | mix-v3.json |
|---|---|---|
| overall F1 | 82% | 61% |
| any-drum onsets found / correct | 77% / 95% | 68% / 76% |
| timing error median / 90% (ms) | 5.0 / 17.1 | 4.8 / 16.3 |
| snare: quiet (ghost) / loud found | 27% / 91% | 23% / 89% |

Concert recordings: 60 songs with 587 s of audience alone (applause, cheering) before or after the music. Hits drawn there (should be none): current 0 (0 a minute), mix-v3.json 629 (64.2 a minute).

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2138 | 1899 | 83% | 94% | 88% | 84% | -1.1 | nothing 198, ride 105, hh closed 47 |
| snare | 2934 | 2270 | 75% | 96% | 84% | 75% | +0.5 | nothing 596, kick 64, hh closed 58 |
| hh closed | 2466 | 2737 | 82% | 74% | 78% | 84% | -0.2 | nothing 397, kick 33, snare 19 |
| hh open | 99 | 67 | 24% | 36% | 29% | 24% | +0.9 | hh closed 62, kick 26, snare 16 |
| tom high | 80 | 59 | 64% | 86% | 73% | 64% | +0.4 | nothing 24, tom floor 3, tom mid 1 |
| tom mid | 45 | 17 | 31% | 82% | 45% | 31% | +0.1 | nothing 18, tom floor 10, tom high 3 |
| tom floor | 110 | 97 | 60% | 68% | 64% | 61% | +0.7 | nothing 25, kick 9, snare 6 |
| ride | 2277 | 1833 | 75% | 93% | 83% | 77% | -1.0 | hh closed 323, nothing 173, kick 150 |
| crash | 105 | 72 | 57% | 83% | 68% | 58% | +1.4 | kick 35, ride 17, snare 7 |

## mix-v3.json

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2138 | 1573 | 70% | 95% | 81% | 71% | -1.1 | nothing 355, hh closed 127, ride 96 |
| snare | 2934 | 3065 | 72% | 69% | 70% | 73% | +0.1 | nothing 675, hh closed 66, kick 50 |
| hh closed | 2466 | 2453 | 52% | 53% | 52% | 55% | -0.1 | nothing 754, snare 192, kick 160 |
| hh open | 99 | 41 | 16% | 39% | 23% | 17% | +4.4 | snare 28, hh closed 25, kick 23 |
| tom high | 80 | 264 | 34% | 10% | 16% | 34% | +0.1 | nothing 26, snare 17, tom floor 9 |
| tom mid | 45 | 17 | 0% | 0% | 0% | 0% |  | nothing 26, hh closed 6, tom floor 6 |
| tom floor | 110 | 195 | 20% | 11% | 14% | 20% | +1.2 | snare 35, nothing 29, hh closed 20 |
| ride | 2277 | 1353 | 37% | 63% | 47% | 39% | -0.3 | hh closed 499, nothing 456, snare 412 |
| crash | 105 | 107 | 51% | 50% | 51% | 52% | +1.2 | kick 32, snare 10, ride 8 |


Commit: b050f0e
