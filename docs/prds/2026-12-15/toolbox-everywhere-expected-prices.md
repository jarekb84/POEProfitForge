---
title: The toolbox everywhere, prices on the plan, expected sale prices
created: 2026-12-15 10:50 CST
source: one long voice note, a few days into PoE2 1.0, crafting batches daily
status: implemented 2026-12-15
builds-on: docs/prds/2026-12-13/money-as-paid-one-offs-and-price-toolbox.md, docs/prds/2026-09-27/feedback-round-5.md
---

# The toolbox everywhere, prices on the plan, expected sale prices

A few days into the league, with the tool in daily use. The price toolbox
from the last round was the favourite part. This round takes it to every
page. It moves prices to where the materials are chosen, makes batches
quicker to reach, and starts measuring a suspicion: that items are listed
too high and sell later for less than a quicker, lower price would have
fetched.

No schema version. The one new stored field (`Item.expected`) is optional
and additive, and backups carry it as-is. The money math is untouched:
asking prices sit outside cost and profit.

## What was asked

1. **Fewer decimals.** "0.0733 div" and "0.00607 div" are noise. At most two
   decimals, but a greater exalt must not read as worth nothing: round tiny
   values up to 0.01.
2. **The toolbox on other screens**, with a **favorites** list of the ten or
   so materials used across crafts. On a batch, the variant's materials
   first; elsewhere the favorites. Tabs or a collapsible section, whichever
   flows better.
3. **Smaller material names** in the toolbox, so few wrap. The icon is the
   main cue and the name a fallback. Always name the icon on hover. A small
   settings area at the foot: show or hide names, and size them with − and +.
   (Configurable decimals: asked, then dropped as too much.)
4. **A currency comparison** for buying one material in chaos, exalts or
   divines at different quoted ratios. Still being thought through; a
   spreadsheet screenshot may follow.
5. **Batches from the rail**: a quick way to the open batches, with open and
   closed as tabs, like elsewhere.
6. **On a variant, open batches always shown**; only closed ones behind a
   show/hide.
7. **Notes**: keep them, but the "+ Notes" button feels out of place there.
8. **Regroup the variant's cost line**: typical base cost, projected cost
   and the breakdown belong together (the button too); hit chance and the
   simulation belong together; notes belong with neither.
9. **Prices on the material rows**: drop the "Material prices" section and
   put ex, c and div columns on each standard and situational row, between
   the quantity and the ×, reflecting the quantity. Small and not bold:
   recording materials is the row's job, the price is secondary.
10. **The cost breakdown in ex, c and div**; its bars aren't used.
11. **An expected sale price per item**: typed while selling, kept when it
    changes, shown in the summary next to what it sold for, with the gap
    called out when it's big. The aim is to test whether listing high and
    cutting later sells for less than listing lower from the start.
12. **Rate of return per item** in the summary's item table.
13. **Summary columns: Revenue − Cost, then Profit, then Return**, with a
    minus between revenue and cost rather than in front of the figure.
14. **Unsold stock's projection**: what's sunk in it, and the projected
    revenue and profit at the expected prices, stressed as a best case, in
    a new box beside Unsold. Shorter wording for "waiting 11 hours on
    average". Sunk cost shown once, with the projection.

## What was built

### Numbers (1)

`columnAmountText` in `domain/money.ts`. It allows two decimals below 10,
one below 100 and none above ("0.07", "12.5", "156"). Anything above zero
but under 0.01 shows as "0.01". The exact figure is on each cell's hover.
It is used wherever a column states the currency: the toolbox, the plan
rows and the cost breakdown. Figures that pick their own denomination
(`formatDivine`) are unchanged.

### The toolbox, everywhere (2, 3)

The toolbox moved from the batch page to the app shell
(`prices/PriceToolbox.tsx`). It opens or folds from the same tab on every
page and remembers which. A page adds its own sections through a small
store (`prices/toolboxPage.ts`):

- **A batch**: this variant, its one-offs and the craft's other variants,
  at the batch's craft-time rates.
- **A craft**: every material its variants plan.
- **Anywhere else**: just the anchors and the favorites.

**Design call: sections, not tabs.** Favorites are a section under the
page's own sections, so the variant's materials and the favorites never
hide each other behind a tab. Where the page has its own sections,
Favorites starts folded and any section folds with a click on its title.
The fold state is remembered. On a page with nothing of its own, the
favorites are the whole list and don't fold.

Favorites: add by search at the foot of the list, or with the + that
appears when hovering any other material's row. × on hover removes one.
They are a settings row, so they travel with backups.

Names are now 11.5 px. The hover control overlays the name instead of
reserving room, so at the default size none of a typical batch's names wrap,
where most did before. Hovering an icon names it at once. **Display** at
the foot turns names off (icons and numbers only; the panel narrows) or
sizes them from 9 to 14 px.

### Prices on the plan, the cost line regrouped (8, 9, 10)

Each plan row now reads: grip, icon, name, quantity, three quiet price
columns (quantity × unit, in ex, c, div), and ×. A row of currency icons
heads the columns, and there's no other heading. The "Material prices"
line is gone. Inside a batch, the same editors price at the craft-time
rates.

Below the plans, two side-by-side groups:

- **Cost per attempt**: typical base, projected per item and per hit, and
  **Breakdown**, which opens the table in place.
- **Odds**: hit chance, what a hit is, and the simulation.

The breakdown reads each line in ex, c and div and keeps the share. The
bars are gone.

### Batches (5, 6)

A **Batches** entry on the rail (`batches/BatchesPage.tsx`, `#/batches`)
lists every batch in the viewed league, newest first, with its craft and
variant. Open is the default tab, Closed the other. A batch page lights
this entry.

On a variant, open batches are always listed. Closed ones sit behind
**Show N closed**.

### Notes (7)

The "+ Notes" button is gone from the opened variant. While a variant has
no notes, a notes icon sits with the row's actions (start batch, duplicate,
delete). It opens the variant and the editor. Written notes still show at
the variant's foot, click to edit, as before. The craft and batch pages
keep their own "+ Notes": not raised this time.

### Expected sale price (11, 12)

**Expect** sits in the header of an opened item (crafting stage, inventory
and summary share it; shown once there's a result or a sale). Type the
price, pick the currency (a letter works, as everywhere), then press Enter
or move away. It is frozen to divines at the newest rates of the item's
league, like a sale, so the two compare in one unit.

- Each change is a **reprice**, kept with its date. The hover lists them,
  and "repriced 2×" shows beside the field.
- A change **within ten minutes** of the last one corrects it instead (a
  typo shouldn't count as a price cut).
- **Emptying the field takes the latest back**, as cheap as setting it.

In the summary's item table:

- **Asked**: the *first* asking price. The question is how the opening
  price did, so later cuts don't count here.
- **vs asked**: the sale against that price, as a change ("−47%"). It is
  red when a quarter or more under, green when a tenth or more over.
- **Return**: sale ÷ cost.

An opened group adds one line: "sold at 72% of the first asking price on
average (5 items, 2 within 10%)". Pure in `summary/expectations.ts`,
tested.

### Summary (13, 14)

- Group columns: **Revenue − Cost, Profit, Return**. A dimmed minus sits
  before each cost figure, so the row reads as a sum. The figure itself
  isn't negated.
- **Projected**, a sixth tile, sits between Unsold and Losing groups. Its
  big figure is the best-case profit, every priced unsold item selling at
  its current asking price. Below it: *asked − sunk*. Any unsold items
  without a price are named apart with their cost ("· 2 unpriced (3 div)")
  so the sum still adds up. The hover says it's a ceiling. The tile is
  absent until some unsold item has a price.
- Unsold's line reads "avg 11h old".
- **Sunk cost is shown once**, in the projection, as asked.

## Answers

- **Tabs or collapsible?** Collapsible sections (above). Tabs would hide the
  variant's materials behind the favorites or the reverse, and the app has
  tabs enough.
- **Do we need the separate Material prices section?** No. Its prices are on
  the plan rows now, where the quantity is typed.
- **What's the convert row for?** Type an amount in any currency (say, a
  listing's "35 c") and read it in ex, c and div. It stays as the first row.
- **Which currency to buy in** (4): not built. See below.

## Deferred

- **The currency comparison** (4). It's written up as an idea,
  [which-currency-to-buy-in.md](../../ideas/which-currency-to-buy-in.md),
  with the essence example worked through and a sketch for a toolbox row.
  It waits for the spreadsheet, and for whether gold fees should count.
- **Reprices against time to sell.** The data is now recorded (every
  reprice, dated). A view that sets the depth of the first cut against days
  to sell needs a few weeks of it first.
- **Notes on the craft and batch pages** keep their "+ Notes": only the
  variant's was raised.

## Maintenance (same session)

Dependencies (six baked dev-tool releases, Playwright with its Chromium),
the security review (one clamp), the hotspots (summary tiles and item table
split out first) and the dead-code check. See
[maintenance.md](../../maintenance.md).
