# Accuracy on song-like material (whole app, with drum separation)

60 songs, 32.5 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current | mix-v3.json |
|---|---|---|
| overall F1 | 64% | 57% |
| any-drum onsets found / correct | 62% / 87% | 63% / 74% |
| timing error median / 90% (ms) | 4.8 / 16.6 | 4.7 / 17.0 |
| snare: quiet (ghost) / loud found | 14% / 85% | 18% / 85% |

Concert recordings: 60 songs with 587 s of audience alone (applause, cheering) before or after the music. Hits drawn there (should be none): current 54 (5.5 a minute), mix-v3.json 638 (65.2 a minute).

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2138 | 1761 | 76% | 92% | 83% | 79% | +1.7 | nothing 381, hh closed 59, ride 49 |
| snare | 2934 | 2198 | 67% | 89% | 76% | 69% | +1.1 | nothing 852, kick 57, hh closed 50 |
| hh closed | 2466 | 1904 | 45% | 58% | 51% | 49% | +0.6 | nothing 919, snare 250, kick 173 |
| hh open | 99 | 35 | 22% | 63% | 33% | 22% | +5.4 | kick 24, snare 20, nothing 18 |
| tom high | 80 | 106 | 44% | 33% | 38% | 45% | +0.2 | nothing 31, snare 6, tom floor 4 |
| tom mid | 45 | 31 | 18% | 26% | 21% | 18% | +2.0 | nothing 19, tom floor 9, tom high 6 |
| tom floor | 110 | 69 | 19% | 30% | 23% | 21% | +0.5 | nothing 46, snare 25, kick 9 |
| ride | 2277 | 1246 | 40% | 73% | 52% | 41% | +1.5 | nothing 573, hh closed 357, snare 318 |
| crash | 105 | 138 | 50% | 38% | 43% | 54% | +2.5 | kick 33, ride 16, nothing 14 |

## mix-v3.json

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2138 | 1568 | 68% | 93% | 79% | 71% | +1.8 | nothing 447, hh closed 88, ride 82 |
| snare | 2934 | 3028 | 68% | 66% | 67% | 72% | +0.9 | nothing 801, hh closed 61, kick 46 |
| hh closed | 2466 | 2044 | 42% | 50% | 46% | 45% | +0.5 | nothing 885, snare 287, kick 204 |
| hh open | 99 | 42 | 16% | 38% | 23% | 16% | +6.3 | snare 28, kick 24, hh closed 22 |
| tom high | 80 | 265 | 33% | 10% | 15% | 34% | +0.0 | nothing 24, snare 18, tom floor 10 |
| tom mid | 45 | 16 | 0% | 0% | 0% | 0% |  | nothing 27, tom floor 6, hh closed 5 |
| tom floor | 110 | 202 | 18% | 10% | 13% | 20% | +1.2 | snare 33, nothing 33, hh closed 18 |
| ride | 2277 | 1243 | 33% | 61% | 43% | 34% | +1.4 | nothing 544, snare 440, hh closed 392 |
| crash | 105 | 155 | 51% | 35% | 42% | 53% | +3.0 | kick 30, nothing 11, snare 9 |


Commit: cdb7bbc
