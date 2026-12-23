---
title: What beats an item — whole trade pages, a plot, and each modifier's worth
created: 2026-12-23 00:10 CST
status: shipped in 1.15.0; the buttons on the item in 1.16.0
source: a voice note after repricing Fate Talons with the weighted search (asked 150, then 60 div; pairs scoring as well from 12)
builds-on: docs/prds/2026-12-22/weighted-pricing.md
---

# What beats an item

## Asked and built

| Asked | Built | Where |
|---|---|---|
| The drag dots look wrong; show them only while editing | At rest there are none. A build's pencil swaps each link for a grip of the same size; the link stays left, beside what it describes. A design agent reviewed it and found the grip pushing the link 8 px off centre | `TierRow.tsx`, `BuildRow.tsx` |
| The weights per modifier, in the result and the history | Points per line and the sum, from the build's current weights, in place of the grade. **Grade** brings the grade and its tagging back. Never stored; sold items keep the grade they sold with | `pricing/points.ts`, `ItemDossier.tsx` |
| Weights aren't about Solved Exile | Worded as a weighted trade search, whatever made it | `WeightsRow.tsx` |
| Must-have: off-putting name, unclear use; remove it | Removed. Conditions use the game's wording | `conditions.ts` |
| Colours instead of "(fractured)", "(desecrated)" | Gold, green, and pale for crafted; the word on hover | `ItemView.tsx`, `tokens.css` |
| A script that copies the page's results | **Copy page script** under a build's Weights | `pricing/page-script.js`, `domain/item-text/trade-page.ts` |
| Keep more than the third price; maybe a scatter plot | Every listing is kept. "10 of 15 seen score 255 or more for less than your 150", and a plot: score, price, fainter with age, modifiers on hover | `market.repo.ts`, `compete.ts`, `MarketPlot.tsx` |
| Compare with pairs of about 75% of the base stats | Checks ask for that by default; a switch on the build turns it off | `pricing/defences.ts` |

Found on the way: the site now writes "Showing 100 results (2287 matched)", which 1.14 didn't read, so part
of a page could pass for all of it; and "Fractured Item" was stored as a modifier.

## Decisions

- **The script.** The 2026-12-22 round left it out because GGG's terms bar data-extraction tools. The user, told so,
  asked for it. It stays as small as it can be: run by hand, reads what is already on the page, sends and clicks
  nothing, leaves out sellers' names. Neither the app nor an agent runs it. Copied text remains the alternative.
- **Still the third-cheapest, a tenth under**, but only of listings that compete (score and defences).
  A page sorted by sum adds to the plot and gives no price.
- **Weights replace the grade on screen, not in the data.** Lists, filters and the summary still use the grade.
  Replacing it for good waits for the sales comparison below.

## What the weights say about Fate Talons

- One projectile level is 105 points, so a +2 pair starts at 210. The three flat damages together are 102.
  A +2 pair with a junk rest (Plague Paw: 210 + 33.7 projectile speed + 6.7 life = 250.4) therefore ties a +1
  pair with three good flats and attack speed (255).
- Solved Exile's "21% for +2, 4% for projectile damage" agrees with the link: 210 points against 40, which
  is a 26% roll at 1.53.
- The user saw 8 to 12 div as the floor over all pairs, 19 among +1 pairs only.

## After a first evening with it (1.16.0)

- **Copy script** and **Paste results** sit beside Check on the item; the third-price box is gone.
- The plot names its score axis.
- Fixed: item rarity scored 0 whatever its weight, read as a map modifier with the same wording.
- Weights that miss what buyers want: [Weights from your own sales](../../ideas/weights-from-your-sales.md).

## Open

- After about 20 sales: do suggestions beat guesses, and do +2 pairs with a junk rest sell at what they ask?
  If they don't, a level's weight is too high for real buyers.
- A ring or amulet with catalysts, checked against the site's sum.
