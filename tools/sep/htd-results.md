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

## Hi-hat pedal (December 21 2026)
- Labels: pedal-labels.yml rebuilt the labels of all training songs (seeds 101-624) with E-GMD's pedal note 44
  (egmd_songs.py --labels-only; the 9 labels came out identical to the rows'). prep10.py adds the pedal to the rows.
- trainped.py: a small network of its own (song-relative 140 numbers, the first pass's 9 drums, and those of the 4
  attacks on each side). On held-out songs of the training drummers: F1 55 (plain songs: precision 72, recall 82).
- But on the test songs (other drummers, sep-eval.yml with mix-d3ra-ped): F1 8-12 (precision 17-31, recall 5-8).
  It learned the training drummers' patterns, not the sound. Not put in the app (the app's changes for a pedal hit,
  d 10: a cross under the staff and in the hi-hat row, the foot pressing, are kept aside).

## StemGMD (December 21-22 2026)
- stemgmd.py reads single files out of the split archive on Zenodo (index on branch stemgmd-index: 103,220 files,
  9 stems per performance and kit, no mix; the pedal hi-hat was rendered as a closed hi-hat). egmd_songs.py --stemgmd
  builds songs from them (the 9 stems summed), stemgmd-rows.yml / stemgmd-rows2.yml make rows from them.
- Too slow: Zenodo serves these range requests at about 0.1-0.3 MB/s with many 504s (one song in about 4 minutes;
  12 jobs made 45 songs each in 3 hours). Fetching 8 pieces at a time made it slower. The copy on Hugging Face
  (schismaudio/stemgmd, with a mix.wav per kit) needs a signed-in account (401 without a token).
- Then (December 22, in the morning Zenodo was faster): stemgmd-rows2.yml made 720 songs (24 x 30, two stages),
  rows on train-htd7 + train-htd7b. mix-d4ra = mix-d3ra's recipe with them as set 7 (log-d4r.txt).
  Test sets (sep-eval, overall F1, d3ra -> d4ra): songs 84 -> 84, perc 76 -> 76, live 75 -> 74, fills 75 -> 75,
  room 63 -> 63, prod 71 -> 70. A little better on the open hi-hat (+1-4) and the mid tom, a little worse elsewhere:
  no gain, so mix-d3ra stays in the app.
