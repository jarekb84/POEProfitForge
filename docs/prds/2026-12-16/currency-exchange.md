---
title: The currency exchange — which currency to buy a material in, and what order to put up
created: 2026-12-16 23:40 CST
source: two voice notes and three screenshots of the user's spreadsheet (Perfect Essence of the Mind and Greater Exalted Orb ratios; the whole-number order grid at 2.25)
status: implemented 2026-12-16
builds-on: docs/prds/2026-12-16/remaining-projection-and-batch-variant.md
supersedes: docs/ideas/which-currency-to-buy-in.md
---

# The currency exchange

The user buys crafting materials on the in-game currency exchange several
times a day: three materials constantly, a few more as needed. Each buy
is two decisions, and both are ratio arithmetic the user kept getting
wrong while talking it through, four times out of five ("ratios just melt
my mind"):

1. **Which currency to pay in.** The same material is quoted at a
   different ratio in exalts, chaos and divines. Paying in divines saves
   selling divines for chaos (a gold fee) but usually gets a worse ratio.
2. **What order to put up.** An order fills a whole number of items for a
   whole number of orbs at a time. At 1 for 2.25 c it fills 4 for 9, so
   an order must be a multiple of that, or its remainder never fills. A
   ratio like 1.57 fills only 100 at a time.

A spreadsheet did both: a want/have table per currency normalized to
divines, and a 1–200 grid with the valid quantities lit green.

No schema version. One new settings row (`exchange`, per league). One new
upstream path in the Worker.

## What was asked

1. **A currency exchange tab**, a separate page, because it should hold
   graphs.
2. **Rates at the top:** exalts per divine, chaos per divine, and on the
   side exalts per chaos. Prefilled from poe.ninja, **overridable with
   the spot price** seen in-game (poe.ninja averages over hours; the
   exchange moves by the minute). **Sparklines** of poe.ninja's history
   beside each.
3. **The item being bought, priced per currency:** its history in each
   (Greater Exalted in exalts, in chaos, in divines), and boxes for
   "I want / I have" per currency as the game takes them.
4. **The relative price**, the spreadsheet's bottom row: one item's cost
   normalized to one unit, with a **three-way toggle** (ex, c, div)
   because divine figures are all leading zeros. Make it obvious which
   currency is cheapest.
5. **The buy order:** for the chosen ratio, the valid whole-number
   combinations up to the quantity wanted (the spreadsheet's green cells,
   and only those), e.g. "48 for 108 c" when 50 are wanted.
6. **Suggest a nearby ratio that fills more easily** (second note): 1.57
   has few whole-number fills, 1.5 many but crowded, so maybe 1.6 is the
   better order: not top of the list, but more sellers can hit it.
7. **Reach it without losing context** (second note): the need comes up
   on a batch, a variant or a craft, out of some material. Ideally from
   the price toolbox: click a material's row and get the tool, a wider
   panel over the page that closes when done. Or a page with a Back
   button.
8. **Make it as clear as possible.** The point is not to have to think
   about the ratio.
9. **Aside, while logging a sale:** show the item's projected price on
   its inventory row, so it needn't be expanded to compare.

## What was built

**Inventory (9).** An unsold row carries the same "proj" pill as a
batch's rows (`OutcomePill`), beside the sale cells. The smoke test
asserts it.

**The page (1–6),** `#/exchange`, on the rail. Top to bottom, in the
order the decision is made:

- **Rates.** `1 div = [221] ex`, `1 div = [32.4] c`, typed as the exchange
  shows them; an empty box reads the latest price snapshot's (grey
  placeholder). `1 c = 6.83 ex` follows from the two, so the three never
  disagree. Each row has "market N" and poe.ninja's daily history as a
  sparkline with the change over the span. Typed rates show how long ago
  they were typed; × goes back to the market's.
- **Buying.** Pick the material (search, or one of the last few as icon
  buttons). Then one column per paying currency (never the item itself:
  buying exalts offers chaos and divines). Its rows are the spreadsheet,
  labelled:
  - **Market:** poe.ninja's price for one in that currency (the exchange
    pair itself, not a conversion through divines) and its days.
  - **I want / I have:** the order as the game's boxes take it. The
    market's order shows in grey until typed; one typed side counts
    against one of the other ("have 2.25" is 1 for 2.25).
  - **One costs:** have ÷ want, in that column's currency.
  - **In [ex | c | div]:** that cost in the chosen unit for all three,
    the cheapest green with a "cheapest" pill, the others "+13%". The
    hover shows the sum ("one costs 2.25 c; 1 div = 30 c, so it is
    0.075 div"), the step that kept going wrong.
  - **Fills:** the smallest whole trade at that ratio ("4 for 9 c"); red
    when neither side is under 20 (100 for 193), i.e. few sellers can
    fill it.
- **Buy order,** for the cheapest column unless a column header picks
  another: "How many do you want?", then "Sellers fill it 4 at a time,
  for 9 c each time", the whole-lot orders either side of that quantity
  ("want 48 · have 108 c", "want 52 · have 117 c"), and every order that
  fills up to half again past it, the nearest lit. When the lot is
  coarse, **ratios near yours that fill in smaller lots**: up to three
  cheaper (slower) and three dearer (sooner), from the smallest lot to
  the closest, each at least twice as close as the one before (for 1.57,
  items for chaos: 2 for 3, 9 for 14, 23 for 36 cheaper; 5 for 8, 7 for 11
  sooner). One click puts that ratio in the order boxes.

**The drawer (7).** A click on any material's row in the price toolbox
(or its ⇄ hover button) opens the same tool for that material in a
panel fixed over the page's right side, up to 640 px wide. The batch or
variant stays visible and live beside it; × or Esc closes it; "Full page"
goes to the tab. Not offered on the exchange page itself. The page has
Back for when it was reached from elsewhere.

**Remembered.** Per league, in one settings row: typed spot rates (and
when), the item, the last eight items, each item's typed orders per
currency, the unit, the chosen column, the quantity. Read defensively: a
backup can carry anything. Spot rates typed here never write a price
snapshot. Those feed accounting: every material click freezes them, and
a scratch figure for one purchase must not reprice a craft.

**Data.** poe.ninja's `exchange/current/details` gives, per currency, its
pairs against divines, exalts and chaos: the rate now and one point per
day. The price source gained `pairHistory(league, currency)`. It needs
the overview type and details id each currency is filed under, which the
overview fetch (now `poeNinjaOverview.ts`, shared) already returns; a
refresh keeps that catalogue for the session. Histories are memoized five
minutes, like the Worker's cache. The Worker allowlists the details path.

## Questions answered

- **"Is my math right?"** Yes, in the end: one item's cost is
  *have ÷ want* in the paying currency, and its relative price is that
  ÷ *that currency per divine*. For Perfect Essence of the Mind at
  1 c for 4: 1 ÷ 4 = 0.25 c, ÷ 30 = 0.0083 div. 4 ÷ 30 was the number of
  essences per divine's worth of chaos, the inverse, which is why it
  looked wrong.
- **From the idea note:** gold fees are left out (they aren't in any data
  we have; the "+N%" is what to weigh a fee against). One material at a
  time, the recent ones a click away. Typed orders are remembered per
  material and league until changed, since the user returns to the same
  few.

## Deferred

- **Volume.** poe.ninja's details carry traded volume per pair and day.
  Not shown; the sparklines are price only. Worth adding if "is anyone
  trading this pair" becomes a question.
- **The order book.** "Lots of people are at 1.5" can't be known from
  poe.ninja; the suggestions say how easily a ratio fills, not how
  crowded it is.
- **Gold fees,** above.
- **A larger chart** of a pair's history on the page (the user said
  "graphs"). The sparklines give direction; a full chart waits until
  they turn out not to be enough.
