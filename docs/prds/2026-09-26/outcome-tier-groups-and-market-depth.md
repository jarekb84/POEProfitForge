---
title: Outcome tier groups and market depth
created: 2026-09-26 12:10 CDT
source: verbal request while setting up a new craft with several permutations
status: implemented 2026-09-26; groups renamed to builds by builds.md
builds-on: docs/prds/2026-09-17/craft-profitability-tracker.md
---

# Outcome tier groups and market depth

A craft often has permutations worth comparing before committing: armour
base against evasion base, three good modifiers against four. Price alone
doesn't answer "is this a market worth entering?" — how many listings a
search matches does: a thin market or a crowded one.

## 1. Listing count per tier, entered with the price

Each outcome tier records how many listings its trade search showed, and
when (`OutcomeTier.listings`). Typed, not parsed: the number is on screen
next to the price being read anyway.

- **A new tier is one keyboard pass:** name → Tab → trade link → Tab →
  listed → Tab → price (a letter switches currency: `4e`) → Enter. Count and
  price are optional; whichever is filled is recorded, the price frozen
  against the latest snapshot like any observation.
- **Re-checking is on the resting row:** a *listed* field next to *seen at*
  and one Record (or Enter in either) that saves whichever was filled.
- Shown in the tier table and in each variant's spread, dated by colour like
  the observed price. Only the latest reading is kept (market history is out
  of scope for v1).
- **Score is gone from the tier UI** — it was never typed. `minScore` stays
  on the record so any existing thresholds keep suggesting a tier in grading.

## 2. Optional group headings

`Craft.tierGroups` holds named headings in order; `OutcomeTier.groupId`
places a tier under one. Nothing changes for a craft with no groups.

- **+ Group** in the panel header adds one and puts the caret in its name.
- Each heading has **+ Tier** (adds a tier under it), rename, and a
  two-click × that removes the heading only — its tiers stay, ungrouped.
- A tier moves between groups from its edit row (a select, shown once any
  group exists).
- Ungrouped tiers come first, without a heading; then each group. The
  spread card shows the same headings (empty groups skipped).

## 3. Base searches among the tiers

A group can hold a search for the *base* itself (armour, armour/evasion, …)
so its listing count and price sit next to the results it becomes. A
**base** checkbox in the add/edit row (after the price; Space toggles)
marks it (`OutcomeTier.base`); the row shows a small *base* pill. Base
searches never enter the "Still profitable?" spread: not as rows, not in
multiples, margins or the best-tier badge. They don't feed the variant's
base cost either — that stays the variant's estimate or recent batches.

## Not done

- A pasted results page parsed for its count: tried first, dropped in favour
  of typing the number (simpler, and the trade site's wording couldn't be
  verified).
- Tier suggestion from the grade score is now only fed by thresholds set
  before this change; with no way to set one, it quietly fades out.
