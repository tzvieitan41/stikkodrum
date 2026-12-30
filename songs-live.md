# Accuracy on song-like material (whole app, with drum separation)

60 songs, 32.5 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current |
|---|---|
| overall F1 | 82% |
| any-drum onsets found / correct | 78% / 95% |
| timing error median / 90% (ms) | 5.0 / 17.1 |
| snare: quiet (ghost) / loud found | 27% / 91% |

Concert recordings: 60 songs with 587 s of audience alone (applause, cheering) before or after the music. Hits drawn there (should be none): current 0 (0 a minute).

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2138 | 1879 | 82% | 94% | 88% | 83% | -1.1 | nothing 212, ride 97, hh closed 54 |
| snare | 2934 | 2263 | 74% | 97% | 84% | 75% | +0.5 | nothing 604, kick 64, hh closed 59 |
| hh closed | 2466 | 2838 | 84% | 73% | 78% | 86% | -0.2 | nothing 365, kick 18, snare 7 |
| hh open | 99 | 54 | 26% | 48% | 34% | 26% | +1.1 | hh closed 59, kick 24, snare 15 |
| tom high | 80 | 59 | 65% | 88% | 75% | 65% | +0.4 | nothing 23, tom mid 2, tom floor 2 |
| tom mid | 45 | 17 | 31% | 82% | 45% | 31% | +0.1 | nothing 17, tom floor 10, tom high 3 |
| tom floor | 110 | 89 | 58% | 72% | 64% | 58% | +0.9 | nothing 24, kick 11, snare 11 |
| ride | 2277 | 1837 | 75% | 93% | 83% | 77% | -1.3 | hh closed 369, nothing 151, kick 145 |
| crash | 105 | 72 | 56% | 82% | 67% | 57% | +1.2 | kick 35, ride 15, snare 8 |


Commit: 692a051
