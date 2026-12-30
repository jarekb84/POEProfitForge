---
title: Compare rivals by every modifier, not only the weighted ones
created: 2026-12-30T23:55
status: parked 2026-12-30 (no option is clearly better; nothing built)
builds-on: ideas/grade-and-weight.md
---

# Compare rivals by every modifier, not only the weighted ones

**Parked.** Pricing stays by weights and must-haves. The user, after the
options below: there is no compelling reason to call one approach clearly
better. Look again when something under "When to look again" happens.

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

## The user's thoughts (2026-12-30)

- **Weights and grades measure different things.** Weights are calculated (Path of Building), for one build, and limited to about
  25. Grades cover everything and can multiply, but rest on judgement. Mixing them compares apples with oranges.
- **Weights typed by hand feel wrong as a general answer.** Fine for a special case (item rarity, movement speed on boots), but
  they put a gut feeling among numbers that have a basis. The same goes for turning grades into weights.
- **More weights make the search a problem.** They also go into the trade search, which has failed on too many once or twice and had to be cut by hand.
  Something would have to choose which go in.
- **A link is a choice already:** for damage or for survival, and then the top 25 of that.
- **Combinations are what a sum can't say.** Two modifiers worth 25 each alone can be worth 100 together. An "and" on the
  site stands in for it, but removes every item without the pair, and such an item can still be very good.
- **Where it would help most: too few results.** With ten rivals, dropping a must-have and ranking 20 to 40 by something richer than a
  sum could say more than the ten.
- **How do buyers search?** Probably by picking the modifiers they want, in the game or on the site, then judging the rest by
  eye within a budget. Weighted searches are an advanced thing; price checkers don't seem to use them. If so, an item competes with those that share its
  key modifiers, and must-haves matter more than any score.

The user was hoping weights would replace the grade. The limit and the missing combinations are why both are still here.

## What the app already does about these

- **Pairs multiply in the app.** "Better together" on the Modifiers tab makes a pair's points count, say, 1.5 times, on the item and on every
  listing. When both are must-haves the search says so too. The ring's build has one; the glove builds have none.
- **Which weights go in the search** isn't decided well: the link's all go in, then own weights in the order they were added, up to 30 with the
  must-haves. By weight × top roll would keep the ones that matter. A small fix whatever is decided here.
- **Must-haves are how buyers are thought to search**, and the evidence leans that way: of 31 rings checked more than once, the narrowest search priced higher
  than the widest on 29. Under 50 matches, though, rings sold for less than suggested (seven rings).

## Another way in, not looked at yet

Must-haves that needn't all be there: "at least 3 of these 5", which the trade site can ask (its "count" group). It is close to how a buyer
chooses, brings in the good item that lacks one, and needs no grade. Rivals would then be ranked by the weights and pairs as now.

## When to look again

- A price check often leaves fewer than 20 rivals, and dropping a must-have makes the price worse.
- 40 glove sales from 3 batches: then the options can be tried on what things sold for.
- A build's link leaves out something that visibly sells its items.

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
