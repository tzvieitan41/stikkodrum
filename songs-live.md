# Accuracy on song-like material (whole app, with drum separation)

60 songs, 32.5 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current | mix-v3.json |
|---|---|---|
| overall F1 | 64% | 57% |
| any-drum onsets found / correct | 61% / 87% | 63% / 74% |
| timing error median / 90% (ms) | 4.8 / 16.5 | 4.7 / 17.1 |
| snare: quiet (ghost) / loud found | 14% / 84% | 18% / 85% |

Concert recordings: 60 songs with 587 s of audience alone (applause, cheering) before or after the music. Hits drawn there (should be none): current 48 (4.9 a minute), mix-v3.json 630 (64.3 a minute).

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2138 | 1724 | 74% | 92% | 82% | 77% | +1.8 | nothing 418, hh closed 58, ride 53 |
| snare | 2934 | 2166 | 66% | 89% | 76% | 69% | +1.1 | nothing 876, kick 56, hh closed 48 |
| hh closed | 2466 | 1902 | 45% | 58% | 51% | 49% | +0.6 | nothing 927, snare 250, kick 180 |
| hh open | 99 | 36 | 22% | 61% | 33% | 22% | +5.4 | kick 25, snare 20, nothing 18 |
| tom high | 80 | 82 | 35% | 34% | 35% | 36% | +1.1 | nothing 37, tom floor 7, snare 6 |
| tom mid | 45 | 8 | 4% | 25% | 8% | 4% | +7.1 | nothing 29, tom floor 6, tom high 5 |
| tom floor | 110 | 68 | 25% | 41% | 31% | 27% | +0.0 | nothing 47, snare 22, kick 11 |
| ride | 2277 | 1243 | 40% | 73% | 52% | 41% | +1.4 | nothing 607, hh closed 357, snare 299 |
| crash | 105 | 122 | 48% | 41% | 44% | 50% | +2.8 | kick 34, ride 16, nothing 14 |

## mix-v3.json

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2138 | 1572 | 68% | 93% | 79% | 71% | +1.9 | nothing 443, hh closed 88, ride 84 |
| snare | 2934 | 3029 | 68% | 66% | 67% | 72% | +0.9 | nothing 801, hh closed 60, kick 47 |
| hh closed | 2466 | 2033 | 42% | 51% | 46% | 45% | +0.5 | nothing 885, snare 286, kick 205 |
| hh open | 99 | 42 | 16% | 38% | 23% | 16% | +6.3 | snare 28, kick 24, hh closed 21 |
| tom high | 80 | 263 | 33% | 10% | 15% | 34% | +0.0 | nothing 24, snare 18, tom floor 10 |
| tom mid | 45 | 15 | 0% | 0% | 0% | 0% |  | nothing 27, tom floor 6, hh closed 5 |
| tom floor | 110 | 199 | 18% | 10% | 13% | 20% | +1.2 | snare 34, nothing 32, hh closed 18 |
| ride | 2277 | 1244 | 33% | 61% | 43% | 34% | +1.4 | nothing 541, snare 442, hh closed 392 |
| crash | 105 | 155 | 51% | 35% | 42% | 53% | +3.5 | kick 30, nothing 12, snare 9 |


Commit: b5e3567
