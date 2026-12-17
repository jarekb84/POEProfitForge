---
title: Which currency to buy in — the same material, priced per unit across chaos, exalts and divines
created: 2026-12-15 10:45 CST
status: superseded by docs/prds/2026-12-16/currency-exchange.md
builds-on: docs/prds/2026-12-15/toolbox-everywhere-expected-prices.md
---

# Which currency to buy in

From the 2026-12-15 voice note. The bulk exchange quotes one material at a
different ratio in each currency, and the cheapest route is often not the
obvious one. The user used to keep a small spreadsheet for this, and will
send a screenshot of it.

## The example

Buying Perfect Essence of the Mind, with 1 c = 6 ex at the time:

| Route | Ratio quoted | One essence costs | In exalts |
|---|---|---|---|
| Chaos | 1 c → 2 essences | 0.5 c | 3 ex |
| Exalts | 2 ex → 1 essence | 2 ex | 2 ex |

Spending the same value (2 c = 12 ex) buys 4 essences in chaos and 6 in
exalts: exalts win by half again. The same happens between chaos and
divines on some items. Exalts are usually best but cost the most gold in
fees, so the cheapest route isn't always the one to take.

## Sketch (not built)

A row in the price toolbox, beside the converter: pick the material, type
each quoted ratio (*N per 1 c*, *1 per N ex*, *N per 1 div*), and see one
unit's cost in every column at the current rates, the cheapest lit, with
how much cheaper it is. The toolbox already has the rates and the
three-column cells (`prices/PriceColumns.tsx`); this is a pure function
(ratios + rates → per-unit divines) and a row.

Open questions for when the spreadsheet arrives:

- Does it weigh the gold fee? The fee depends on the item and the currency
  and isn't in any data we vendor; it would be typed in or left out.
- Is it one material at a time, or a short list compared side by side?
- Should a quoted ratio be remembered (per material, per day), or is it
  always typed fresh from the exchange window?
