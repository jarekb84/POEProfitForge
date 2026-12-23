---
title: Weighted pricing — build weights, a price ladder, and a pricing step
created: 2026-12-22 22:00 CST
status: proposed — agreed direction, not started
source: three voice notes after the 1.0 projectile-gloves batch, a Solved Exile weighted trade link
builds-on: docs/ideas/pricing-high-value-items.md (the evidence), docs/prds/2026-12-17/pricing-flow-price-check-and-time-spent.md, docs/prds/2026-09-26/builds.md
---

# Weighted pricing

## Goal

Pricing takes about half of every batch and still comes out wrong (gloves: 425 div asked, 190
received). Halve the time, and make the first number the user sees a sensible one.

- **Measure:** the pricing phase in "Time spent", and sale ÷ first ask, both already recorded.
- **Not a goal:** predicting prices, or finding new crafts.

## What the user decided

- Score items by **weighted sums** (weights from Solved Exile), so an item's score and the trade
  site's score are the same number.
- Weights are **per build**. Gloves start with Ice Shot (85% of Deadeye bow builds by the user's
  reading of poe.ninja) and Fubgun's fire Gas Arrow; Poison Pathfinder third if a good example turns up.
- A **pricing step** in the batch, with one-click searches already set to the item's score.
- **Record why** an item was priced as it was, for repricing later.
- **Everything existing keeps working:** classes, grades, saved searches. New crafts use weights;
  old ones move only when the user moves them.
- Saved searches can be **reordered**.
- Path of Building companion app: later, not in this plan.

## How pricing would feel

1. Finish crafting, press **Start pricing**. Rows sort by best score.
2. A row opens with the suggestion first: **"Ice Shot 25–32 · Gas Arrow 14"**.
3. If there's no fresh price near this score, the row offers **Check** instead. It opens trade
   with that build's weights and "at least this score". Type the **third-cheapest price**, Enter.
4. The suggestion fills in. Enter accepts it, or type another. The next row opens.
5. The next pair with a similar score needs no search: it reuses the price from step 3.

**The ladder fills itself.** Each check is one rung (score, price, time). Nothing is entered up
front except weights. Three builds × two gates × five rungs would be 30 searches, so rungs are
only made when an item needs one.

## Rules

**Score**
- Sum of value × weight over the item's modifiers. Flat damage uses the average of its two
  numbers. Unlisted modifiers count 0.
- Scores compare only within one weight set. The same character gave +projectile levels a weight
  of 50.6 in one export and 105 in the next, so new weights start a new ladder.

**Gate**
- One must-have modifier with a minimum (+2 projectile levels; % maximum mana on Arc rings).
  +1 and +2 have separate ladders. Sales show a real gap that the weights understate.

**Suggestion**
- Among items scoring at least S, the cheapest ask can only rise with S. So an item sits between
  the rung below it and the rung above it.
- Suggest 10% under the rung at or below its score, rounded (nearest 5 above 30 div, nearest 1
  above 5). Show the range up to the next rung.
- Several builds: the highest suggestion leads, named by its build.
- A rung is fresh for 12 hours, or 2 hours while pricing a batch if the item is over 20 div. Older
  rungs are shown as stale and never suggested silently. Never use a rung from another league.
- No maximum score in the search. Cheapest-first already hides the 300-div listings, and a better
  item that costs *less* is exactly what the user must see.

**Repricing**
- Same row, same check. Without a check: suggest a cut of 10% after 12 hours, 20% after a day.
  These are starting guesses.
- Show what the last price was based on.

## Trade links

Checked on the user's own links, locally, without contacting the trade site:

- The last path segment is base64url of gzipped JSON: `{status, stats, filters}`. Count links and
  weighted links both decode. All 26 modifiers in the weighted one matched the vendored data.
- Weighted groups are `type: "weight"`, each filter `{id, value: {weight}}`; the group's
  `value.min` is the score floor. Groups and filters can be `disabled`: **ignore those**.
- A link re-encoded with a new minimum decodes back correctly. **Whether the site opens it is
  untested**; see Before building.

**Solved Exile links carry the user's own character.** The sample requires armour ≥ 260, evasion
≥ 222, level ≤ 93, attribute limits, fire resistance ≥ 11 and chaos resistance ≥ 13. Buyers don't
share those. On import, keep item type and weights, and switch the rest off (visible, one click
to restore). Otherwise the ladder prices "gloves that fix my character".

The format is undocumented. If a link doesn't decode, it's kept as a plain link, as today.

## What changes

**Records** (all optional and additive; decide on a schema version when building)
- `Build.weights`: source link, date, `[{statId, ref, weight}]`, kept filters, gate.
- `Build.ladder`: rungs `{gate, score, price: FrozenMoney, at, listings?, weightsId}`. Append only,
  which also gives price history.
- `ExpectedPrice.basis`: suggested price, build, score, the rungs used, whether it was accepted.
  It hangs on the existing asking-price history, so repricing keeps every reason.
- `BatchStage` gains `"pricing"` between crafting and done.

**Code**

| Where | What |
|---|---|
| `src/knowledge/trade-link.ts` (new) | Decode, describe, re-encode a trade link. Native `DecompressionStream`, no dependency; cap the decoded size. |
| `src/features/pricing/` (new) | `score.ts`, `ladder.ts`, `suggest.ts`, `match.ts` (pure, tested); `PricingStage.tsx`, `PricingRow.tsx`; `ladder.repo.ts` |
| `features/builds/` | Paste weights on a build; reorder searches; names described from the link |
| `features/batches/` | The stage. It's read in `BatchPage`, `BatchList`, `BatchMeta`, `CraftingStage`, `batch.repo`; "open" checks compare with `"done"`, so they already hold |
| `features/grading/` | Untouched. The weighted score is shown beside the grade |

**Saved search names.** The user can't name searches well because the query keeps changing. So
describe them from the link: "**+2 projectile · 3 of 12 · evasion gloves**", modifiers on hover,
the typed name kept as an optional label. If a search is edited after its last price, mark the
price as belonging to the old query.

## Order of work

Each step is useful alone and leaves `npm run check` green.

1. **Groundwork:** the search editor out of `TierRow.tsx` (361 lines, and its hotspot sign has
   appeared). The stage-to-colour mapping, duplicated in `BatchPage` and `BatchList`, into one place.
2. **Trade links:** decode, describe, re-encode, with tests on both link kinds.
3. **Builds page:** described names, reordering.
4. **Saved prices where you price:** "passes +2 & 2G: 18 div, 3 days old", from today's searches.
   This alone would have caught the gloves mistake.
5. **The pricing step.**
6. **Weights on a build**, personal filters switched off, a gate.
7. **Score, Check, ladder, suggestion**, with the reason recorded.
8. **Repricing** from the ladder.
9. Backup round trip, an e2e test of the pricing step, screenshots, docs, version bump.

**Decision point after 7.** Compare suggestions with real sales after about 20. Weights replace
classes as the default for new crafts only if they win.

## Tests that matter

- Score against a sum worked out by hand, including flat damage and disabled groups.
- A suggestion never uses a stale, other-league or other-weights rung.
- +1 never reads a +2 rung.
- Rungs out of order (a lower score priced higher) don't produce nonsense.
- Old backups import unchanged; new fields survive a round trip.
- An undecodable link still opens.

## Before building: three checks for the user

1. **Does a generated link open?** This is the sample link with a minimum score of 180 added.
   Click it once: the page should show "Weighted Sum" with 180 as its minimum.
   https://www.pathofexile.com/trade2/search/poe2/Conquerors%20of%20Wraeclast/H4sIAAAAAAAACpWV227bMAyG30XXhkFS1MmvMhSBlqipAMdOZTlrUfjdB6dFlmJmgObGMeWPP0lR1IeaaqzzpLoPNZ5rHgfVqSnt5xJ_90ktzXV9Ut2vD1Xfz0l16k_Kx5eqGvWc-5rK51o-qE6lt3Of97m2K7NDAtKA1mnVqEvs57SKfNEdglmWZhMkcOytDYxbILWkJVK7gD4E9mZTsg2ipDbaOAt2M1ZqWSStR60J2G2B3HqJQ68DOGu3QWzNgyRNsFaT55-SqEETeyCBFJNE4zRqcFYAHYqkM8xsjLHbpHZimqDJBLDe_1STwTqwxFKasqbxjjVat9k-0LoHm2KM9cQBg4CKjWC0J0YGoUDAcgdRQCC0mwWCltmK7c4GGciSkCiyvC2GtLcubB8xaJHEgDWFoNkBbx4yaMGbB1UCNsBCqmDlcxZCQFxrLMSLYqpI7E0AgB-TDIZAO2EOQYv-bmvOU5oPY_v52NWxxn431ZKGY30RcEfL8nS3dMqD6tDD1enXmI7DYWtGb6k955J2JU15qnHYJ_WfZ3wc7f4ljtNDB3pZntaIb-F8hrm7e7_7u481Hcfy_u1SiuU0zqU99uMlTevFVGLJ9fs3wzjMQ36dk1qWpVGnPO0FiVMuZSzp8A1_jv30hZb0KpD9pb86iG-qC_p6QZabwfilUYf0djOgXS15qP8s6xBZGpVe53w-paEKOrHcykcWVuDyz0C0rL-_r7DI3b4HAAA
2. **Does the site's sum match ours?** Find one of your own listed pairs in a weighted search and
   note the sum it shows. Desecrated, crafted and fractured modifiers are the risk: the site may
   not count them under the plain modifier.
3. **Copy instead of OCR.** On a results page, select the first few results, copy, and paste them
   to Claude. If price, sum and age come through as text, Profit Forge can read a paste exactly.

## Reading results: paste first, OCR maybe

OCR in the browser is possible (Tesseract runs as WebAssembly) but it's a heavy dependency, and
the trade site's small-caps font on a dark background invites errors in the numbers that matter.
Copied text has no such errors. Since a check needs only *one typed price*, build typing first,
then paste if check 3 works. Revisit OCR only if neither is quick enough.

## Deferred

- **Path of Building companion:** weights for several builds without Solved Exile. Its output
  should be the same weights record, so nothing here changes.
- **meetthemarket ratios:** type "above" and "below", see "5× the usual rate". Useful for finding
  crafts and checking weights; not needed to price.
- **Retiring classes, grades and build %:** only after the decision point.

## Open

- Weighted link for an **Ice Shot** character (import one, e.g. from a guide or poe.ninja).
- Weighted link for an **Arc mana stacker**. Rings have well over 100 recorded sales, so they'd test
  this idea far better than nine gloves. Best done before step 6.
