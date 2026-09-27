---
title: Feedback round 5 — summary columns, score buckets, stock age
created: 2026-09-27 09:40 CDT
source: verbal feedback with screenshots of the Day and Variant summaries (~100 items in the busiest craft)
status: implemented 2026-09-27
builds-on: docs/prds/2026-09-23/feedback-round-4.md
---

# Feedback round 5 — summary columns, score buckets, stock age

## 1. Summary rows in columns, under one header

Before: each row was a sentence ("10 items · 7 sold · 3 scrapped · rev … ·
cost … · 1.07× · 70% sold · +2 Profit"). The words repeated on every row
and the figures moved with the label's length, so nothing could be scanned
down a column and the longest name looked like the biggest profit.

Now one header sits above the list (sticky while it scrolls) and every row
lays out on the same grid: **Items · Sold · Sells in · Unsold · Age ·
Scrapped · Revenue · Cost · Return · Profit**. The header carries the
words; a row carries only numbers. Rows still expand; it is not a
spreadsheet. Zero counts are a dim dash. Long craft · variant names wrap to
a second line rather than push columns. Below ~1180 px, Revenue and Cost
drop out (Return and Profit carry them).

- **Sold** is the one figure besides profit worth a glance, so it gets a
  quiet meter: sold fills from the left (muted gold), scrapped from the
  right (muted red), unsold between; the percentage beside it. The exact
  counts are in the hover title. Profit stays the only coloured value.
- **Return** is revenue ÷ cost (was an unlabeled "1.07×").
- The profit pill drops the words "Profit"/"Loss"; the header and the sign
  say it.
- A batch's **Open batch** button moved into the row's detail, so every
  grouping has the same columns.

## 2. How stale is the stock, how fast does it sell

- **Sells in** — average days from finished craft (or purchase, for a base
  that never got a result) to sale, over sold items.
- **Age** — average days the unsold items have waited so far. The Unsold
  tile says it too. No warning colour: unsold stock is by nature what
  hasn't sold, so a "stale" rule lit nearly every row.
- In a group's item table, **Days** shows the days to sell, or for an
  unsold item (dimmed) how long it has waited.

## 3. Score buckets instead of grade labels

The expanded group's grade table grouped by label (P2 G3 F1…). With six to
eight modifiers the permutations run into dozens and each bucket holds one
item. It now groups by grade score in buckets of 100 (800–899, 900–999…),
best first, ungraded last. The width is one constant
(`SCORE_BUCKET` in `summary/analytics.ts`) until it earns a setting.

## 4. Removed: "vs tier"

The item table's "vs tier" column (sale ÷ the suggested outcome tier's last
observed price) was never populated in practice and unclear. Gone.

## 5. Chart axis: weekday only

On the Day grouping the axis shows "Wed", not "Wed, Sep 23" squeezed into
"Wed, Se…"; the tooltip keeps the full date. Craft and variant names are
still too long for the axis. Left as is for now; the tooltip carries them.

## 6. Scrapping clears the inventory search

Selling an item cleared the search box; scrapping one did not. Both do now.

## 7. Every summary column sorts

Click a heading to sort by it, in the group list, the score table and the
item table alike. One column at a time. The first click opens in the
column's natural direction (numbers highest first, text A→Z), the second
reverses it, the third returns to the default order (calendar for day and
week, batch number, else most profit first). Empty values (no sale yet,
ungraded) sort last either way. The first column is named for the grouping
("Craft", "Day"…) and sorts by date, batch number or name. In the item
table, Grade sorts by score and Item by name. The chart keeps its default
order.

One implementation (`src/ui/sort.tsx`) serves these three tables and the
wish-list table, which had its own.
