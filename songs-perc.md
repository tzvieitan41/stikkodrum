# Accuracy on song-like material (whole app, with drum separation)

60 songs, 23.4 minutes: real drumming from E-GMD (CC BY 4.0) with a generated accompaniment (bass, chords, guitar, voice), tolerance ±30 ms.

| | current |
|---|---|
| overall F1 | 82% |
| any-drum onsets found / correct | 77% / 95% |
| timing error median / 90% (ms) | 5.3 / 17.6 |
| snare: quiet (ghost) / loud found | 16% / 91% |

## current

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 2125 | 1893 | 86% | 96% | 91% | 88% | -1.5 | nothing 152, hh closed 111, snare 36 |
| snare | 2524 | 1849 | 72% | 98% | 83% | 72% | -1.2 | nothing 508, hh closed 134, kick 98 |
| hh closed | 4015 | 4002 | 82% | 82% | 82% | 85% | -0.9 | nothing 622, kick 56, snare 30 |
| hh open | 77 | 101 | 34% | 26% | 29% | 34% | -2.8 | hh closed 40, kick 18, nothing 9 |
| tom high | 65 | 47 | 52% | 72% | 61% | 52% | +0.4 | nothing 16, snare 7, tom mid 4 |
| tom mid | 21 | 12 | 29% | 50% | 36% | 29% | +6.0 | tom floor 9, tom high 4, nothing 2 |
| tom floor | 60 | 57 | 67% | 70% | 68% | 67% | +1.4 | nothing 14, tom high 4, kick 1 |
| ride | 1389 | 961 | 65% | 94% | 77% | 67% | -2.5 | hh closed 233, kick 187, nothing 104 |
| crash | 91 | 103 | 58% | 51% | 55% | 58% | -5.2 | kick 30, hh closed 12, snare 11 |


Commit: 692a051
