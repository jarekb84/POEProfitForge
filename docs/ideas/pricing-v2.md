---
title: Pricing, v2 — let the site fetch, let Profit Forge judge
created: 2026-12-23 02:30 CST
status: idea — proposed order at the end, nothing here is built
source: a late voice note on the 25-modifier limit, missing weights and combinations; the 2026-12-23 07:41 backup (209 sold rings, 12 sold gloves, 8 trade pages)
builds-on: docs/ideas/weights-from-your-sales.md, docs/prds/2026-12-23/competition-and-modifier-worth.md
supersedes: the model in docs/ideas/pricing-high-value-items.md (its evidence and sources still stand)
---

# Pricing, v2

## The short version

**Your last idea is the answer.** The trade site doesn't have to judge items, only fetch them. Ask it for candidates
with a rough search, bring 30 to 60 into Profit Forge, and score them there, beside yours, with as many modifiers and
combinations as we like. The 25-modifier limit then stops mattering much, and so does a weight the site can't hold.

**A planner's weights fit your gloves, not your rings.** That is why tonight's ring prices felt wrong.

| How well it ranks what you sold for (1 = perfect) | Gloves with levels, 12 sales | Mana rings this league, 75 sales |
|---|---|---|
| Solved Exile weights | **0.82** | 0.48 |
| Your old grade | not compared | 0.51 |
| Weights fitted to your sales | too few sales | **0.73** |

On gloves people buy damage, which a planner measures. On rings they buy mana, resistances and rarity together, which
it mostly doesn't. Twelve sales is thin, so treat the gloves figure as a good sign, not proof.

## Your ring, judged both ways

You imported 20 rings, the cheapest of 122, asking 5 to 15 div. The planner's sum called all of them comparable, so the
app undercut the third-cheapest: 6 div. Scored with the weights from your sales, Viper Turn is 1095 and **only one of the 20
is better**:

| Score by your sales | Asking | |
|---|---|---|
| 1100 | 5 div | listed 9 minutes earlier: the kind that's gone in an hour |
| **1095** | **Viper Turn** | |
| 1071 | 13 div | 3 days |
| 1069 | 10 div | 16 hours |
| 1062 | 9 div | 7 hours |
| 1060 | 13 div | 5 days |
| 1012 | 7 div | the one that set your 6 div suggestion; plainly a worse ring |

Its real neighbours ask 9 to 13, and the 13s have sat for days. **10 div, your own instinct, is right.** Same page, same
import; only the judge changed.

## Your hunches, tested on the rings

| You said | Your sales say |
|---|---|
| Flat and percentage mana are worth far more together | **Yes, hugely.** Percentage without good flat mana: 0.02 div. Flat mana of 165 or more with 6% or more: 3 div, the top quarter 8 |
| The value isn't the sum of the parts | **Yes: parts multiply.** Treating each modifier as "times something" ranks prices at 0.84; adding up divines manages 0.72 |
| Chaos is worth 2 to 2.5 times elemental | **Yes: 2.3 times** (likely 1.8 to 2.8) |
| Fire, cold and lightning are worth the same | **Yes** |
| A T1 roll is worth more than its percentages | **Not shown.** 1.14 times at the same total, but anywhere from 0.9 to 1.5 fits |
| Rarity is premium once the rest is great | **Maybe.** 1.9 times on your better rings (1.0 to 3.0) against 1.2 on the weaker ones. Only ten good rings had it, so I was too quick to call it "not premium" |

**Multiplying is good news.** A weighted sum can carry it, if a point means a share of the price instead of damage. Two modifiers
worth three times each then make nine without a special rule. Weights fitted to your sales already work this way.

## "Two points of what?"

Don't pick a weight. Answer a question you do know: **how many times more is the item worth with a top roll of this?**

| A top roll makes it worth | Points for that roll | 19% rarity, per 1% | 45% resistance, per 1% |
|---|---|---|---|
| 1.2 times | 18 | 1 | 0.4 |
| 1.5 times | 41 | 2.1 | 0.9 |
| 2 times | 69 | 3.6 | 1.5 |
| 3 times | 110 | 5.8 | 2.4 |

These points are for weights fitted to sales. For your **gloves** link, going by the best sums each budget bought tonight, the
price doubles about every 50 points. So 1.5 times is about 30 points, or 1.5 per 1% of rarity. Your "call it 2" is close enough
to start with.

## Which modifiers go in the search?

Only the ones that decide **which market the item is in**, plus a rough sum:

- **Two or three must-haves**, as you already do: both manas on a ring, +2 on gloves. This is the combination rule, and the
  site handles it well.
- **Total resistances as one entry**, your idea. It frees two places.
- **The six to ten heaviest weights.** The rest barely move the order.
- Everything else is scored at home, on the imported listings.

No split into an attack search and a defence search: two half-prices don't make a whole one.

**What this can't fix:** an item the search never fetched isn't in the comparison. Must-haves chosen well are what keep that rare.

## A price cap or a sum cap?

**Cap the price, never the sum.** A sum cap hides the better, cheaper item, and that is exactly the one a buyer finds. Price-capped and
sorted by sum is how you shop, and it shows what your buyer sees. Tonight, for gloves:

| A buyer with | Best sum on offer | How deep it goes |
|---|---|---|
| 30 div | 334 | 30 pairs at 290 or more |
| 50 div | 357 | 40 pairs at 315 or more |
| 100 div | 418 | 50 pairs at 344 or more |

Fate Talons scores 255. For 30 div a buyer has thirty better pairs, so 60 was never going to work.

To *price*, sort by price instead. The cheapest that are as good as yours set the ceiling.

**"250 for 1 div, unsold for two days" is a clue, not a contradiction.** Either the weights overrate it, or buyers want something it
lacks. A cheap item that sits is the best evidence we have of a wrong weight. One listed minutes ago says nothing yet.

## The other ideas

- **A passive tree with no items.** It fixes resistances showing 0, but bends the rest: on a naked character flat damage looks
  enormous, and rarity is still 0. Better: keep the gear, take off the item in that slot, plus enough resistance elsewhere to drop
  below the cap. For rings, use your sales.
- **meetthemarket.gg** is best for a craft you have never sold. A modifier five times as common among expensive items as
  among ordinary ones is a premium one, and that ratio can become a starting weight. You would read off the top ten by hand; it
  blocks Anthropic's crawler.
- **Selling fast as the goal.** Good, and measurable: the app already keeps when you asked and when it sold. This league, your
  rings of 1 div or more took a median of 11 hours from craft to sale, and 12 of 62 went within two. Gone in 5 minutes means
  too cheap, 1 to 2 hours is right, past a day is too dear.
- **File size.** Not the pages: all eight take 0.3 MB of your 25. Items are 10 and price snapshots 7. About 7 more is
  just indentation in the backup, which is easy to drop.

## For the ring batch tomorrow, nothing new needed

1. Open the search in [Weights from your own sales](weights-from-your-sales.md) and check that it loads.
2. Add your must-haves on the site: flat mana 175 or more, increased maximum mana 6 or more. Copy the address.
3. Paste it into the ring build's **Weights**, then click those two minimums **on** under "Also ask for". Minimums start off.
4. Price as you did tonight. Where a suggestion feels wrong, go with your gut and leave the difference on record: the app keeps both.

A dozen of those show who was right. Note any that sell within five minutes.

## What I would build, in this order

1. **Score the imported listings at home.** Each build gets its own weights, separate from the search link: as many as you like, added
   from an item's 0-point line. The plot, "as good or better" and the suggestion use them. This alone turns tonight's 6 into about 10.
2. **Fill those weights from your sales** where a craft has about 50, showing how sure each one is. Below that, start from the planner
   and answer "how many times more?" for what it misses.
3. **Must-haves picked in the app**, by clicking a modifier, so the site search needn't be edited by hand. Not the old steps
   of +1 and +2: simply "must have at least this".
4. **Learn from time to sale:** show suggested, asked, sold and how long it took, per craft.

Step 1 is worth doing whatever tomorrow shows. Step 2 is worth it if the ring link prices better than tonight's did.

## How far to trust this

- The ring weights learned from prices **you** chose, so they carry your habits, round numbers included.
- A typical single ring is still off by nearly a factor of two. Good for "5, 10 or 20?", not for "9 or 11?".
- The 0.73 is on rings held back from the fit. The gloves figure used weights that never saw your sales, but there are only 12.
- On the one glove search you imported whole (61 pairs, 8 to 20 div), nothing predicted the asks well: not the sum, not every modifier
  fitted separately. Inside a band that narrow, asks are mostly noise.
