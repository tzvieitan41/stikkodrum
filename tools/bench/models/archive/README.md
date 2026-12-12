
## Context models (December 2026)

mix-c1t / mix-c1m / mix-c1f (tools/bench/train_ctx.py, 144 inputs: each attack plus the one before and after).
On validation rows they beat mix-v6at clearly (ride 49 -> 57%, tom mid 32 -> 43-48%), but in the song benchmark
the whole app came out level: songs 74%, percussion 63-64% (mix-v6at 65%), concerts 64%, fills 67% (66%).
Tom mid 13 -> 44%, tom floor 42 -> 49% and ride 53 -> 55% (songs) went up; open hi-hat went down 59 -> 37%.
The validation rows come from the same E-GMD drummers as the training (train split), so a model that hears
whole patterns can learn those drummers' grooves; the benchmark uses other drummers (test split). Not adopted.
Next: validate on held-out drummers, a smaller context (neighbours' gaps and the plain model's outputs), and
real songs from testers' corrections (which now carry the 144 numbers).

## Song-relative models and drum fills (12-13 December 2026, app 0.19.x)

Zvi: in passages with a fill over the high, mid and floor toms, the app draws the whole fill on the snare.
- mix-v7r (tools/bench/train_rel.py, 140 inputs): each attack's 46 numbers, plus how they differ from this song's own
  snare and kick (medians of the attacks a first pass is sure about; the same network without the comparison is that
  first pass). With the fill rule (MODEL.tomRun: a half-heard tom within 1 s of a sure one counts). mix-v6r: mix-v6at
  with only the fill rule. mix-v8r: as mix-v7r, trained also on train-songs5 (40% of the songs heard from a speaker
  across a room). mix-v9r: plain 46 numbers, trained also on train-songs5, with the fill rule.
- Song benchmark (F1, five sets: songs / percussion / concerts / fills / room-heard):
  current mix-v6at 73.5 / 64.9 / 64.3 / 66.0 / 50.4; mix-v7r 74.1 / 66.6 / 64.8 / 65.3 / 50.8;
  mix-v8r 73.2 / 68.4 / 62.8 / 65.1 / 56.0; mix-v9r 73.2 / 64.8 / 63.7 / 65.2 / 53.6;
  mix-h7b 73.8 / 64.8 / 64.5 / 66.2 / 51.0 (adopted); mix-h9b 73.5 / 64.7 / 64.0 / 65.7 / 52.4.
- The relative models gain toms, crash and closed hi-hat but lose ride (songs 53 -> 41) and open hi-hat (59 -> 45),
  and drew the demo song's closed hi-hats as ride (4 of 45). Hybrids (make_hybrid.py) take both hi-hats and the ride
  from a plain model: mix-h7b (from mix-v6at, adopted) and mix-h9b (from mix-v9a, better on room-heard songs,
  52.4 vs 51.0, a little worse elsewhere).
- mix-h7b, toms: songs high 38 -> 51, mid 12 -> 27; fills high 32 -> 36, mid 6 -> 21, floor 35 -> 34; crash +8.
  Toms are still the weakest drums: in the fills set 40% of the tom hits are not found at all (the drum
  separation takes much of them away) and 10% are drawn as snare.
