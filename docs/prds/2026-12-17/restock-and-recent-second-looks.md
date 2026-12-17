---
title: Restocking from what crafting used, and "worth a second look" by recency
created: 2026-12-17 09:30 CST
source: one voice note (restocking before a session; the review panel a week into the league)
status: implemented 2026-12-17
builds-on: docs/prds/2026-12-15/sale-speed-review-and-trustworthy-pastes.md, docs/prds/2026-12-17/currency-exchange-revisions.md
---

# Restocking, and what just happened worth a second look

Two things from the summary page, which the user keeps open while
playing. No schema version: one new settings row (`summaryRestock`, the
restock list's fold).

## What was asked

### Restock

The user stocked up by hand the day before, going through tabs to work
out what they had been using. A session runs two to three hours (craft,
improve the few good hits, price everything, revisit surprises), and
running out of a material mid-session means waiting on a buy order or
paying the sellers' premium, usually in hour three. But stock bought
ahead of a falling price is money lost: a buffer of 50 Greater Exalted
for a batch that uses 40 is right, 200 is not.

1. **Every material used** over the **last day, three days and seven
   days**, side by side: a day says what's in hand now, three days what
   paused for a day or two (a batch still selling, the market not
   right), seven what may be fading but is worth remembering.
2. **Across everything**, and **by craft or batch** (to stock for one
   craft when a material is falling).
3. **Price trends**, as on the exchange: sparklines, and the change over
   a day, a week and a month.
4. **Is today a good day to restock?** Today the lowest of the week, when
   the price moves up and down.
5. **A weekly cycle?** Are materials cheaper midweek than at the
   weekend, or the reverse?
6. **Falling prices:** keep only the next batch's worth, or a day's.
7. Put it on the summary page, as a section below the others; it can
   move later.

### Worth a second look

8. **Stale stock, its own list:** unsold items sitting for days. The
   user cuts prices a little once or twice a day; three days unsold
   calls for a bigger cut.
9. **Recency.** The counts only grow (14 quick, 28 slow a week in), so
   the panel stopped being looked at. What matters is what happened in
   the last hour (while playing), twelve hours or a day (back from
   away). The folded line should make the eye jump when there's
   something new, without a three-by-three grid.
10. **Open, show the last 24 hours**, with a quiet way to load more.
    Keep it folded by default and keep the counts the user liked.

## What was built

1. **Restock** (`features/restock/`), last on the summary, folded by
   default (the fold is remembered). A table of every material applied
   in the last week: Day, 3 days, Week (rolling from now, each
   application by its own time), Price (the league's latest snapshot),
   Trend, Keep. Most spent first. Folded, it reads "N materials used
   this week · K at the week's low".
2. **Everything / By craft / By variant / By batch** tabs; grouped,
   each group has a heading with when it was last used, most recently
   active first. Groups render through `VirtualList` (a `<tbody>` each).
3. **Trend:** the exchange's sparkline with `1d · 7d · Nd` changes.
   `ui/trend.ts` gained the month figure (30 days, or as many as there
   are past seven); a sparkline shows it only when asked (`month`), so
   the exchange is unchanged.
4. **Signals** (`reading.ts`, pure, tested): *falling* (10% down over
   the week, or 20% over the month and still down this week), *week's
   low* (today at the low of a week that moved at least 5%), *rising*
   (10% up), else steady. Falling wins over a low: a low in a slide is
   not a dip.
5. **Weekday pattern:** each complete day against the seven days
   centred on it (so a slide doesn't read as every day being cheap),
   averaged per weekday; shown once every weekday has two readings
   (about three weeks), per material on the Keep cell's hover and
   across all materials under the table. Under 4% cheapest to dearest
   is "no weekday pattern". Until then the footnote says how many days
   there are.
6. **Keep on hand:** a crafting day's worth (the week's use over the
   days it was used on), never under the biggest batch this week; three
   days' worth at the week's low; only the biggest batch while falling.
   The hover says which rule and why. A row opens the exchange drawer,
   the same one a toolbox row opens.
7. Prices are fetched only while the list is open: one poe.ninja
   details request per material, cached five minutes (the exchange's
   `fetchPairHistory`).
8. **Stale** is a third kind beside quick and slow (`saleSpeed.ts`):
   unsold after three times the craft's usual time, but never under a
   day (the daily repricing is the normal loop) and never over three
   days, so a craft without five sales yet is covered too. Waiting stock
   no longer counts as slow. Its mark on a row is an amber hourglass.
9. **Every flag has `at`**, when it became worth a look: the sale, or
   the moment the wait crossed the line. Folded, each kind is a mark:
   its count from the last day (stale: all of it, since every stale
   item still wants a cut), and how long ago the newest was. A mark is
   gold within twelve hours, amber with a glow within the hour, plain
   up to a day, absent otherwise. The hover breaks it down by hour,
   twelve hours and day. The all-time counts stay, quiet, after them.
10. **Open:** tabs Sold quickly / Slow to sell / Stale, the last day's
    newest first with a When column; "Show N older" brings back the
    rest. Stale is sorted longest waiting first.

Tests: `restock/usage.test.ts`, `restock/reading.test.ts`, the stale and
recency cases in `summary/saleSpeed.test.ts`, the month in
`ui/trend.test.ts`. `e2e/summary.e2e.ts` drives both views over seeded
data relative to now and a mocked price history (`mockPrices` now takes
one).

## Questions answered

- **Weekends dearer, or midweek?** Nobody can tell yet: the league is a
  week old and a weekday pattern needs about three weeks of daily
  prices. The restock list works it out by itself once there are
  enough, per material and across them all.
- **Do crafting materials fall over a league like most things?** The
  month change on each row will show it. A week in, the trend reads
  over the days there are.

## Deferred

- **What's already in the stash.** Keep is a target, not a shopping
  list: the app doesn't know what you hold, and acquisition tracking is
  out of scope for v1. Typing in what you have, to get "buy N more",
  is the natural next step.
- **A reprice doesn't clear stale.** An item is stale by time listed,
  whatever cuts it has had. If cutting it should restart the clock,
  that's a rule change in `saleSpeed.ts`.
- **The thresholds are constants** (10%/20%/5%, three days, a day to
  three days) at the top of `reading.ts` and `saleSpeed.ts`, not
  settings. Tune them once they've been used for a while.
- Weekdays are poe.ninja's (UTC) days, not local evenings.
