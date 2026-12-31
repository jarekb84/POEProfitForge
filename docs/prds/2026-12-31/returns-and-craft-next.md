---
title: Returns — profit per item, per hour and how soon, and what to craft next
created: 2026-12-31 13:15 CST
status: implemented (1.26.0)
source: a voice note with a screenshot of the summary; the backup of 2026-12-30 21:32; a design sub-agent's report
builds-on: docs/prds/2026-12-17/pricing-flow-price-check-and-time-spent.md
---

# Returns, and what to craft next

The summary said how much a craft made and, further down, how long it took. Not what an hour of it is worth, how soon the money is
back, or whether another batch makes sense today.

## What was asked, what was built

| Asked | Built |
|---|---|
| Average profit per item; is average, median or P90 the right one? | All three, side by side in **Returns**: An item (average), Usual (median), A hit (P90). See below |
| Profit per minute spent crafting | An hour: profit over worked time (buying, crafting, pricing) |
| Profit per hour, 12 hours, day, week from listing to sale | Four narrow columns: profit in hand per item 12 hours, 1, 3 and 7 days after listing |
| Per item on "Profit by" too | A Per sale column; the opened row adds the usual sale, a good one and how many paid |
| By batch, not only variant or craft | Returns by variant, craft or batch |
| A cue for which craft to do next, from unsold stock, projection, turnaround, profit per time | **Craft next**, three lines on the first view, each with its reason |
| Too busy; maybe tabs; "worth a second look" isn't used | The summary has four views: Profit, Returns, Second look, Restock. The four marks are one count on a tab |

## The figures

**Which one answers "what do I make per item"?** The average: only it multiplies up to a batch or an hour. The others say how far to
trust it. Boots · Rare Base Cleanup makes 4.7 an item and nothing usually: one sale of 98 made 77% of it. P90 isn't "nine in ten make
at least this" (that is P10): one sale in ten makes *more*.

**Unsold stock** counts at the low end of its asking price (Settings → Projections, 50%). On 14 batches that had since sold out,
estimating the final profit per item a day after the last listing:

| Unsold items count as | Average error (div) | Leaning |
|---|---|---|
| cost only | 0.72 | 0.72 too low |
| left out | 0.86 | 0.32 too high |
| 50% of the asking price | 0.49 | 0.02 too high |
| 80% of the asking price | 0.92 | 0.47 too high |

A batch counts, with all its cost and work, from its first price or sale.

**Why not profit per hour, half day, day and week?** Of one rate they are the same number multiplied. What was in hand by then is
four different ones, and shows turnover: the essence rings have 1.5 an item after 12 hours and 3.1 after a week, with their cost
already out. Each sale is shared among the items listed at least as long as it took, so a young batch doesn't pull the later days down.

## Craft next: the rule

One verdict per variant from its last three batches; the first that fits:

1. **being made**: the newest batch has no prices yet.
2. **early**: under 5 sales, unless a whole batch has sold.
3. **not paying**: no profit once its single best sale is taken out.
4. **still selling**: the stock would still make over half an average batch at the low end. What a week hasn't sold no longer counts.
5. **ready**: the rest, most profit per hour first.

The best craft still selling always keeps a line. No score: each line gives the figures it rests on.

Found on real data: the first version set "stale" stock aside, but stale starts at about a day and a half for the rings, so 26 unsold rings with 126 div to
come read as "ready". A week replaced it. And the middle batch can lose money in a craft that pays, so the rule compares with the average.

## Structure: what was weighed

Columns on both tables (the answer split in two, no room), one table with column sets (a click to see half of it), tabs down the
empty left margin (it exists only on a wide window, and stands beside the rail), a verdict panel alone (no figures to check it by).
Views in the title row won: the same at every width, an address each, and the page got shorter.

## Not done, or unsure

- "Over half a batch" fits the user's example (100 div left, wait; 20–30, go) and has no backtest. Look again after ten more batches.
- The 50% was tested on batches of mostly cheap items. For 50-div items it is the softest figure here.
- An hour leaves out research and breaks over 20 minutes.
- Market depth: nothing knows how many buyers a strength ring has. "Still selling" is the only brake.
- P25, P75, profit per item and day on the market, a combined score: each adds a number and no decision.
