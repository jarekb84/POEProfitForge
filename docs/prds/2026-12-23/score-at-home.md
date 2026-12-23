---
title: Score at home — own weights, evidence, captured listings, browser scripts
created: 2026-12-23 11:00 CST
status: implemented (1.17.0)
source: voice notes the morning after pricing v2, with screenshots and markup from meetthemarket.gg and poe.ninja
builds-on: docs/ideas/pricing-v2.md, docs/prds/2026-12-23/competition-and-modifier-worth.md
---

# Score at home

The trade site fetches candidates; Profit Forge judges them. An item's score for a build is no longer the site's sum
but ours: the link's weights, corrected and added to by hand, with pairs that count for more together.

## What was asked, what was built

| Asked | Built |
|---|---|
| Score listings the way our item is scored; a "virtual sum" | `judge` beside `siteScore`. Every imported listing gets both; the plot, "as good or better" and the suggestion use ours |
| Weights the trade link has no room for | "What modifiers are worth" on the Modifiers tab: any modifier, by weight or by what a top roll should come to |
| Combinations worth more than their parts | "Better together": two modifiers whose points count 1.5 times (or any number) when both are there |
| Refine weights from data, without asking Claude each time | **Asks** and **Your sales**: what items with a modifier go for against what their score says, faint when it could be chance, one click to take the weight it points to |
| Which modifier is the jackpot | meetthemarket.gg script: a badge per row, sort by it, copy it. **On dear items** in the table |
| What people of this build wear | poe.ninja script: Copy on each list. **Worn by** in the table; never sets a weight |
| Attack, spell or minion | Letters per modifier, guessed and corrected once for every craft (in place of Notes), and a choice per build that sets the rest aside |
| A script that needn't be pasted each time | Userscripts, installed from Settings. Copy script is gone from items; Paste results stays |
| See why a listing scores high; sort by score, cap by price | A table beside the plot, on items and on the Builds tab; a row opens into its points |
| The Builds tab as the place to see what was captured | "Captured listings": day, 3 days, week, all; own sales in green; a page can be taken back |
| "Still profitable?" without hand-kept searches | Score bands (5 or 10, round numbers) under the old searches, against the same cost |
| Reuse a fresh search for the next items | Any page up to 12 hours old (2 for items over 20 div) prices every item it covers |
| Keep what is there working | Old searches, grades and classes are unchanged. No schema change |

## Decisions

- **Pages are the only source.** The price ladder on the build is no longer written or read; old readings stay in the data, and
  each has its page kept.
- **How far a page can be trusted.** Sorted by price and cut off at 15 div, it says nothing about 16. With fewer than three as
  good under that, there is no suggestion, and the line says how many there were.
- **A listing is gone** when a newer page of the same search should show it and doesn't, so a bargain that sold stops holding the price down.
- **Another search's page** (the rarity test, a price cap sorted by sum) is scored and compared, but never prices an item alone.
- **Implicits** count only where the link weighs them, and have a line of their own.
- **A pair multiplies its two modifiers' points**, not the whole item's: a poor roll of both stays poor.
- **How premium:** dear items with it over how many its commonness explains, one added to each so that 2 of 4 items doesn't lead the
  list. The script and `features/worth/premium.ts` work out the same number.
- **Sure** means 2.5 standard errors. A table of twenty modifiers has one at 2 by luck.

## Checked on the 2026-12-23 backup

- Gloves, 165 listings: rarity asks 1.21 times its score, deflection 1.24, critical damage 0.89. All three only just clear the bar.
- Rings, 98 sales: only the cast-speed implicit clears it (0.27 times). Chaos at 1.62 points the way the fit in pricing v2 did, but one
  modifier at a time is a blunter tool than fitting all of them together.
- Viper Turn, last night's page: the planner's weights still say 6 div. With the weights fitted to sales, only one of the 20 is as good,
  so the app doesn't price it from that page.

## Not built

- **Weights fitted to sales** (step 2 of pricing v2): better than one modifier at a time. Worth it once the ring batch gives sales the fit hasn't seen.
- **Finding pairs by itself.** Twenty modifiers make 190 pairs; 200 listings would "find" several by luck. A pair you suspect can be tested.
- **Own weights in the site's search.** The check still asks by the link's sum. For rings, paste the nine-weight link instead.
- **A bonus for rarity on great items only.** Waits for the rarity test.
- **Filling the wish list's Build % from poe.ninja.** It would change grades.
- **Weights in place of grades.** Waits for weights to prove themselves.
- **AGENTS.md and docs/security.md** still describe the console script and the price ladder.
