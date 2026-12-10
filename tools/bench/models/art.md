# How the snare and ride were struck: held-out kits

## snare: 27627 attacks, 43 kits, 5-fold with kits held out
counts: center 21412, rim 5514, side 701

| stroke | notes | precision | recall | threshold |
|---|---|---|---|---|
| center | 21412 | 0.94 | 0.90 | 0.0 |
| rim | 5514 | 0.70 | 0.78 | 0.43 |
| side | 701 | 0.53 | 0.68 | 0.9 |

confusion (rows = true, columns = said): center / rim / side

    center   19303   1812    297
    rim       1105   4291    118
    side       200     25    476

ghost notes (velocity < 40): 5201 of 21412 plain hits; below -10.0 dB under the typical snare: precision 0.61, recall 0.44

## ride: 7302 attacks, 43 kits, 5-fold with kits held out
counts: bow 5548, bell 708, edge 1046

| stroke | notes | precision | recall | threshold |
|---|---|---|---|---|
| bell | 708 | 0.48 | 0.33 | 0.9 |
| bow | 5548 | 0.86 | 0.92 | 0.0 |
| edge | 1046 | 0.70 | 0.63 | 0.9 |

confusion (rows = true, columns = said): bell / bow / edge

    bell       233    434     41
    bow        232   5080    236
    edge        22    364    660

## Settings used in the app (after a check on a real song through the whole app, drum separation included)
On the demo song (a real drummer, separated from the band like any song) the rimshot threshold above (0.43) also
called a third of the plain backbeats rimshots. The app uses:
- rimshot: network at least 0.97, and the hit at least as loud as the song's typical snare minus 1 dB
  (93% of real rimshots in E-GMD are; half of the plain hits are not). Demo: all 10 rimshots found.
- ghost note: 12 dB or more under the song's typical snare (E-GMD precision 0.66). On the demo, these are the
  drummer's soft notes (MIDI velocity 47-64 of 127, where the backbeat is about 112).
