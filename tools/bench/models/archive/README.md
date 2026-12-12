
## Context models (December 2026)

mix-c1t / mix-c1m / mix-c1f (tools/bench/train_ctx.py, 144 inputs: each attack plus the one before and after).
On validation rows they beat mix-v6at clearly (ride 49 -> 57%, tom mid 32 -> 43-48%), but in the song benchmark
the whole app came out level: songs 74%, percussion 63-64% (mix-v6at 65%), concerts 64%, fills 67% (66%).
Tom mid 13 -> 44%, tom floor 42 -> 49% and ride 53 -> 55% (songs) went up; open hi-hat went down 59 -> 37%.
The validation rows come from the same E-GMD drummers as the training (train split), so a model that hears
whole patterns can learn those drummers' grooves; the benchmark uses other drummers (test split). Not adopted.
Next: validate on held-out drummers, a smaller context (neighbours' gaps and the plain model's outputs), and
real songs from testers' corrections (which now carry the 144 numbers).
