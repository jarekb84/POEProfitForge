---
title: Compare rivals by every modifier, not only the weighted ones
created: 2026-12-30T23:55
status: open (the user decides; nothing built)
builds-on: ideas/grade-and-weight.md
---

# Compare rivals by every modifier, not only the weighted ones

The user believed pasted listings were graded and compared with their item by
grade. They aren't. This page holds the facts, the options and the plan, so
the work can start from here.

## How it works today (1.25.1)

1. The trade site narrows: weights (25 to 30 modifiers at most) and must-haves.
2. The app scores each pasted listing and the user's item again by the same
   weights (`offers.ts` → `judge` in `score.ts`). The grade takes no part.
3. As good = our score or better, with every must-have (`asGood`). The price
   is a tenth under the third-cheapest of those.

**Step 2 isn't limited to 25.** Own weights (`build.worth.mods`, typed by
clicking a modifier's points) count on the item and on every listing; past 30
they are only left out of the site's search (`MOST` in `check.ts`).

## The user's point

A modifier the link lacks counts 0, the same as rubbish. Chaos resistance on
an attack glove is worth less, not nothing; reduced attribute requirements is
worth nothing.

## What speaks against the grade itself

- It ranks worse: glove listings 77.3 against 85.7 for the weights (interval of the
  difference -12.2 to -4.7), rings about level (79.8 and 80.1). `grade-and-weight.md`.
- It can't tell them apart either, as the lists are. On the craft's list, which
  the three projectile builds use: reduced attribute requirements 10 points,
  life per kill 10, chaos resistance 12, fire resistance 17. 16 of its 22
  fillers have no build %, so all are worth the same 10.
- One grade for all builds.

## Options

| | For | Against |
|---|---|---|
| A. As now, own weights for what matters | Works today, in the right units, on both sides, moves the price | A number to type per modifier and build |
| B. Weights, gaps filled from the grade, on the item **and** every listing | No typing; ranked listings 1.4 to 3.5 points better | Only as good as the wish list; no gain shown on sales; editing the list moves prices |
| C. The grade alone | One number everywhere | Ranks worse, blind to builds |

What B would change, on the captured listings (2026-12-30; they were found by
weight, so this is a low estimate): 1 to 2% of the rivals of 23 unsold gloves, 0.5%
for 48 rings with own weights, 8% for rings by the link alone. The site's
weight floor would hide 0.5% of the rivals B counts on gloves, 5% on rings by the link alone.

## If B is built

1. First sort the wish lists: rubbish to trash, a build % (poe.ninja) on the
   rest, and the 44-row "Evasion ->" list onto the projectile builds.
2. The estimate as part of `judge` behind a switch on the build, off at first:
   `worth/estimate.ts` has the formula (half the grade's credit × points per
   grade point). Listings need a grade: their tiers are on the page; `scale`
   must carry the wish list, or `score.ts` stays pure with a ref → points map.
3. The same on every listing, never on the item alone.
4. The search asks for a lower sum, so no rival by the full score is left out;
   `siteScore`, `gapOf` and `wouldShow` stay by the site's weights.
5. Keep which score a price came from in `PriceBasis`, so the two can be
   compared on sales. Backtest again at 40 glove sales from 3 batches.

A smaller step between A and B: a button that turns the ≈ estimates of a build
into own weights, once, to correct by hand.
