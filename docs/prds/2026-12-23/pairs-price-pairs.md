---
title: Pairs price pairs — must-haves, checks in our own score, weights set on the item
created: 2026-12-23 13:30 CST
status: implemented (1.18.0)
source: a voice note while pricing the first 10 of 30 mana rings, with 8 screenshots; the 2026-12-23 18:59 backup
builds-on: docs/prds/2026-12-23/score-at-home.md, docs/ideas/pricing-v2.md
---

# Pairs price pairs

Rings priced by hand against the app's suggestions. The app was far too low on the good ones, and the note says why:
"if my item has both, that should be what they're compared against."

## What was wrong

| Seen | Cause |
|---|---|
| 22 chaos suggested for a 3 div ring (Phoenix Spiral) | A ring reaches the same score with weaker mana and more of the rest. Those ask 1 div, and three of them set the price |
| "Check 560+" on a ring scoring 707 | The site's sum can't count a pair, so the link asked for 567 rounded down, in the site's scale, beside a score in ours |
| "No price near this score yet" beside a plot full of dots | Pages counted only for the exact weights they were made with. Pasting a new weights link at 12:46 set aside every page before it |
| The same ring twice in the listings | Told apart by the site's sum, which changes with the weights |
| Every search edited by hand on the site | The app asked for the score alone |

## What was asked, what was built

| Asked | Built |
|---|---|
| Compare a ring that has both with rings that have both | **Must also have**: a pair under "Better together" is required of every listing, near the item's own rolls. Any other modifier joins by a click, and prices follow at once from what is captured |
| The query should include that | Check asks the site for the same must-haves |
| Why 400+ and not 540+? | The pair's extra rides on the search's weights, so the site's sum is our score: a 707 ring checks 700+ |
| Why no price, with all that data? | A page keeps its own search and answers by it, whatever happens to the weights. When none can price the item, the line says why, and the most it could be by what is captured |
| (not asked) a search narrowed on the site | Its extra modifiers become must-haves of the item, when the item has them |
| Add a missing modifier from the item | Click its points in the result, type a weight. What listings and own sales say about it is beside the field |
| The score on the row | A pill beside the grade, while the item is unsold |
| Rapid clicks on a material as one entry | Clicks within a second of each other are one application, unless prices changed between them |
| Shift 5, Ctrl 10, both 50 | On the slot, and on its × to take back |
| Where does meetthemarket.gg data go? | It was there (Modifiers tab, Paste site data) and nothing said so; the panel does now |
| Check opened helmets for a ring | The check always uses the item's own kind |

## Decisions

- **Near** is four fifths of a big roll and all of a small one (under 10): 7% mana isn't 6%, +2 levels aren't +1. The hand-typed minimums were
  130 to 175 for rolls of 165 to 215, which is the same rule.
- **A page prices an item only if it leaves no rival out**: it started no higher and asked for nothing the comparison doesn't. A narrower page
  gives an upper bound, shown as "at most".
- **Must-haves raise the price** by leaving rivals out. Only the build's pairs are on by themselves; the hover says to pick what buyers search for.
- **Evidence leaves out what a search asked for.** With regeneration required by hand on some searches, "Asks" said it was worth 1.85 times, and sure of
  it. The cheapest of the few that have a thing are dearer than the cheapest of all. Without those pages: 0.70 times on 9 listings, which is chance.
- **Pages from before 1.18** are read by what was kept of their search, if made with today's weights.
- No schema change: a page's search and an item's must-haves are new optional fields.

## The six rings with a price, before and after

In divines, "now" from the pages in the 18:59 backup. The other four finished rings have no flat mana and no asking price yet.

| Ring | Suggested when priced | Now | Asked |
|---|---|---|---|
| Oblivion Band (204 and 7%) | 7 | 7 | 8 |
| Onslaught Nail (203 and 7%) | nothing | 2.5 | 5 |
| Phoenix Spiral (215 and 7%) | 0.9 | 2.5 | 3 |
| Vengeance Hold (165 and 4%) | 0.55 | at most 1 | 1.2 |
| Carrion Coil (169 and 4%) | 1 | at most 0.6 | 1.6 |
| Damnation Eye (168 and 4%) | 0.35 | at most 0.4 | 2 |

Pairs fix the 7% rings. On the 4% rings app and user still disagree, and their sales will say who is right.

## Not built

- **Weights fitted to sales** (pricing v2, step 2): after this batch has sold.
- **A default for how long a listing sat.** The hours are in the plot and the table; a cheap one three days old says more than one from five minutes ago.
- **Weights from meetthemarket.gg or "On dear items" added by themselves.** They stay evidence beside the field.
- **AGENTS.md and docs/security.md** still describe the console script and the price ladder.
