---
title: Sales from the trade site — exact times, recorded in one paste
created: 2026-12-23 17:50 CST
status: implemented (1.20.0)
source: a voice note, with the markup of the trade site's Merchant History
builds-on: docs/prds/2026-12-23/what-the-extras-are-worth.md
---

# Sales from the trade site

A sale's time was when it was typed in. Overnight sales are typed in the next morning, so "sold in" was hours too long exactly where it matters:
did it sell in five hours, or 30 minutes after going to bed?

## What was asked, what was built

| Asked | Built |
|---|---|
| The trade site script copies the sales history too, raw | The same button, on Merchant History. It copies the page's own wording; Profit Forge reads it |
| A button on the inventory that imports it | **Import sales**, beside the tabs; Ctrl+V on that page does the same |
| Not typing sales one at a time | A sale of an item still unsold here is recorded, at the site's price and time |
| Same name and price within 12 hours: take the more exact time | Done unasked |
| More than 12 hours apart: list them to double check | Listed, one click each, or all at once |
| Items already logged, or on the page twice | Each item is at most one sale; pasting the same page again changes nothing |

Also: the whole import can be undone; a sale's "in 5h" says on hover whether its time is the site's, and how long after its last price change it sold.

## When it asks

Rares do share names: 283 items this league held five pairs. So it records a sale unasked only for a rare that was here when it sold, and is the only one
of its name or the only one at that price. It asks about:

- the same price, recorded more than 12 hours later;
- another price (chaos typed for divines, perhaps). Yes takes the site's price as well;
- several items it could be; a scrapped one; one added here after the sale;
- normal, magic and unique items, whose names say little.

A sale whose time came from the site is never moved again.

## Money

Correcting a time leaves the frozen price alone. A new sale is frozen at the snapshot nearest the moment it sold, not today's. One in a currency
without a rate stays in the list until a rate is added.

## Tried on the 2026-12-23 20:09 backup

44 of the listed sales (waystones and some others left out): 27 times corrected, 4 sales recorded, 13 not tracked, none to ask about. Of the 27, 17 had been
recorded more than an hour late, the latest 8 hours. Three of the four recorded were sales from December 20 and 22 never typed in.

## Limits

- The page goes back about three days: copy it at least that often.
- Times are read in this computer's time zone, as the site shows them, with the month in letters (English).

## Not built

- **AGENTS.md and docs/security.md** don't mention this import yet.
