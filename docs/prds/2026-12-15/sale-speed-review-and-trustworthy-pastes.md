---
title: Sales worth a second look, pastes you can trust, the toolbox at the edge
created: 2026-12-15 12:45 CST
source: one long voice note and two screenshots, while working through a batch the same day as 1.5.0
status: implemented 2026-12-15
builds-on: docs/prds/2026-12-15/toolbox-everywhere-expected-prices.md, docs/prds/2026-09-19/feedback-round-3.md
---

# Sales worth a second look, pastes you can trust, the toolbox at the edge

Written the same day 1.5.0 shipped, while working through a batch after a
run of bad crafts and pricing lower to move stock. Four items had sold
within the hour. One had sold for 13 chaos instead of 13 divines. The
round has three parts: find the sales that deserve a second look, make
the result paste trustworthy again, and smooth the edges of the toolbox
and the money shown on rows.

No schema version. Two new settings rows (the toolbox's open state per
page, the review panel's fold) and one new field on an existing row (the
toolbox display's `converter`). Each falls back to a default when absent.
The money math is untouched.

## What was asked

1. **A hint on quick sales.** Something subtle, an icon, on an item that
   sold within, say, an hour: "revisit this". It may have been
   underpriced, but the more useful question is *why* it sold so fast.
   Perhaps it had a combination of modifiers some other build wanted,
   which the price comparison missed.
2. **A report of outliers**, for reflecting on pricing. Quick sales, as
   above. Also slow ones: items that took two or three times as long as
   usual, especially where the asking price was cut a long way before the
   sale. Each craft should be its own yardstick, across its batches,
   because some items move slower and are still priced right.
   Percentiles were suggested (the fastest 5%?). Where should it go: a tab
   on the summary, the batch, a toggle? It isn't really "profit by".
3. **Toolbox without names**: the numbers spill past the frame, and a big
   gap sits between the icon and the prices. It should collapse. The
   convert row is unused: remove it, or make it a Display option.
4. **The toolbox against the right edge.** Opening it should not push the
   centred content left. It belongs in the empty space on the right.
5. **The toolbox remembered per page**: open while crafting, folded on
   the summary, each as last left.
6. **A batch's row: a pill for the potential profit** next to its profit,
   when asking prices are set.
7. **An item's row: after base + materials = total**, a profit pill once
   sold (not the sale pill among the grade pills, where it sits now).
   While unsold, a plain pill with the expected price. It is a projection,
   so not green.
8. **Remove a capture.** A paste landed on the wrong magic item, and the
   only way out was to delete the item and paste its base again. That base
   was still in the inventory this time. Next time it might not be.
9. **The matching bug.** A rare (a magic base, then a regal and two
   exalts) was recorded on the wrong magic base. The history then showed
   that base's 45% fire resistance as "removed". The right base had the
   same item level and implicit and both its modifiers on the rare. Trust
   in the automatic paste was lost for the rest of the batch.
10. **The Projected tile reads wordy**: "36.2 asked − 5.33 sunk · 9
    unpriced (2.66)". Perhaps a small table of asked, sunk and unpriced.

## What was built

### The matching bug (9)

**Cause.** A result was matched only against items *without* a result,
and only by their base. The workflow pastes the regal'd rare first, so
by the second paste (after the exalts) the right item already had a
result. It was out of the pool. Another magic base from the same trade
search still scored on base type and item level alone, so it took the
rare.

**Fix** (`items/match.ts`, `craftMatchScore`, `matchResultToItems`):

- Every active item is compared by its **latest state** (its result, else
  its base). A rare pasted again after more orbs lands on the item it
  came from.
- **Most of that state's modifiers must survive on the paste, rolls
  intact**, or the item is not a candidate. Regals and exalts keep every
  modifier, and an essence or annul takes one. A base whose modifiers
  are mostly missing is therefore someone else's.
- A stale copy of one of the item's **earlier captures** is recognised
  and not recorded again.
- One trade-off: a **divine orb** re-rolls every value, so its paste no
  longer matches by itself. "Paste result" on the row still takes it.

The reported case is a test: two magic bases from one search, sharing
the searched modifier at the same roll.

### Remove a capture (8)

In an opened item's history (crafting stage), each capture has a hover ×,
two clicks. Removing the newest puts the one before it back as the
result, with the grade it had. Removing the only one leaves the base
uncrafted. Costs, sale and the base are untouched. `removeCapture` in
`item.repo.ts`, tested.

### Sale speed (1, 2)

`summary/saleSpeed.ts` (pure, tested):

- **Each craft, in each league, is its own yardstick**: its median time
  to sell, once it has 5 sales.
- **Quick**: sold in a quarter of that or less. Before 5 sales, quick
  means within the hour.
- **Slow**: three times the median or more. That covers sales and also
  **stock still waiting** that long, the case where a reprice is due.
  Slow needs a median.
- **Time to sell now runs from the listing**: from when the first asking
  price was set, else from the capture as before (`listedAt` in
  `profit.ts`). An asking price typed after the sale is ignored. The
  summary's "sells in" and "age" columns use the same clock. Durations
  under an hour read in minutes ("24m").

Where it shows:

- **A hint icon**: a gold bolt (quick) or a dim hourglass (slow) on the
  batch row, the inventory row and in the summary's item tables. The
  hover says why, against what ("Sold in 24m, a quarter or less of this
  craft's usual 9h (median of 8 sales)"), and what to ask.
- **"Worth a second look"**, a panel on the summary under the tiles. At
  rest it is folded to one line: "1 sold quickly · 2 slow". Open, it has
  two tabs, Sold quickly (fastest first) and Slow to sell (furthest over
  the usual first). Each tab is the summary's item table: asked, sold
  for, vs asked, days. The fold is remembered. It follows the summary's
  league and craft filter, and is absent when nothing stands out.

### The toolbox (3, 4, 5)

- **At the right edge.** Three columns: an empty left margin, the page,
  and the toolbox's margin. The margins share the free space, so the
  content is centred as if the toolbox weren't there. When the right
  margin can't hold the toolbox, the content moves left only by the
  difference. Checked at 2560 px (centred, toolbox against the edge) and
  1920 px (shifted about 120 px).
- **Per page.** Open or folded is kept per page. A page never toggled
  follows the old single setting, so nothing changes until a toggle.
- **Converter** is a Display option, off by default.
- **Icons only**: the panel is as wide as its numbers. Nothing spills
  out.

### Money on the rows (6, 7)

- Item rows in a batch: cost line, then **"sold 13 c · +0.4 div"**,
  green or red, once sold. While unsold with an asking price, a plain
  **"expect 2 div"** pill. Its hover says what it would make. The sold
  pill left the grade pills.
- Batch rows (Batches page, a craft's and a variant's lists): a plain
  **"+11.5 div projected"** pill beside the profit pill. It is the profit
  so far plus the unsold stock's asking prices, with unpriced items
  counted as nothing (`projectedProfit`, tested).

### The Projected tile (10)

Under the big figure there is now a small table: **asked**, **sunk**,
and (when there are any) **unpriced** with their count and cost. Each
heading's hover says what it counts.

## Answers

- **Tab, toggle, or on the batch?** A folded panel on the summary, under
  the tiles: it's a report on pricing, not a "profit by" grouping, so it
  isn't one of those tabs. Its counts are visible at rest, and the lists
  are one click away. The hint icon carries it onto the batch and
  inventory rows.
- **Percentiles?** Ratios to the craft's median instead. With a few dozen
  sales per craft, the 95th or 99th percentile is just the one or two
  most extreme sales, and it moves with every sale. "A quarter of the
  usual 9h" is stable and can be explained in a hover. The thresholds
  are three constants in `saleSpeed.ts`, easy to tune once there's a
  feel for them.
- **The 13 c sale.** The record is right: that is what the item sold for
  in game. It now heads "Sold quickly", which is the point. A sale that
  was *recorded* wrong is undone with "Undo sale" (Inventory → Sold → the
  opened item) and recorded again.
- **Why did the rare land on the wrong item?** See the matching bug
  above. The base it should have matched had already been given the
  regal'd rare, so it was left out.

## Deferred

- **Marking an item reviewed**, so "Worth a second look" shrinks as you
  go. That needs a stored flag; first see whether the list stays short
  enough not to need it.
- **The projection on the batch page's own header.** It is on the batch
  rows (as asked), not yet beside the batch page's totals.
- **Re-pasting after a divine orb** goes through the row's "Paste
  result", since every roll changes.
