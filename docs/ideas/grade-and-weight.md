---
title: Should a build's weights change the grade?
created: 2026-12-30T22:30
status: decided (side by side, gaps estimated)
builds-on: prds/2026-12-28/weights-from-own-sales.md
---

# Should a build's weights change the grade?

The question, 2026-12-30: one pair of gloves suits several builds, each with
its own weights, while the grade is the same for all. Could the weight nudge
the grade, without making weighted modifiers worth too much next to good ones
that merely aren't among the 25 or so a link carries?

**Answer: no. Keep them side by side, and let the grade fill the gaps the
weights leave, marked as an estimate and outside the score.**

## What the two numbers are

- **Weight score**: rolled value × the build's weight. Rivals are compared by
  this and only this; the grade takes no part in a price.
- **Grade**: (class points + build %) × tier, then the multipliers. Covers
  the whole wish list, one per item, stored.
- A weight is for *one point* of a roll, so 105 (a skill level) and 0.127 (a
  point of evasion) can't be compared until each is multiplied by a roll.
  Multiplying a grade by it scales by the unit, not by the worth.

## What was tried

Ranking: how often the dearer of two items scores higher (50 is a coin toss).
Gloves are 223 captured listings, rings 185 sales of this league.

| Approach | Gloves | Rings | Weighted ÷ unweighted, same class and tier (Deadeye) | An unsold glove's number moves (10th to 90th percentile) |
|---|---|---|---|---|
| Weights alone (what prices use) | 85.7 | 80.1 | an unweighted one is worth 0 | none |
| Grade alone | 77.3 | 79.8 | 1 | none |
| Grade × weight | 73.2 | 76.5 | 0.47, from 0.14 to 5.4 | -45 to +37% |
| Grade nudged by the weight, damped | 78.5 | 79.0 | 1.06, from 0.63 to 2.0 | -1 to +15% |
| The same, at most ±25% | 78.0 | not run | 1.04, from 0.75 to 1.25 | -1 to +10% |
| Weights + a quarter of the grade | 86.2 | 80.8 | 9.4, from 3.1 to 41 | +13 to +69% |
| **Weights, gaps filled from the grade** | 87.1 | 81.7 | 2.0, from 0.5 to 9.5 | +9 to +138% |

The changes in the last column are against today's grade for the nudges, and
against today's weight score for the last two.

- **The worry is right.** Grade × weight distorts by up to five times either
  way and ranked worst.
- **A careful nudge does no harm to the balance, but doesn't help.** It ranks
  listings 7 points worse than the weights alone, and it hides what tells
  builds apart: skill levels, the only weighted premium, get × 1.00 in all.
- **The most lopsided of all is the weight score as it is**: a good modifier
  the link leaves out counts nothing. Filling the gaps is the answer to that.
- **The gain is small and unproven.** On ring sales its interval is -4.1 to
  +5.9 points. With the ring build's own weights set, it adds 0.2.

## Consequences that settled it

- One grade is stored per item and read by inventory filters, summary buckets,
  charts and the price-slip check. It can't hold four builds' answers.
- Weights in the grade would make every edit of one a reason to regrade.
- Estimates in the score would be needed on every rival too, or the user's own
  items look too good; editing the wish list would then move prices.

## What would change the answer

- At least 40 glove sales from 3 batches, with gap-filling a point better on
  batches it hasn't seen (`worth/fit.ts` asks the same of fitted weights).
- Own sales showing that a point of grade without a weight sells for something:
  the interval has to clear zero, which looks like 125 sales or more. There
  are 24.
- Until then a modifier that matters gets a weight of its own: click its
  points on the item.

## Limits

Captured pages hold the cheapest items over a score, so they flatter the
weights. Recent asks were partly set from the weight score, so sales do too.
Glove figures use the "Evasion ->" build's wish list and weights.

Built in 1.25.0: `src/features/worth/estimate.ts`. Half of what the grade
suggests is claimed; that half is a judgement (listings fit more, ring sales
less).
