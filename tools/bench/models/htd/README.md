# Hit models for HTDemucs drum tracks (experiment, December 2026)

Trained on rows from branch train-htd (sep-rows.yml: the five training song sets, separated by HTDemucs) plus the
E-GMD and synthetic rows of mix-v6a / mix-v7r, songs x2, every 9th song held out for thresholds
(tools/sep/prep9.py, trainplain9.py, trainrel9.py).
- mix-d1p: plain 46 inputs (as mix-v6at).
- mix-d1r: song-relative 140 inputs, first pass mix-d1p (as mix-v7r), with the fill rule.
- mix-d1h: mix-d1r with both hi-hats and the ride from mix-d1p (as mix-h7b). (Files of d1p and d1h removed from here on Dec 20; in git history.)
- mix-d2p, mix-d2r (December 20 2026): as d1p and d1r, plus the rows of set 6 (branch train-htd6: produced pop drums, tools/bench/produced.py).
Scored with sep-eval.yml (drum track from HTDemucs on the five test sets).
