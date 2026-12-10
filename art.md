# How the snare and ride were struck: held-out kits

## snare: 27627 attacks, 43 kits (8 held out)
counts: center 21412, rim 5514, side 701

| stroke | held-out notes | precision | recall | precision (tuned) | recall (tuned) |
|---|---|---|---|---|---|
| center | 3674 | 0.91 | 0.88 | 0.91 | 0.89 |
| rim | 958 | 0.72 | 0.60 | 0.69 | 0.63 |
| side | 96 | 0.24 | 0.92 | 0.32 | 0.90 |

confusion (rows = true, columns = said): center / rim / side

    center    3256    277    141
    rim        312    606     40
    side        10      0     86

ghost notes (velocity < 40): 5201 of 21412 plain hits; below -3.5 dB under the typical snare: F1 0.59

## ride: 7302 attacks, 43 kits (8 held out)
counts: bow 5548, bell 708, edge 1046

| stroke | held-out notes | precision | recall | precision (tuned) | recall (tuned) |
|---|---|---|---|---|---|
| bell | 52 | 0.16 | 0.62 | 0.21 | 0.52 |
| bow | 750 | 0.88 | 0.71 | 0.86 | 0.81 |
| edge | 177 | 0.58 | 0.56 | 0.63 | 0.53 |

confusion (rows = true, columns = said): bell / bow / edge

    bell        27     21      4
    bow         95    604     51
    edge         9     75     93

Commit: 9f42837
