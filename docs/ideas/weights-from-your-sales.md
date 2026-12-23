---
title: Weights from your own sales
created: 2026-12-23 01:40 CST
status: idea, the arithmetic tried on the Arc mana rings
source: a voice note after scoring a mana ring with weights from one Infernalist (no rarity, no resistances)
builds-on: docs/prds/2026-12-23/competition-and-modifier-worth.md
---

# Weights from your own sales

A planner's weights say what helps **one character**. One at its resistance cap gets 0 for resistance; no
character gets anything for rarity, which is neither damage nor defence. Buyers pay for both. What they pay is in
the sales already recorded.

## Tried on 209 sold Arc mana rings (2026-09 to 2026-12-23)

Price rises by a **multiple** per point of a modifier, so the logarithm of the price is a weighted sum, which
is what the trade site can search by. Fitted on the 142 rings with 100+ mana and increased maximum mana:

| Modifier | Weight per 1 | A usual roll | Multiplies the price by (90% range) |
|---|---|---|---|
| Increased maximum mana | 65 | 5% | 26 (11 to 54) |
| Elemental resistance, total | 3 | 68% | 8 (5.6 to 12) |
| Cast speed | 7.7 | 19% | 4.3 (3 to 6.9) |
| Chaos resistance | 6.7 | 15% | 2.7 (2.1 to 3.4) |
| Mana regeneration | 1.1 | 63% | 2 (1.4 to 3.3) |
| Maximum life | 0.7 | 88 | 1.9 (1.05 to 3.6) |
| Intelligence | 2.2 | 27 | 1.8 (1.3 to 2.7) |
| **Rarity** | 1.7 | 16% | **1.3 (0.9 to 1.8)** |
| Flat mana | 1.2 | 171 | 8 (0.8 to 83): all of these have it, so its share is unclear |

Rarity may matter more on the best rings: see [Pricing, v2](pricing-v2.md), which also tests combinations and T1 rolls.

Fire, cold and lightning resistance are worth the same (3.2, 3.0, 2.9).

- **It ranks prices better than the grade.** On rings held out of the fit, over the 75 of this league with
  the core modifiers: rank correlation 0.73, the grade 0.51. The typical miss is still a factor of 1.8.
- **Score against price, this league's 98 sales** (these weights saw them, so this flatters):
  600s 0.4 div, 700s 1.8, 800s 3, 900s 4, 1000 and up 8 (4 to 50).
- **Viper Turn** (asked 75, then 20) scores 1095. The fit says about 14 div (9 to 25); a near twin sold for 10
  two days before the backup.

[The nine weights as a trade search](https://www.pathofexile.com/trade2/search/poe2/Conquerors%20of%20Wraeclast/H4sIAAAAAAAACpWS4WrDIBSF3-X-DkGNidFXGSU4e9cKmWZqtpXiuw_XwlIwG_OPV7zf8Vw5V4hJpzWCuoJfkvUOFEQ0a9DPM0Juvu8jqKcrpMuCoOAD7emcoIF3Pa9YwFfrQElCcgMvdk4Ybv32CArwc5mtsaktOhMTfByGfqB8y98V1dDn3FQ5SnpCSc-7Kkdb9gMuEdejb2_blHzS84QzvqIrVcBoY9LOYE2o-13GnLWPf0gMrdgbgo2S0pEzOdZAsQ92kgo-SspZffp9kI09p5LQGse2v_bIieJUSFI1Slu6_56UHReEdzWQFKOHgt6TpN0R_hOZfMiHTf9NZ9qcN6XRCU8-XB6CrY3BGH24tMG6U0l30MGmxybn3ers24qQy_oCvRGKeCIDAAA),
at 900 and up. Pasted into a build's Weights, items score by it. Not yet opened on the site.

Weak spots: only what sold is in it, at the user's own prices, so habits (a flat 10 div) are too; the league's
prices moved while it was collected; it needs dozens of sales.

## Could be built

1. **Weights from sales** on a build of a craft with about 50 sales or more: the fit, the ranges shown, one
   click to use, refitted when asked. The app writes the search, about ten weights.
2. **A missing modifier, for crafts without sales.** A line worth 0 gets the class picker the grade has. Premium,
   good or filler sets its weight so that a top roll is worth what the build's strongest, middling or weakest
   modifiers' top rolls are. The app adds it to its own searches; the pasted link isn't touched.
3. **The site's limit on modifiers.** The app drops from its searches what can't roll on the item, then what is
   worth least. A Solved Exile gloves link spends 24 places, and most of them can't move a price.
4. Later: the same fit over collected trade pages. Asks aren't sales, so it needs unsold time in it.
