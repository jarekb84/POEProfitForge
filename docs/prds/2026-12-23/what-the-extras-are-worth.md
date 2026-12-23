---
title: What the extras are worth — few rivals, near misses, and a row that fits
created: 2026-12-23 14:20 CST
status: implemented (1.19.0)
source: a voice note while pricing the next 10 of 30 mana rings, with 6 screenshots; the 2026-12-23 20:09 backup
builds-on: docs/prds/2026-12-23/pairs-price-pairs.md
---

# What the extras are worth

Pricing with must-haves is "looking better", and raised the next question: with regeneration, intelligence or cast speed required, the suggestion
jumps from 3 div to 13 or 30. Which of them do buyers pay for?

## What was asked, what was built

| Asked | Built |
|---|---|
| The sale cells run out of the row, off their icons | The craft's name in the row gives way; the cells never move |
| Drop the item level from the row | On the name's hover |
| Smaller pills, or drop the T1/T2 one | Dropped everywhere it was in a row. The other two then fit at their size |
| Minimums a fifth lower, not for small rolls like % mana | Already so once chosen, but an unchosen one showed the full roll. It now shows what choosing it asks for |
| 13 div feels high (Eagle Nail) | The line says what the price is **without the ones you added**, and how many **a little weaker** ones ask, from what |
| 30 div for three results (Sorrow Band) | When a page shows all there is, and it is few, the first quarter of them sets the price, not the third |
| Is all of the plot one market? | Plot and table show those with the must-haves; "All" brings back the rest |
| Track how long things take to sell | "in 45m" beside a sale |

## Why 13 and not 4

The overlay's search asked for the same least of each modifier and no score. The rings at 3 and 4 div meet every minimum and are weaker overall;
the app counted only those scoring as much or more. Both are true, so both are shown.

## What the modifiers were worth, by own sales

143 sold rings with 130 mana and 4% or more, both leagues, all modifiers at once. Times the price, with the likely range.

| Modifier | Worth | Sure? |
|---|---|---|
| Each 1% of maximum mana | 2.1 times (1.7 to 2.6) | Yes |
| 10% elemental resistance | 1.3 (1.2 to 1.4) | Yes |
| 10% chaos resistance | 1.8 (1.3 to 2.4) | Yes |
| Cast speed, the suffix | 4.5 (2.7 to 7.7); this league alone 1.9 (1.1 to 3.4) | Yes that it counts, not how much |
| Life | 2.3 (1.2 to 4.3), 14 rings | Likely |
| Lightning damage | 3.4 (1.3 to 9.4), 5 rings | Too few |
| Mana regeneration | 1.5 (0.9 to 2.5), 39 rings | Not shown |
| Intelligence | 1.6 (0.9 to 2.8), 23 rings | Not shown |
| Cold damage | 1.8 (0.8 to 4.1), 8 rings | Not shown |
| Rarity | 1.0 (0.6 to 1.8), 23 rings | Not shown |
| Cast speed, the implicit | 1.1 (0.6 to 2.0), 15 rings | Not shown |

This replaces what pairs-price-pairs.md says of regeneration: next to the score alone it looked like nothing, because the score itself was off.

**The link's weights are off for these rings**: 1% of maximum mana counts like 3% of resistance and sold like 25%. Weights of 20 for maximum mana, 3 for chaos and 4 for cast speed
follow last league's 67 sales, and rank this league's 76 better than today's: 0.64 against 0.52 (the gain is 0.03 to 0.19). With them, Eagle Nail's
suggestion is 9 div; 10 was asked by feel.

## How long sales took

78 sales this league that had an asking price: half within 11 hours.

| Sold within | Sales | Sold for, of the first ask |
|---|---|---|
| 4 hours | 30 | all of it |
| 4 to 24 hours | 24 | 82% |
| 1 to 3 days | 15 | 27% |
| Longer | 9 | 34% |

A sale's time is when it was recorded, so it is at most that long.

## Not built

- **The three weights**: the user's to set (click a modifier's points).
- **Weights fitted in the app** from own sales, with ranges, to accept one by one. The numbers above are what it would show.
- **Quick-sale marks**: still "a quarter of the craft's usual time", so 45 minutes is marked, though it is a good price by this note.
- **AGENTS.md and docs/security.md** still describe the console script and the price ladder.
