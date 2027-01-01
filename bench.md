# Accuracy on real human drumming (E-GMD sample)

240 performances, 104.1 minutes, tolerance ±30 ms. Clean drum recordings (no other instruments).

| | rules | network | app (both passes) |
|---|---|---|---|
| overall F1 | 64% | 90% | 90% |
| any-drum onsets found / correct | 74% / 96% | 82% / 96% | 82% / 96% |
| timing error median / 90% (ms) | 6.4 / 13.2 | 6.7 / 13.8 | 6.7 / 13.8 |
| snare: quiet (ghost) / loud found | 2% / 86% | 36% / 98% | 36% / 98% |

## App, per drum

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 10979 | 10749 | 97% | 99% | 98% | 97% | +7.0 | nothing 255, hh closed 50, snare 19 |
| snare | 10817 | 8378 | 77% | 99% | 87% | 77% | +4.9 | nothing 1771, hh closed 461, kick 295 |
| hh closed | 19283 | 19108 | 87% | 88% | 88% | 88% | +4.8 | nothing 1618, snare 485, kick 382 |
| hh open | 518 | 270 | 38% | 72% | 49% | 38% | +4.2 | hh closed 240, kick 142, snare 86 |
| tom high | 416 | 441 | 87% | 82% | 85% | 87% | +0.6 | nothing 31, tom mid 12, snare 7 |
| tom mid | 186 | 96 | 33% | 64% | 43% | 33% | +1.2 | tom high 49, tom floor 47, nothing 19 |
| tom floor | 416 | 485 | 88% | 75% | 81% | 88% | +1.0 | tom mid 19, nothing 13, snare 9 |
| ride | 2725 | 2726 | 95% | 95% | 95% | 95% | +2.3 | nothing 89, kick 41, crash 22 |
| crash | 223 | 202 | 66% | 73% | 69% | 68% | +4.0 | kick 53, ride 29, snare 24 |

## App, overall F1 per kit

- Dark Hybrid: 61%
- Compact Lite (w/ Tambourine HH): 63%
- Arena Stage: 83%
- Ele-Drum: 84%
- Modern Funk: 84%
- Cassette (Lo-Fi Compress): 86%
- Custom3: 86%
- Shuffle (Blues): 86%
- Big Room (Layered): 87%
- Deep Daft: 88%
- 909 Simple: 88%
- Warmer Funk: 88%
- Tight Prog: 89%
- Raw Dnb (Layered Hybrid): 89%
- Alternative (Rock): 89%
- Nu RNB: 90%
- West Coast (FUNK): 90%
- Super Boom (Layered): 91%
- Jazz Funk: 91%
- Speed Metal: 91%
- 808 Simple: 91%
- Studio (Live Room): 92%
- Funk Rock: 92%
- Heavy Metal: 92%
- Unplugged: 92%
- Jazz: 92%
- Second Line: 92%
- JingleStacks (2nd Hi-Hat): 92%
- Dry & Heavy (Folk Rock): 92%
- Live Fusion: 92%
- More Cowbell (Pop-Rock): 93%
- Custom2: 93%
- 60s Rock: 93%
- Custom1: 93%
- Rockin Gate (80s): 93%
- Bigga Bop (Jazz): 93%
- Classic Rock: 93%
- Acoustic Kit: 93%
- ClassicMetal (80s-90s): 94%
- Fat Rock (Power Toms): 95%
- Alternative (METAL): 95%
- Pop-Rock (Studio): 95%
- Live Rock: 95%

Commit: d22f6cc
