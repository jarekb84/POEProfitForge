---
title: Prices that slide, a repricing shelf, and returns over time
created: 2027-01-01 15:50 CST
status: implemented (1.27.0; after use 1.28.0 to 1.30.0)
source: a long voice note; the backup of 2027-01-01 21:14; a design sub-agent's three mockups
builds-on: docs/prds/2026-12-31/returns-and-craft-next.md, docs/prds/2026-12-15/projected-ranges-and-toolbox-quantities.md
---

# Prices that slide, a repricing shelf, and returns over time

## What was asked, what was built

| Asked | Built |
|---|---|
| My rate of return across everything, by the Returns page's dimensions | **Overall**, on top of Returns: one row of the same eight figures |
| How it changes, a timeline per day, several things to plot | Each figure is a button that plots it, by day or week, with the last seven days drawn through |
| A projection that drops with time on the market, not a fixed 50 to 100% | A price schedule, at three paces. Every projection uses it: tiles, batches, rows, returns, Craft next |
| Rules from the sales data, slower for dear and well graded items, faster for misses | See below. Price decides the pace; grade lifts a cheap item out of the fast one |
| Inventory as a repricing page, laid out like the merchant tabs; keep the table and Import sales | **Reprice**, the inventory's first tab. The table is Unsold; Import sales is on every tab |
| Name, base, time for sale, time since the last reprice, the new price or "too early"; one click | The tile. Also: type another price, keep it, set a whole section at once, undo |
| Item class as a grouping | A section each, from the item's own text. Nothing to enter |

## What the sales say

320 sales with an asking price, 14 to 31 December. What the middle one fetched of its first asking price:

| Sold after | 0–4h | 4–8h | 8–12h | 12–24h | 24–36h | 36–48h | 2–3d | over 3d |
|---|---|---|---|---|---|---|---|---|
| All | 100% (70) | 100% (35) | 91% (37) | 69% (58) | 44% (37) | 30% (25) | 24% (26) | 6% (32) |

What tells a fast item from a slow one? The error in guessing a sale's share from its age, on sales left out of the fit (five folds,
eight shuffles), in all and weighted by price:

| Curves | Error | By price |
|---|---|---|
| One for all | 0.118 | 0.139 |
| By grade, in thirds of its variant | 0.118 | 0.135 |
| By price first asked: under 2, 2 to 20, 20 div up | 0.111 | 0.111 |
| The same, a cheap item graded in the top third at the middle pace | 0.111 | 0.111 |

So grade alone added nothing that one curve didn't have; price did. The last one is used: as good, and it keeps a good item that was
priced low from being dumped. The curves are rounded to 5%.

**Backtest of the projection.** Every 12 hours from 15 to 30 December, the priced stock then unsold, against what it went on to fetch:

| | Outcome in the range | Low end's average miss |
|---|---|---|
| 50 to 100% of the asking price | 7 of 30 | 39 div |
| 50 to 100% of the price by then | 15 of 30 | 19 div |
| The same, only stock since 20 December | 9 of 22 (3 before) | 18 div (44 before) |

The curves were drawn from the same sales, so this flatters them a little: fitted on sales before 20 December and tried on items listed after, a curve's
error was 0.15, against 0.38 for the full price. Most misses are old leftovers that fetched a few divines more than said.

For Returns: a day after a batch's last listing it came within 0.21 div an item of the end (0.38 before), leaning neither way.

## The rules

- **Pace**, by the price first asked: cheap under 2 div (unless graded in the top third of its variant, or craft while the variant has
  under 10), dear from 20, the rest between.
- **Now**: the asking price times the schedule's share now over its share when that price was set. A cut made as suggested changes
  nothing, a price held higher slides on from higher, and one put up starts the clock again.
- **A cut is due** four hours or more after the last change, once the price by then rounds to a lower one. Steps: 25 from 200 div, 10
  from 100, 5 from 30, else 1; under 3 div in chaos (5 from 20, else 1), then exalts.
- **Just done** lasts ten minutes, as a correction does: the tile stays in its column with Undo.
- **An hour** in Overall: what the batches worked on that day make, each shared over its days by time spent. Not that day's sales over that
  day's work, which would be endless on a day without work.

## Decisions

- **Suggested prices follow the sales, not the schedule sketched in the note** (half after two days for most items, two or three for the
  best). Sales past a day went for less. Every figure can be typed over in Settings, beside what sales fetched.
- **The shelf, of three layouts.** A table grouped by price was calmer but one long list; tiles for due items only split each column into two
  alphabets.
- **Nothing is written by itself.** The asking price stays as typed; what it has slid to is worked out when shown.

## To watch

- Once prices are cut as suggested, shares sold repeat the schedule: it can't prove itself. What will tell is how many sell within hours
  of a cut, now that cuts are recorded (one in 320 was before). That is the data for tuning steps.
- 42 dear sales set the slow pace, 12 of them from 50 div up.

## After the first pass (1.28.0)

| Asked | Built |
|---|---|
| Two rings were missing from Reprice; they had no price. A reminder, shown only then | A block over the shelf names them, each with the cells to price it. The line that said so before went unnoticed |
| At most 10 items in a column, a full one broken about in half; about six columns or more | Columns follow the stock: over 10 is cut at the round price nearest the middle. Under six columns, one over five items is cut too. Over 10 at a single price go on by name. The 19 rings in 50–100 are 9 in 50–60 and 10 in 60–100 |
| Rings and gloves as tabs of their own inside Reprice, visibly connected | A folder's tabs: the open one and its shelf share an outline. Of two mockups; the other put them down the side and cost a column |
| The card was far longer than its content | A list that got shorter kept its old height, everywhere in the app. Fixed in `ui/VirtualList.tsx`, held by `e2e/scale.e2e.ts` |

First evidence: a Mnemonic Ring up for 2.8 days, first asked 90 and lately about 50 in the game, sold within ten minutes of the suggested
cut to 29. It says 29 was not too high, not what it would have fetched the day before.

## Rounds (1.29.0)

| Asked | Built |
|---|---|
| Ten in a column is still too many: five, more at one price, up to twelve columns, then six, seven | So. The 50 to 100 column of ten is 50–65 and 65–100; the seven at 45 are one column, "45" |
| How far a price has dropped, without the noise | "−10%" after the age, where "cut 29m" was; the hover has both prices and since when |
| A suggested time for the next round, grouping what is due about then, never at 4 in the morning | Planned rounds up to bedtime and the morning's. Each tile says which one takes it, not how many hours to hold |
| "I'm doing one now": what makes sense to price? | **Reprice now**: whatever is due sooner than halfway to the next round |
| One, two or three more today | Rounds until bed, 1 to 4; unasked, one for about every four hours left |
| In the toolbox, on a tab, on every page, with Import sales | Both. Pasting copied sales works on every page too |

**The rule.** A round sets the price that is right for the middle of the wait until the next one. What comes due in the first half of that wait is
taken along, the rest waits. Before bed at 11, with the morning's at 9, that is whatever comes due by 4. No price is touched twice within two hours.

**The times** are those at which the listed prices stray least from the schedule until morning, on the half hour, bedtime fixed. For the shelf as it
stood at 4:25 in the afternoon: 7 PM (20 prices) and 11 PM (24). With one round, 11 PM; with three, 6:30, 9 and 11.

**A fault found on the way.** Each suggested price is a rounded one, and the slide went on from it. Cut at every chance, a 90 div ring came to
18 after three days where the schedule says 27. A cut now keeps the figure it was rounded from and the moment that was read for
(`ExpectedPrice.slid`, optional), and the slide goes on from there. Cuts made before this go on from their rounded price.

**Not settled:** whether a cut before bed sells more overnight. Each sale's time and the cuts before it are recorded; compare after a week or two.

## One line, and sales from anywhere (1.30.0)

| Asked | Built |
|---|---|
| The last two of twelve columns wrapped under the rest: fit them, at ten if need be; a wider page is fine | The inventory may be 1,680 px wide, the other pages still 1,280. Tiles narrow to 126 px before anything gives; then the smallest neighbouring columns join, then columns hold more. With the toolbox open, one line from about 1,700 px of window; under that, two of equal length |
| Import sales always at hand, as an icon by the prices or the toolbox | An icon left of the prices in every page's heading, the one place for it now. A toast says what was recorded, with Undo, or Check when a sale needs an answer |
| The two times in the toolbox broke over two rows, the evening first | Day starts, Bedtime: side by side, in the day's order, each under its label. The list no longer repeats the round in the headline |

## Not built

- Tiles at the exact place in the stash: it would mean placing each by hand. Kind, price column and name come from what is known.
