---
title: Feedback round 2 — first real batch
created: 2026-09-18 12:45 CDT
source: verbal feedback while running the first real batch after round 1
status: implemented 2026-09-18
builds-on: docs/prds/2026-09-18/feedback-round-1.md
---

# Feedback round 2 — first real batch

The round-1 build was used for a real batch. Result pasting and matching
"kind of works" and the flow is right; these are the gaps that showed up.

## A. Result matching uses everything that survives crafting

Two Prismatic Ring bases at the same item level with the same implicit and
the same prefix text (26% increased Fire Damage) differed only in the suffix
roll (24% vs 23% Cast Speed). Matching by base + ilvl + implicit could not
tell them apart.

**Now:** a candidate base must share the base type, item level and implicit
roll (crafting never changes those); on top of that every base modifier line
still present in the result — template *and* values — scores a point. The
best-scoring base wins. A tie (or nothing plausible) still shows the toast
and the "Paste result" arming button. `baseMatchScore` in
`src/features/items/match.ts`; tests cover the twin-ring case.

## B. Manual price overrides survive market refreshes, and are visible

The user overrode Greater Essence of Opulence to 30 ex, then "Start
crafting" refreshed the market and the batch's craft-time snapshot went back
to 79 ex; the plan was applied at 80. Root cause: `refreshMarketSnapshot`
deliberately dropped manual rates ("a refresh means start again from the
market"). That policy was wrong: an override is a statement about a
currency, not about a moment.

**Now:** a snapshot keeps `market` (as fetched) and `overrides` (as typed)
alongside its effective `rates`. Refreshing replaces `market` and re-applies
`overrides`; the source becomes `mixed`. Pure merge logic in
`src/features/prices/overrides.ts` (tested). Overridden rates render with a
gold ring and a title quoting the market value; the rate editor offers a
"market" button per overridden currency that reverts it exactly. The editor's
hint reads `5.63 / div` instead of a bare `(5.63)`.

The two-snapshot rule is untouched: applications already frozen keep their
figures.

## C. Material prices editable from the variant

The variant detail shows a price strip scoped to the variant's standard and
situational materials (same `PriceStrip`/`RateEditor`), so "is this variant
worth it at *my* price for the essence" is answered where the plan is
defined. Overrides set there carry into every later batch (see B).

## D. Renaming is discoverable

Every click-to-edit text (craft name, variant name, batch label, notes) now
shows a pencil on hover. Renaming was already possible; nobody could tell.

## E. Highlight items that are good regardless of the wish list

A six-T1 ring sold for 75 ex because the grade only knows the desired
modifiers. Crafted rows (batch and inventory) now show a gold `✦ 6× T1/T2`
pill when every modifier is T1/T2 (≥ 3 mods), or `✦ 3× T1` when at least
three are T1, with a hover explaining why it deserves a market check.

## F. Base price editable in the crafting stage

The "Base as bought" line in a crafting row's detail is the same `PriceCell`
as in acquisition; a forgotten or wrong purchase price can be fixed without
reopening the batch. It freezes against the current snapshot.
