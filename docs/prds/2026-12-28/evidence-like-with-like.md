---
title: Evidence compares like with like — and what batch 16 and the gloves taught
created: 2026-12-28 17:25 CST
status: implemented (1.21.0)
source: a voice note after the holidays; the 2026-12-28 22:47 backup (26 of 30 rings sold, exact times)
builds-on: docs/prds/2026-12-23/what-the-extras-are-worth.md, docs/ideas/pricing-high-value-items.md
---

# Evidence compares like with like

"Your sales" offered to raise increased fire damage from 1.48 to 6.7. It was wrong, and it was one click away.

## What was asked, what was built

| Asked | Answer or change |
|---|---|
| Should fire damage go to 6.7? | No. Seven rings, one of them the 50 div one; five had no flat mana. Evidence is now judged among items with one of the build's pairs, once 20 have it, and must hold without its most telling item |
| Where does the meetthemarket.gg data go? | Its column is named after it (was "On dear items"); the tip and the toast say it changes no score |
| Which weights to change? | Below. The user's to set |
| Did anything sell too fast? | Below |
| What to do with 23 pairs of gloves? | Below |

## Batch 16: 30 rings, 14.5 div in, 144.4 out

24 of the 26 sold rings had a suggestion. The median sale was at the suggestion; the typical miss 1.2 times. Prices were typed after seeing it, so it is not
an independent test. Half sold within 13 hours, 10 within 8, two within one: Oblivion Band (8 div, probably cheap) and Vengeance Hold (30 chaos).

Suggestions were far off for rings without both manas that had four must-haves by hand: Kraken Knuckle 13 div and Vortex Knuckle 2 div, both unsold after five
days. Without the added ones the app had said at most 0.08.

## Weights, tested

Rank correlation of score with sale price, on rings with both manas:

| Weights | Batches 2 to 15 (75) | Batch 16 (23) | Last league (67) | Typical miss, batch 16 re-priced |
|---|---|---|---|---|
| As they are | 0.65 | 0.83 | 0.77 | 1.17 times |
| Regeneration 0.5, cast speed implicit 1, strength and dexterity 0.5 | 0.73 | 0.88 | 0.83 | 1.21 |
| The same with regeneration 0.8 and intelligence 1.4 | 0.74 | 0.90 | 0.83 | 1.38 |
| Fire damage 6.7 alone | 0.65 | 0.72 | 0.77 | not run |

The second row is the proposal. These weights were chosen looking at the same sales, so the gain is flattered. Re-pricing used pages fetched with the old weights.

## The essence takes the flat mana

Every base bought had it. With prefixes full, the Perfect Essence removes one of three at random: 36 of this league's 128 rings lost it. Those sold for 0.65 div on
average, the others for 4.8.

To try on half a batch: keep a prefix open (Omen of Dextral Exaltation), fill the suffixes, then the essence with Omen of Dextral Crystallisation (0.30 div),
which takes a suffix instead, then exalt again. Simulated from the user's own rolls: about a fifth more per ring before the omens. Uncertain: a bought
suffix is lost a third of the time.

## The gloves

- The weights on the Evasion build rank the 13 sold pairs at 0.85. The unsold score 108 at most; the two sold for 3 div scored 128 and 162.
- A hide cycle costs 0.68 div now (0.46 to 0.53 then). Break-even is about 1 hit in 32; measured 1 in 156, at best 1 in 28.
- Chaos: 7 hits in 1,511, about 10.6 div each at today's price, before finishing; a hit was worth about 15.
- The plan hit 2 of 24, not the 22% simulated.

## Not built

- **Weights fitted in the app** from own sales. Built in 1.22.0 ([weights-from-own-sales](weights-from-own-sales.md)).
- **Price cuts made on the site** aren't recorded here, so "how long at this price" is unknown for 17 of the 26 sales.
