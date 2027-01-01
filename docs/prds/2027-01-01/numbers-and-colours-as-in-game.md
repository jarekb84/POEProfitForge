---
title: Numbers and modifier colours as in-game
created: 2027-01-01 11:20 CST
status: implemented (1.26.1)
source: a voice note with a screenshot of one Mnemonic Ring in-game and in the app
builds-on: docs/prds/2026-12-29/result-and-price.md
---

# Numbers and modifier colours as in-game

| Asked | Built |
|---|---|
| A must-have read 6.4559999999999995+ | 6.45+, as the game shows it |
| The fractured colour is too orange | `#a29160`, read off the screenshot's text |
| The desecrated colour is turquoise, the game's is a faint green | `#9bb347`. The game prints the line in plain blue on an olive band (hue 71–74), so the text wears the band's hue, lightened to read |
| Crafted is right | Unchanged |

## Cut off, not rounded

The same ring showed +214 mana in-game and +215 in the app: 179 × 1.2 is 214.8. Under a catalyst the game cuts off. Of the mana values on 261 copied trade pages, 86 listings had 213 and one 215; 203 and 209, which rounding gives, never appear.

`scaleRoll` (`domain/item-text/types.ts`) is now the one rule, for what is shown and for what is scored and searched. A score under a catalyst can drop by about a point for each modifier it scales. Pages already captured keep pricing their item: one that asked a little more than the comparison does is accepted when the item has it (`coverage.ts`).
