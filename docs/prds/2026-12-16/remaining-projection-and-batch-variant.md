---
title: What the unsold stock may still make, "proj", a batch's variant changed after the fact
created: 2026-12-16 10:05 CST
source: one voice note and two screenshots (a batch's item rows wrapping; Profit by → Batch, opened)
status: implemented 2026-12-16
builds-on: docs/prds/2026-12-15/projected-ranges-and-toolbox-quantities.md
---

# What the unsold stock may still make, "proj", a batch's variant changed after the fact

Written the day after 1.7.0, while starting a batch under the wrong
variant and reviewing yesterday's.

No schema version, no new settings row. The money math is untouched:
the projection is still read from the frozen figures, only its sum
changed.

## What was asked

1. **Change a batch's variant** after it is created: "I clicked on the
   wrong variant".
2. **Shorten "projected" in the pills** to "proj". On a craft with many
   material slots the item rows wrapped onto a second line, partly
   because of the pill's width. The batch header has room, but the
   shorter word is fine there too.
3. **No decimals in the batch's projected range**: "48 through 77 div"
   is enough at that level.
4. **The batch's projection should be of the unsold items only.** With
   18 div already made, the batch read "48 – 77 projected", which looked
   like it included the sold items. What's wanted is the profit still to
   make if the unsold items sell.
5. **The same on the summary page**: in Profit by, a batch or craft
   opened shows its scores and items, but no total of what the unsold
   items may still make. "Let's add another column for it."

## What was built

### One projection, of the unsold items (4)

The two projections said different things. The Summary tile counted the
priced unsold items: their asking prices less what they cost. The batch
pill added the asking prices to the batch's profit so far, so it read as
where the whole batch lands, sold items included. That's what the user
saw.

Both now use the tile's sum, `projectedProfit` in `summary/profit.ts`:
the priced unsold items' asking prices (from the low end's share up to
all of them) less what those items cost. Against the old figure it
drops what the sold items made (about 18 div on that batch), and it no
longer charges the unpriced items' cost against the priced ones. Sold
items are in the profit pill beside it; unpriced items wait for a price,
as on the tile.
`ProfitLine` carries the priced and unpriced cost, so the second copy of
the sum in `expectations.ts` (`projectUnsold`) is gone. Tested,
including a scrapped item with an asking price (left out).

### Words and rounding (2, 3)

- The item row's pill reads "proj 70 div"; the batch's "+54 – 114 div
  proj". Hovers still spell it out.
- `MoneyRange`, which draws every projected range, rounds as a guess
  deserves: whole units once the larger end reaches 10, one decimal
  below (a 1.4 – 2.8 range still says something). A zero end no longer
  reads "-0".

### A Projected column in Profit by (5)

Every day, batch, craft, variant or week row ends in a **Projected**
column with the same range, as a muted pill. It sorts by the ceiling
(asking less cost), which the low end's setting doesn't move. At narrow
widths, revenue and cost hide as before; Projected stays.

### A batch's variant (1)

The gold "variant" pill in the batch header is a picker over the craft's
variants (archived ones left out, unless it's the current one). Picking
one moves the batch and every item in it (`setBatchVariant` in
`batch.repo.ts`, one transaction). Everything recorded stays as it was:
frozen costs, applied materials, sales. What reads the variant follows:
the row's material slots, the toolbox, the summary's variant grouping.
Items with a result are re-graded only when the new variant's wish list
differs (a build of its own). The picker waits for the mod pool, which
grading needs. Another craft's variant is refused. Tested.

## Deferred

- **A totals row under an opened group's item table.** The new column
  gives the same figure on the row itself; a footer would repeat it.
- **Moving a batch to another craft.** Not asked; a craft's variants,
  wish lists and builds don't carry over.
