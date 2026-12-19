# Accuracy on real human drumming (E-GMD sample)

240 performances, 104.1 minutes, tolerance ±30 ms. Clean drum recordings (no other instruments).

| | rules | network | app (both passes) |
|---|---|---|---|
| overall F1 | 64% | 84% | 84% |
| any-drum onsets found / correct | 74% / 95% | 79% / 94% | 79% / 94% |
| timing error median / 90% (ms) | 6.7 / 14.5 | 6.9 / 15.4 | 6.9 / 15.4 |
| snare: quiet (ghost) / loud found | 2% / 86% | 28% / 95% | 28% / 95% |

## App, per drum

| drum | played | drawn | found | correct | F1 | found ±50 ms | early(-)/late(+) ms | missed hits drawn as |
|---|---|---|---|---|---|---|---|---|
| kick | 10979 | 10515 | 91% | 95% | 93% | 95% | +8.1 | nothing 730, hh closed 123, snare 55 |
| snare | 10817 | 8430 | 73% | 93% | 82% | 76% | +4.9 | nothing 2279, hh closed 455, kick 301 |
| hh closed | 19283 | 17418 | 78% | 87% | 82% | 79% | +5.3 | nothing 1968, snare 1587, kick 688 |
| hh open | 518 | 306 | 43% | 73% | 54% | 45% | +8.1 | hh closed 130, kick 120, snare 77 |
| tom high | 416 | 434 | 72% | 69% | 70% | 74% | +0.6 | nothing 65, tom mid 25, snare 19 |
| tom mid | 186 | 157 | 32% | 38% | 35% | 33% | +0.8 | tom high 47, nothing 32, tom floor 27 |
| tom floor | 416 | 345 | 64% | 77% | 70% | 64% | +0.9 | snare 47, tom high 37, tom mid 36 |
| ride | 2725 | 2704 | 77% | 77% | 77% | 77% | +3.0 | snare 242, kick 171, nothing 141 |
| crash | 223 | 206 | 67% | 73% | 70% | 72% | +8.1 | kick 41, nothing 28, snare 17 |

## App, overall F1 per kit

- Compact Lite (w/ Tambourine HH): 66%
- Dark Hybrid: 67%
- Arena Stage: 73%
- 909 Simple: 76%
- Deep Daft: 78%
- Cassette (Lo-Fi Compress): 78%
- Dry & Heavy (Folk Rock): 79%
- Ele-Drum: 80%
- Warmer Funk: 81%
- Live Fusion: 81%
- Super Boom (Layered): 81%
- Unplugged: 81%
- Raw Dnb (Layered Hybrid): 81%
- Custom3: 82%
- Shuffle (Blues): 82%
- Modern Funk: 83%
- Big Room (Layered): 83%
- 808 Simple: 83%
- Speed Metal: 83%
- Jazz: 83%
- Second Line: 83%
- Tight Prog: 84%
- JingleStacks (2nd Hi-Hat): 84%
- More Cowbell (Pop-Rock): 84%
- Nu RNB: 86%
- Alternative (Rock): 86%
- ClassicMetal (80s-90s): 86%
- Heavy Metal: 86%
- Studio (Live Room): 86%
- Classic Rock: 86%
- Funk Rock: 87%
- Jazz Funk: 87%
- Bigga Bop (Jazz): 87%
- Live Rock: 87%
- West Coast (FUNK): 87%
- Acoustic Kit: 87%
- 60s Rock: 88%
- Rockin Gate (80s): 89%
- Alternative (METAL): 89%
- Custom1: 90%
- Pop-Rock (Studio): 90%
- Custom2: 90%
- Fat Rock (Power Toms): 91%

Commit: 4740b76
