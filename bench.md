# Accuracy on real human drumming (E-GMD sample)

240 performances, 104.1 minutes, tolerance ±30 ms. Clean drum recordings (no other instruments).

| | rules | network | app (both passes) |
|---|---|---|---|
| overall F1 | 64% | 84% | 84% |
| any-drum onsets found / correct | 74% / 95% | 78% / 95% | 78% / 95% |
| timing error median / 90% (ms) | 6.7 / 14.5 | 7.0 / 15.3 | 7.0 / 15.3 |
| snare: quiet (ghost) / loud found | 2% / 86% | 25% / 95% | 25% / 95% |

## App, per drum

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 10979 | 10340 | 90% | 95% | 93% | 93% | +8.1 | nothing 839, hh closed 147, ride 44 |
| snare | 10817 | 8217 | 72% | 94% | 81% | 74% | +4.9 | nothing 2392, hh closed 455, kick 311 |
| hh closed | 19283 | 17424 | 78% | 87% | 82% | 79% | +5.3 | nothing 1976, snare 1599, kick 676 |
| hh open | 518 | 306 | 43% | 73% | 54% | 45% | +8.1 | hh closed 128, kick 116, snare 79 |
| tom high | 416 | 445 | 78% | 73% | 75% | 80% | +0.7 | nothing 69, snare 15, tom mid 5 |
| tom mid | 186 | 70 | 21% | 56% | 30% | 22% | +1.5 | nothing 68, tom high 46, tom floor 21 |
| tom floor | 416 | 339 | 63% | 78% | 70% | 64% | +0.9 | nothing 74, snare 34, tom high 21 |
| ride | 2725 | 2717 | 77% | 77% | 77% | 77% | +3.0 | snare 235, kick 167, nothing 148 |
| crash | 223 | 189 | 61% | 72% | 67% | 66% | +8.3 | kick 54, snare 27, nothing 26 |

## App, overall F1 per kit

- Dark Hybrid: 64%
- Compact Lite (w/ Tambourine HH): 65%
- Arena Stage: 74%
- 909 Simple: 76%
- Cassette (Lo-Fi Compress): 78%
- Deep Daft: 78%
- Ele-Drum: 80%
- Live Fusion: 80%
- Raw Dnb (Layered Hybrid): 80%
- Warmer Funk: 80%
- Super Boom (Layered): 81%
- 808 Simple: 81%
- Unplugged: 81%
- Dry & Heavy (Folk Rock): 81%
- Big Room (Layered): 82%
- Custom3: 82%
- Modern Funk: 82%
- Shuffle (Blues): 83%
- Jazz: 83%
- Speed Metal: 83%
- JingleStacks (2nd Hi-Hat): 83%
- Tight Prog: 84%
- More Cowbell (Pop-Rock): 84%
- Second Line: 84%
- Nu RNB: 86%
- Alternative (Rock): 86%
- ClassicMetal (80s-90s): 86%
- Classic Rock: 86%
- Heavy Metal: 86%
- West Coast (FUNK): 87%
- Studio (Live Room): 87%
- Bigga Bop (Jazz): 87%
- Jazz Funk: 87%
- Live Rock: 87%
- Funk Rock: 87%
- 60s Rock: 87%
- Acoustic Kit: 87%
- Alternative (METAL): 89%
- Rockin Gate (80s): 89%
- Custom1: 89%
- Pop-Rock (Studio): 90%
- Custom2: 90%
- Fat Rock (Power Toms): 91%

Commit: 3e5fba7
