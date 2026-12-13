---
title: Money as paid, one-offs from the row, a price toolbox
created: 2026-12-13 12:05 CST
source: two voice notes, day three of PoE2 1.0, with a handful of items recorded
status: implemented 2026-12-13
builds-on: docs/prds/2026-09-19/currency-display.md, docs/prds/2026-09-23/feedback-round-4.md
---

# Money as paid, one-offs from the row, a price toolbox

Day three of the 1.0 league, with the app deployed and in use. These notes
came from crafting batches and buying bases in three currencies. One
constraint governs the round: **no risk to stored data or to the money
math.** No schema version changes, nothing stored is rewritten, and every
money change is display-only or affects new writes only.

## What was asked

1. **A one-off material on one item**, without leaving the batch: a "+" on
   the row, a fuzzy search, one unit per pick.
2. **Change the variant's materials from inside a batch**: promote a
   one-off to the variant; edit the lists from the craft-time prices panel.
3. **Hover a material icon to see its name** at once (two runes look
   alike), and its current price after a longer rest.
4. **"Add another item"** on the crafting stage's paste box, subdued, on
   the right.
5. **A price toolbox** on the right, which folds away and stays as it was
   left: one row per material (the variant's, other variants', one-offs),
   with columns for its price in exalts, chaos and divines.
6. **Show a price as it was paid.** A base bought for 4 c showed as 4.5 c
   or 3.5 c later. Derive the conversions from the rates *at the time*, and
   check that those rates are stored.
7. **Explain the profit formula**, and check the normalization logic for
   anything odd.
8. **Store captures as deltas?** Last league's backup was 11 MB for ~260
   items. Evaluate, and hold off if it's risky.

## What was built

### Money reads at its own moment (6)

The stored figures were already right. Every `FrozenMoney` keeps the amount
and currency as typed, the divines at that moment, and the id of the
snapshot that produced them. A snapshot stores every rate, including
exalt and chaos, and is never deleted. The fault was in the display:
`<MoneyText>` stated every divine figure at **today's** rates, so 4 c of
last Tuesday's divines read as 4.5 c today.

The rule now (`ui/money.tsx`, noted in AGENTS.md's seams table):

- **A price paid or received** (a base, a sale, a search's observed price)
  shows as typed (`<MoneyAsPaid>`). Its hover gives the same amount in ex,
  c and div at the snapshot it was frozen against, plus that snapshot's
  `1 div = N c = N ex`.
- **A figure frozen at one moment** passes `at={snapshotId}`: a material
  application, a sale's value, a profit (the sale's moment), and an item's
  materials and total (its newest material's moment, `itemCostSnapshotId`).
- **Sums across moments** (a batch's, a day's, a league's totals) read at
  today's rates. They have no single moment to use. One exception: a
  batch's bases, when all were paid in one currency, total exactly as paid
  ("12 c").

Pinned by `features/items/accounting.test.ts` (a base, a material, a sale
and a later move in rates, through the repos) and `prices/readings.test.ts`.

**Found in review:** a base added mid-craft froze its price against the
batch's craft-time snapshot, which can be days old. It now freezes against
the league's newest snapshot, like the acquisition stage. Prices already
recorded are left as they are.

### How profit is computed (7)

```
profit = sale.divine − (base.divine + Σ qty × divineEach)
```

Each term is converted to divines **once, when it happens**, at that
moment's rates, and never again:

- the base at purchase (the newest snapshot),
- each material when applied (the batch's craft-time snapshot, refreshed
  deliberately; materials are valued at what they'd sell for then),
- the sale when recorded (the newest snapshot, refreshed if over 30
  minutes old).

So 5 c three days ago against a 2 div sale is `2 − 5 × (div per chaos
three days ago)`. Today's chaos rate is never used for an old cost. The
divine is the unit of account; it drifts against chaos and exalts over a
league, but every term is measured in divines at its own moment, so the
difference is what the craft made in divines. Two consequences are worth
knowing:

- While a batch is open, its materials price at the batch's craft-time
  snapshot. A batch open for days uses that day's material prices until
  "Refresh" in its craft-time panel.
- Totals (a day, a batch) are sums of divines from different moments.
  Below one divine they are stated in chaos or exalts at today's rate,
  which is presentation only.

### One-offs from the row (1)

Each craft row ends in a quiet "+". Click it, type a few letters, press
Enter: one unit lands on that item at the craft-time price, and a slot for
it joins the row (further clicks add more; × takes one back). The empty
search offers what the batch's other items already took. The variant is
untouched. The catalogue search is one component now
(`prices/CurrencySearch.tsx`), shared with the variant's plan editor. In the
smoke test's golden path.

### The variant's materials from the batch (2)

In the crafting stage's *Craft-time prices* panel, the one-offs the batch
used sit after the planned materials, priced alike, each with a "+" that
adds it to the variant's situational list (`addSituational`, which reads
the variant fresh and never lists a material twice). **Materials** opens both
of the variant's lists, the same editors as on the variant's page
(`VariantPlans`). Either change applies to the variant, so to every batch
of it, and the button's hover says so.

### Material tips (3)

A slot names its material the moment the pointer is on it. After ~0.45 s it
adds what one costs at the craft-time rates (ex · c · div · per div), how
many this item has had, and what they froze at (`ui/HoverTip.tsx`, a portal
so a row never clips it).

### Add another item (4)

A ghost button at the right of the paste box. It reads the item straight
off the clipboard when the browser allows it and the batch doesn't already
hold that exact item (a stale copy). Otherwise the next Ctrl+V is taken as
a new base. Before, a base of the same type as one in the batch was matched
as that base's result. The row opens with the buyout in its price cell.
In the smoke test.

### The price toolbox (5)

A "Prices" tab on the right of the batch page opens a sticky panel with
sections for the anchors, this variant, the one-offs here, and other
variants. Each material appears once, with one unit's worth in ex, c and
div at the batch's craft-time rates. The cell in the denomination the app
would use is lit. The first row converts any typed amount (e.g. a listing's
"35 c"). It stays open or folded across visits (a settings row), and the
page widens while it is open. Sections are pure and tested
(`prices/conversion.ts`).

## Deltas for captures (8): not done, and why

Measured on the 2026-12-06 backup (8.05 MB of minified JSON, 11 MB as
written):

| What | Size | Share |
|---|---|---|
| Price snapshots (133, of which 81 referenced; ~28 KB each, 450 rates × 2) | 3.71 MB | 46 % |
| Grades on results (current 0.84, earlier captures 0.76) | 1.60 MB | 20 % |
| Current results | 0.87 MB | 11 % |
| **Earlier captures (252), the delta candidate** | **0.79 MB** | **10 %** |
| Bases as bought | 0.55 MB | 7 % |
| Material applications, crafts, variants, batches | 0.34 MB | 4 % |
| The same file gzipped | 1.05 MB | (13 % of the original) |

Storing captures as deltas would save at most the 10 % row. It would
require every reader to rebuild an item from a chain, where one bad link
corrupts every later capture, plus a schema version and a backup migration
over live data. That isn't worth the risk mid-league. Size isn't pressing
either: IndexedDB allows a large share of free disk per site (gigabytes),
and a season ten times this one is ~80 MB.

If size ever matters, the cheap levers are elsewhere, in order of safety:
gzip the backup file (8×, no change to stored data); drop the
`market` copy from snapshots whose rates equal it; keep only the rates a
snapshot's league actually used. Each is its own decision and isn't scheduled.

## Deferred

- **Backup compression**, as above. Ask if the file size bothers you.
- **The toolbox elsewhere** (inventory, a variant's page). Built for the
  batch page first, as asked ("let's start with that").
- **Maintenance**: the last round was 2026-12-06, exactly a week, so the
  four checks aren't overdue. The hotspot watchlist was updated anyway
  because this round reshaped two of its files.
