---
title: The currency exchange after a day's use — the game's ratio, the batch, a buy order read at a glance
created: 2026-12-17 00:30 CST
source: one voice note and eight screenshots (the page and the drawer in use; the game's order box and order book)
status: implemented 2026-12-17
builds-on: docs/prds/2026-12-16/currency-exchange.md
---

# The currency exchange after a day's use

The user used 1.9.0's exchange tool for real purchases (Omen of Greater
Exaltation, Neural Catalyst, Greater Exalted Orb). They liked the drawer
("feels really really decent") and the nearby ratios ("chef's kiss").
The rest is what got in the way.

No schema version. The `exchange` settings row gains `exPerChaos` and
drops `target`; the defensive read handles both.

## What was asked

1. **Exalts per chaos is its own market.** Don't derive it from the other
   two: at 205 ex and 27 c a divine it read 7.59, while the pair traded at
   7.38.
2. **Sparkline changes over the last day and the last week**, not since
   the league began (↑436% says nothing). Make the window clear without
   noise.
3. **The gold column** marking the buy order's currency wasn't readable
   as that. Find another way.
4. **The buy order section took "a hot minute"**: too many words. Have a
   design subagent try to "project" the same information differently.
   Remove "How many do you want?" and "Closest to N". Keep the wrapping
   grid of whole orders, with **both icons on each** (want and have have
   been typed flipped before). Emphasize that a seller needs a batch of N
   to fill once.
5. **Cheaper / Sooner: keep, highlight more**, and show each one's
   **in-game ratio** (`1 : 2.20`) so it can be placed among the game's
   competing buy orders.
6. **A row with the order's ratio as the game prints it** (`1 : 1.14`),
   to match the tool to the game by eye.
7. **Too spaced out** on the full page; the drawer's density is right.
8. **Drawer:** a horizontal scrollbar (a sparkline spilled out). Fewer
   digits (0.00963 div is too many). Default the relative price to
   exalts, remembering the last pick. Icons instead of "ex c div" on the
   toggle; call it the relative price.
9. **Question:** why did "Cheaper" disappear after taking "Sooner" a few
   times?

## What was built

1. **Three typed rates.** `1 c = [7.38] ex` is an input like the other
   two, defaulting to poe.ninja's own chaos→exalt pair. Every rate's
   market figure is now its exchange pair, with the snapshot as fallback.
   A cost converts along the direct pair between two currencies, never
   through divines (`ratio.ts` `convert`, tested with 7.38 against the
   implied 7.59). The rates logic moved to `useSpot.ts`.
2. **Sparklines** draw the last seven days and read `1d ↑2% · 7d ↓14%`.
   Early in a league it says how many days it covers (`5d`), never "7d"
   over five. Hovering lists each day and notes that today's reading is
   still forming. `ui/trend.ts`, tested.
3. **Choosing the currency.** "Pay with" icon buttons on the Buy order
   heading, with a green dot on the cheapest. In the table, the chosen
   column gets a gold rule and "▼ order"; clicking a column header still
   picks it.
4. **Buy order, shown three ways the game already uses** (the subagent's
   design, adopted nearly whole):
   - **The game's order box:** `I want 10 [item] · 1 : 2.10 · I have 21 [c]`,
     with a `batch 10` pill and one line: "A seller needs 10 [item] to
     fill it once. Closer to 1 fills sooner."
   - **Fill more, pick a ratio:** a ladder sorted like the exchange's
     order book, dearest on top and yours outlined. Each row has its
     in-game ratio, `5 [item] for 11 [c]`, a batch bar (shorter is
     better), the batch, ±%, and a sooner (gold) or cheaper (green) pill.
     The row is the button.
   - **Whole orders at 1 : 2.10:** sixteen, each with both icons.
   - Gone: "How many do you want?", "Closest to", the long sentences,
     `ordersAround`.
5. See 4.
6. **An "In game" row** in the table: `1 : 1.14`, `3.90 : 1`, `30 : 1`.
   The game's format, inferred from its screenshots: 1 on the item side
   when paying more than one each, else on the payment side, two
   decimals, none when whole. `gameRatio`, tested.
7. **The page** is held to 900 px, and the table no longer stretches.
8. **Drawer:** no sideways overflow. The market figure sits over its
   sparkline, the changes under the line, and three paying columns fit.
   Costs read to three significant digits from one up and two below it
   (`0.0096`). The unit toggle is icons, labelled "Relative price in",
   exalts by default.
   - "Fills" is renamed "Batch" in the table: one word for one idea,
     everywhere.

## Questions answered

- **Where "Cheaper" went:** a suggestion must fill in a *smaller* batch
  than your order and sit within 5% of it. Each "Sooner" taken shrinks
  the batch, which leaves fewer candidates. At 7 for 8 (1.14), the only
  cheaper ratio with a smaller batch is 1 : 1, which is 12.5% cheaper,
  outside the window. Nothing was lost; there was nothing close left to
  offer.

## Deferred

- **Unverified:** whether the game rounds a ratio like 31/8 = 3.875 to
  3.88 or 3.87. The tool rounds half up; check it in-game.
- From the first round, still deferred: traded volume, the order book's
  crowding, gold fees, a full-size chart.
