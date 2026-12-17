# HTDemucs as the drum separation: results (17 December 2026, branch sep-exp)

Song benchmark F1 (five test sets of songs.yml, 60 songs each, E-GMD test drummers):

| set | app today (Open-Unmix, mix-h7b) | HTDemucs, mix-h7b | Mini-BS-RoFormer-18M, mix-h7b | HTDemucs, mix-d1r | clean drums, mix-h7b |
|---|---|---|---|---|---|
| songs | 74 | 81 | 79 | **84** | 84 |
| percussion | 65 | 71 | 72 | **75** | 84 |
| concerts | 64 | 71-72 | 72 | **74** | 82 |
| fills | 66 | 72 | 73 | **75** | 80 |
| room-heard | 51 | 57-58 | 57 | **63** | 78 |

(HTDemucs uses a random shift, so two runs differ by about a point.)

- Runs: sep-exp.yml 49985167789 (separation models, old hit model), sep-eval.yml 50019328636 (retrained models).
- Retrained (models/htd): mix-d1r (song-relative, 140 inputs) is best everywhere; mix-d1h 82/71/73/74/62, mix-d1p 81/71/73/73/61.
- mix-d1r per drum, songs set (today -> d1r): kick 88->95, snare 82->87, hh closed 69->85, hh open 58->51,
  tom high 50->65, tom mid 24->24, tom floor 42->65, ride 53->66, crash 58->66.
  Fills set: tom high 36->58, tom floor 35->56, tom mid 20->33.
- Applause alone in the concert set (587 s): today 54 hits, HTDemucs + mix-h7b 179, HTDemucs + mix-d1r 45.
- Speed on a 4-core GitHub runner (PyTorch, CPU): HTDemucs 1.8-2.5x real time; Mini-BS-RoFormer-18M 0.16-0.25x.
- Unlike with Open-Unmix (mix-v7r), the song-relative model no longer loses the ride on held-out drummers.
