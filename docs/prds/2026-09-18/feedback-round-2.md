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

## G. Same-day follow-ups: one item view everywhere

- **`ItemDossier`** (`src/features/items/ItemDossier.tsx`) is the single
  expanded view of an item: cost line (base + materials = total, sale and
  profit when sold), base as bought with its price and paste time, the
  result with every modifier, materials applied with frozen costs and times,
  and "What the grade matched". Read-only everywhere except in `crafting`
  mode (batch page), where the purchase price is editable and a material
  application can be removed. Used by the batch crafting rows, the
  inventory rows and the summary's item table.
- **Crafting rows show the sale price** ("sold 2 ex") when the item is sold.
- **Summary item table** gains a **Total** column between Craft and Sold
  for; rows expand (one at a time) into the dossier.
- **After pasting a result**, the matched row is the only one expanded and
  is scrolled into view, so what just landed is read immediately.

## H. Second batch: grading legibility, roll within tier, read-only closed batches

- **Affix never hides a hit.** `+1 to Level of all Melee Skills` landed as a
  desecrated suffix while the wish list had guessed prefix, so it was
  "missed". A desired stat is now matched wherever it landed (same affix
  preferred); the explain table shows the landed badge plus "(wanted P)".
- **Integer points.** Credit is `round(build% × tierFactor × 100)`; the
  score is the sum (× key multiplier). "0.153" reads as "15". The "/ max"
  is gone — the maximum assumes every wished-for mod on one item and is
  never reachable. **Outcome-tier `score ≥` values are on the new scale**
  (×100); existing tiers need re-setting. Grades carry `rulesVersion` v3 so
  the Re-grade button offers to redo old ones.
- **Roll within tier.** Advanced Mod Descriptions give each value's range;
  the roll position (0 = minimum, 1 = maximum, hybrids averaged) nudges the
  tier toward the next one by up to `ROLL_SPAN` = 0.5: a bottom-of-range T2
  is a "T2.5" and its factor is interpolated (0.70 instead of 0.85). A
  max-roll T2 still scores 85, a min-roll T2 70, a max-roll T3 55. The
  explain table shows "Landed T2.3", a roll bar with the %, and the factor.
  Fixed-value mods have no range and keep their integer tier.
- **Misses are a count** ("2 wanted, not on the item") that expands on click;
  hits are what the table is for.
- **Grade tone** follows the good-mod count / key flag, not score ÷ max.
- **Craft rows**: the cost column has a fixed width and the paste-result
  button sits after it, so costs line up whatever the name and pills to
  their left.
- **Closed batches are read-only**: no paste box or page-wide paste, no
  apply-plan, no +material or × buttons, dossier without price editing or
  removal. Reopen restores everything.
