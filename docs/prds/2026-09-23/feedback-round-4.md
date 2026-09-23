---
title: Feedback round 4 — daily summary, in-place materials, speed
created: 2026-09-23 13:10 CDT
source: verbal feedback after a few weeks of real use (74 unsold, 74 sold, 13 scrapped, 13 batches)
status: implemented 2026-09-23
builds-on: docs/prds/2026-09-19/feedback-round-3.md
---

# Feedback round 4 — daily summary, in-place materials, speed

## 1. Summary grouped by day, by default

Batch, craft, variant and week stay; **Day** is added and is the default.
A day is the local calendar day of the sale, or of the purchase for stock
not yet sold (the same rule the week grouping uses), so an evening's
trading stays on its evening. Labelled "Wed, Sep 23"; the year only when it
is not this one. The craft filter stays.

## 2. Material controls that stay where they are

Before: applying a material inserted a new chip at the left of the row, so
every other control shifted and the next click missed. Now each of the
variant's materials has one fixed slot, in the variant's order:

- dim when nothing is applied; click → lit, with a count on the icon;
- click again → the count goes up by that material's step;
- × (on hover) → the count goes down by exactly one; at zero the slot is
  dim again.

Materials applied that the plan does not list (older plans, the dossier)
get a slot after the plan's own. Sold, scrapped and closed rows show only
what was used, and take no clicks.

## 3. Situational materials click by a quantity, and reorder

Each situational material has a per-click quantity (default 1; e.g. 5 for
quality currency). Removing always takes back one. Both material lists in
the variant editor reorder by dragging the grip; the order is the slot
order on every craft row.

Data: `Variant.situational` becomes `{ currency, qty }[]`, like
`standard` (schema v5; existing names become one per click, mirrored in
backup import).

## 4. Speed as a core goal

Added next to "fewer clicks" and "less noise": renders, scrolls and page
switches answer at once, at hundreds of items, without regressions.

Measured on 160 and 400 seeded items (production build unless noted):

| | before | after |
|---|---|---|
| Inventory switch, 160 items | 74–86 ms, 2,322 DOM nodes | ~49 ms, 783 nodes |
| Inventory switch, 400 items (dev) | 300–380 ms, 5,672 nodes | 63–98 ms, 787 nodes |
| Summary switch, 160 items | 54–61 ms | ~48 ms (one commit, no query waterfall) |

~48 ms is the harness floor (it waits two frames after content appears).

What changed:

- **Virtualized lists** (`ui/VirtualList.tsx`, on `@tanstack/react-virtual`):
  inventory, crafting and acquisition rows, batch lists, the crafts list,
  summary groups and the summary item table. Rows measure themselves, so
  an expanded dossier just grows; expanded state lives above the list.
  A paste that finds or creates a far-off row scrolls to it (`reveal`).
- **Shared, kept-warm live queries** (`db/live.ts`) for the whole-table
  reads every top-level page starts from, plus settings and snapshots.
  Switching pages no longer re-reads every item from IndexedDB and waits a
  render per query.
- Cached number formatters (a new `Intl.NumberFormat` was being built for
  every money figure on screen); summary groups bucketed once instead of
  re-filtering all items per group.

The single biggest remaining factor is dev mode: `npm run dev` with
StrictMode renders twice and is ~2–3× slower than
`npm run build && npm run preview`.
