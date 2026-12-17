---
title: A faster pricing pass, a price check, time spent per phase, and the variant you're working in
created: 2026-12-17 14:20 CST
source: one voice note, mid-batch (the fifth batch of a ring craft), with a screenshot of an item's history
status: implemented 2026-12-17
builds-on: docs/prds/2026-12-17/restock-and-recent-second-looks.md, docs/prds/2026-12-15/projected-ranges-and-toolbox-quantities.md
---

# A faster pricing pass, a price check, time spent, the working variant

Eight requests from one session of crafting rings. No schema version:
everything new is read from what was already recorded. One settings row
added (`variantsByBatches`), two retired (`summaryReview`,
`summaryRestock`, now never read).

## What was asked

1. **Projected, one input per currency.** Switching the asking price
   between divines and chaos meant the picker every time. Wanted: a small
   input per currency, the orb beside it, no name; whatever is typed goes
   to the right currency.
2. **Enter or Tab opens the next row.** After pricing an item, the next
   row had to be opened by hand before pricing it in-game.
3. **Second looks and restock always folded.** Having opened them once is
   no reason to show them open the next visit; profit is what the page is
   usually for.
4. **A price check.** An item graded like the craft's best (over a
   thousand, for these rings) priced at a few chaos, when items like it
   ask several divines, was probably meant in divines: "5 c" for "5 div".
   It may be a typo here or a real mispricing in-game. Wanted as a toast
   while pricing (five seconds, never blocking) and in "Worth a second
   look". Not a false alarm for 50–100 c on a good item, which is a
   deliberate price.
5. **Time spent.** How long a batch takes, by phase: buying, crafting,
   pricing. Per batch, a variant's typical batch, rolled up per craft.
   Outliers expected: a batch reopened to add one more craft, a variant
   whose batch stays open for weeks as items trickle in. Where to show it
   was an open question: the variant on the crafts page, the summary, or
   both.
6. **The variant you're working in.** The Variants tab always opened the
   second variant, never the one being worked in. Wanted: the variant with
   the most recent open batch open by default, and a toggle to sort by
   batches.
7. **A re-roll reads like quality.** A divine on an item showed the new
   line and a grey "was …" with the old one; the quality capture's "→ 209"
   was far easier to read.
8. **Restock, sortable.** Sort by any column; an "All" column (all history
   use) as background; three days the default order.

## What was built

1. `ui/AmountCells.tsx`: one amount in one of three currency cells, the
   sale entry's behaviour extracted (groundwork commit). The sale uses it
   with the other cells locked while one is filled; Projected uses it with
   each orb beside its cell, 46 px wide. A currency's first letter (d, e,
   c) moves the typed amount to its cell.
2. In the crafting stage, Enter or Tab in Projected commits, then opens
   the next row still in play with a result, the cursor in its divine cell
   (or the cell of the currency it already has). Shift+Tab and clicking
   away only commit. The "focus the purchase price" props became one
   "focus this field" for both.
3. Both panels keep their fold in component state: folded on every visit.
4. `features/items/priceCheck.ts` (pure, tested). Peers: the same craft's
   items in the same league, graded within 15 % of the item's score, with
   a sale or an asking price; at least three. A price is a slip when it is
   in chaos or exalts, the peers' median is 2 div or more, the price is a
   quarter of that median or less, and the same number read as divines
   falls between a third of the cheapest peer and 1.5× the dearest. So
   5 c beside peers at 3–20 div is flagged; 50 c is not (50 div is past
   them all). `usePriceCheck` runs it when a projected price or a sale is
   entered and shows a five-second warn toast; the price is kept either
   way. "Worth a second look" has a "Priced low?" tab first: an asking
   price stays listed while it still looks wrong, a sale for a day like
   the other kinds. The lists moved out of the panel into a pure
   `summary/reviewLists.ts`.
5. `features/timing/` reads time from timestamps already stored, so past
   batches have it too. Events: the batch's creation, each purchase, the
   start of crafting (buying); each material and each result pasted
   (crafting); each item's *first* asking price (pricing; later cuts are
   selling). The time before an event goes to its phase unless it is over
   20 minutes, which counts as a break. That handles the outliers: a reopen
   days later adds only its own minutes, and a batch open for weeks counts
   only the minutes it was worked. Groups show their median batch, so one
   odd batch doesn't move them; "per item" is the median batch's time over
   its items. Shown in both places:
   - a variant's detail, under its batches: a "Time spent" fold (its
     folded line says a typical batch and per-item time), each batch and
     the typical one;
   - the summary: a "Time spent" panel, folded, by variant, craft, batch
     or day, under the craft filter.
6. The variant holding the newest open batch opens on arrival (its build
   group too), with a gold "batch N open" pill; other variants with open
   batches say how many. "Most batches first" lists each group by batch
   count (ties: the one used last); it is remembered, and drag grips hide
   while it is on.
7. `rollDirection` (tested) in `items/diff.ts`. A re-rolled line reads as
   the line it was, then "→ new value" in green when it rose, red when it
   fell, plain when the numbers moved both ways. The hover has both lines
   whole.
8. Every restock column sorts (first click highest first, then reversed,
   then the default). The default is the last three days' use, the arrow
   on "3 days". "All" counts every unit the group ever used; only the
   week's materials are listed. `useSort` takes the column it opens on.

## Questions answered

- **Why did the second variant always open?** A variant with no standard
  plan opened on arrival so its plan would get defined, and the ad-hoc
  rares variant has no plan. That rule now applies only to a variant that
  has no batches either (a fresh one).
- **Where should timing live?** In both places. On the variant, folded
  under its batches, for the hierarchy (this variant, its batches). On the
  summary, for comparing across variants, crafts and days. The craft
  rollup is the summary's "By craft" grouping, or its craft filter.
- **How are outliers handled?** By counting only worked time (gaps over 20
  minutes are breaks), and by medians across batches (see 5).

## Deferred

- **A price-check mark on the row.** The toast and the review cover entry
  and later; a mark beside the grade pill is easy to add if they don't.
- **The reverse slip** (divines typed for chaos on a weak item). Not
  asked; same module, opposite test.
- **Timing on the batch page itself.** The variant's fold lists every
  batch; the batch page stays the working surface.
- **A time-to-first-action.** A session's first event has no predecessor,
  so the minutes before the first purchase or paste aren't counted.
