---
title: Projections as ranges, one word for the asking price, toolbox quantities
created: 2026-12-15 13:35 CST
source: one voice note and a screenshot of the toolbox without names, the same day as 1.6.0
status: implemented 2026-12-15
builds-on: docs/prds/2026-12-15/sale-speed-review-and-trustworthy-pastes.md, docs/prds/2026-12-15/toolbox-everywhere-expected-prices.md
---

# Projections as ranges, one word for the asking price, toolbox quantities

Written right after 1.6.0. The Projected tile was liked, but a single
figure read as a promise. The asking price had three names. The
toolbox's converter went unused, and what was wanted was "what do five
of these cost".

No schema version. One new settings row (`projectionFloor`). One changed
settings row: the toolbox display loses `converter` and gains three
quantity flags, each defaulting when absent. The money math is
untouched: projections are read from the frozen figures as before.

## What was asked

1. **Projections as a range.** The high end is the ceiling; "I probably
   expect maybe half of it". The example: 53.6 div projected should read
   about 26 to 53.
2. **The low end configurable**, in Settings or on the page. Default 50%,
   maybe 70 or 80 later.
3. **Explain "unpriced 5 · 2.02"** on the Projected tile. It read like
   "5.202". A hover should say what the numbers under the big one mean.
4. **The same range on the batch page**, above the table, like a totals
   row beside the cost already summed there.
5. **Every projected pill shows a range.**
6. **Blanks, not dashes.** "vs asked", profit and return show a dash when
   empty. It is noise; leave the cell blank. ("unsold" under Sold for is
   fine.)
7. **Toolbox without names: the row borders don't line up.**
8. **The converter goes. Quantities instead**: a small ×1 box above the
   table for every row, and an option for a box on each row that
   overrides it, so you can ask "if I buy five, what's that in div, c and
   ex". Optionally rows start at the variant's planned quantity (two
   regals, two greater exalts), as a toggle.
9. **One concept, one word.** Expected, projected and asked all name the
   asking price. Keep projected at the high level and asked in the
   summary tables, and drop "expected": the field and the item's pill say
   projected.

## What was built

### Ranges (1, 2, 4, 5)

- **What scales is the asking price, not the profit.** The low end is
  "the priced items sell at 50% of their asking price", less what they
  cost. The cost is spent either way. Halving the profit would quietly
  halve the cost too, and on a losing batch it would put the "low" end
  above the ceiling. With the example's numbers (60 asked, 6.4 sunk) the
  range is about 23.6 to 53.6, not 26.8 to 53.6. `projectRange` in
  `summary/profit.ts`, tested, including a losing batch.
- **Settings → Projections**: "Low end at [50] % of the asking price".
  The panel also shows what the sales so far fetched against their
  first asking price on average, the number to tune it by.
- **Summary tile**: the big figure is the range ("+23.6 – 53.6 div"),
  green when even the low end gains.
- **Batch page header**: after the cost totals come the sales, the
  profit (once anything sold or was scrapped) and the projected range.
  The batch rows' pill is the same component (`batches/ProjectedPill.tsx`).
- **An item's pill** still shows the asking price itself, since it's
  the number typed. Its hover gives what the item makes at both ends.
- `MoneyRange` (`ui/money.tsx`) draws both ends in one denomination:
  "−1.5 to +11 ex" across zero, "+3.5 – 16 ex" otherwise.

### The unpriced cell (3)

It reads "5 items" now. Its hover, and the tile's, say: 5 unsold items
with no asking price yet, which cost 2.02 div, left out of the
projection until priced. The tile's hover explains the range, asked,
sunk and unpriced, and where the low end is set.

### Blanks (6)

`MoneyText` renders nothing for a missing figure. Every table cell that
showed a dash for "no value" is empty: vs asked, profit, return,
counts of zero, days with nothing to average, toolbox cells without a
rate, a build's spread, the grade view. Input placeholders keep their
hint.

### The toolbox (7, 8)

- **Borders**: the name cell was itself a flex box. That stopped it
  being a table cell, so its border sat at its own height. The flex
  layout moved to a div inside the cell.
- **Quantities** under Display: *Quantity* (a ×1 box over the icons, for
  every row), *Per row* (a ×1 box on each row; a typed number overrides,
  empty or Esc goes back) and, with per row, *From plan* (on by default:
  rows start at the variant's planned quantity on a batch or craft
  page). The boxes are quiet until they hold a number of their own.
  Quantities are scratch work: kept while the app is open, never stored.
- The converter row is gone; an old stored flag is dropped on read.

### Words (9)

The field on an opened item is labelled **Projected**, and the unsold
item's pill reads "projected 2 div". Summary tables keep **asked**.
Code names (`item.expected`, `ExpectedPriceField`) stay: the stored
field can't be renamed without a schema version, and the code reads
"expected price" as "asking price" throughout.

## Answers

- **What did "unpriced 5 · 2.02" mean?** Five unsold items have no
  asking price, and together they cost 2.02 div. They're left out of the
  projection; nothing was assumed about them.
- **Why isn't the low end exactly half of 53.6?** See Ranges above: half
  the sales, not half the profit.

## Deferred

- **Setting the share on the summary page itself.** It's in Settings
  for now. If it gets tuned often, the tile's hover could carry a control.
- **Remembering quantities across sessions.** They're deliberately
  scratch; store them if retyping ×5 turns out to be a chore.
