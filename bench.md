# Accuracy on real human drumming (E-GMD sample)

240 performances, 104.1 minutes, tolerance ±30 ms. Clean drum recordings (no other instruments).

| | rules | network | app (both passes) |
|---|---|---|---|
| overall F1 | 64% | 85% | 85% |
| any-drum onsets found / correct | 74% / 95% | 79% / 94% | 79% / 94% |
| timing error median / 90% (ms) | 6.7 / 14.5 | 6.9 / 15.3 | 6.9 / 15.3 |
| snare: quiet (ghost) / loud found | 2% / 86% | 28% / 95% | 28% / 95% |

## App, per drum

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 10979 | 10516 | 91% | 95% | 93% | 95% | +8.1 | nothing 733, hh closed 126, snare 55 |
| snare | 10817 | 8438 | 73% | 93% | 82% | 76% | +4.9 | nothing 2279, hh closed 455, kick 300 |
| hh closed | 19283 | 17616 | 80% | 87% | 83% | 80% | +5.3 | nothing 1965, snare 1380, kick 670 |
| hh open | 518 | 369 | 44% | 62% | 51% | 46% | +8.1 | hh closed 141, kick 117, snare 77 |
| tom high | 416 | 431 | 72% | 69% | 70% | 74% | +0.6 | nothing 65, tom mid 25, snare 19 |
| tom mid | 186 | 155 | 32% | 39% | 35% | 33% | +0.8 | tom high 47, nothing 32, tom floor 26 |
| tom floor | 416 | 347 | 64% | 77% | 70% | 64% | +0.9 | snare 47, tom high 36, tom mid 36 |
| ride | 2725 | 2311 | 80% | 94% | 87% | 80% | +3.0 | snare 225, kick 158, nothing 139 |
| crash | 223 | 208 | 67% | 72% | 70% | 72% | +8.1 | kick 40, nothing 29, snare 17 |

## App, overall F1 per kit

- Compact Lite (w/ Tambourine HH): 66%
- Dark Hybrid: 67%
- Arena Stage: 76%
- 909 Simple: 77%
- Deep Daft: 79%
- Dry & Heavy (Folk Rock): 80%
- Ele-Drum: 80%
- Warmer Funk: 81%
- Cassette (Lo-Fi Compress): 81%
- Unplugged: 81%
- Custom3: 82%
- Raw Dnb (Layered Hybrid): 83%
- Modern Funk: 83%
- Second Line: 83%
- Big Room (Layered): 83%
- Shuffle (Blues): 84%
- Jazz: 84%
- Tight Prog: 85%
- Super Boom (Layered): 85%
- 808 Simple: 85%
- Live Fusion: 85%
- More Cowbell (Pop-Rock): 85%
- Alternative (Rock): 86%
- JingleStacks (2nd Hi-Hat): 86%
- Speed Metal: 86%
- Classic Rock: 86%
- Studio (Live Room): 87%
- Nu RNB: 87%
- Heavy Metal: 87%
- Jazz Funk: 87%
- West Coast (FUNK): 87%
- Funk Rock: 87%
- Bigga Bop (Jazz): 87%
- ClassicMetal (80s-90s): 88%
- Rockin Gate (80s): 89%
- Alternative (METAL): 89%
- Acoustic Kit: 89%
- Live Rock: 89%
- 60s Rock: 90%
- Custom1: 90%
- Fat Rock (Power Toms): 90%
- Custom2: 91%
- Pop-Rock (Studio): 91%

Commit: 59d1e0b
