---
title: Craft odds and expected value — know the hit rate before the batch
created: 2026-09-24 12:00 CDT
status: idea — not scheduled
builds-on: docs/prds/2026-09-21/modifier-classes.md, src/features/profitability/spread.ts
related: .claude/skills/poe2-craft-research/reference/crafting-mechanics.md (odds cheat sheet)
---

# Craft odds and expected value

Distilled from a long voice memo (2026-09-24) written after about a month and
~10 crafts. The one sentence version:

> Before starting a craft, I want to know how often a whole attempt lands a
> sellable result, what that costs on average, and whether the expected
> return beats it. Right now I craft on vibes.

## Shipped so far (2026-09-26): a hit chance you type

Before any of the stages below: a variant takes an optional **hit chance**
(a Craft of Exile estimate, e.g. 21 %). The Profitability tab then shows
chance of a hit and **cost per hit** (cost per attempt ÷ chance) under the
variant's costs, and weighs each tier's price against the cost per hit
rather than per attempt. Stage 1 would measure that chance from history
instead of asking for it.

Since 2026-09-27 (feedback round 6) the chance carries **what a hit is** and
the **Craft of Exile simulation** behind it. Still open: several chances per
variant, one per outcome (3 / 4 / 5 good affixes), each weighed against the
trade search that defines it. Deferred as permutation busywork (variant ×
search). Stage 1's measured rates by `relevantCount` would give the same
ladder from history without typing it.

## What the month of data says

- **Arc / mana-stacker rings is the only consistent earner** (~70–100 div
  over five batches: 20+, 20+, 15, 6, 6). It works because a *deterministic
  fix* (Perfect Essence of the Mind: remove one, add % max mana) turns a
  4-good item into a 5-good one about a third of the time, on a slot with
  steady demand.
- Other crafts are **one-hit wonders**: a single 20–50 div sale, the rest
  near cost or at a loss (Stone Fist, helmets, quarterstaff).
- The **Putrefaction desecration on boots** lost ~6 div: pure gambling, six
  picks from three offers, with few premium modifiers on boots.
- **Quarterstaff lesson:** with ~10 tiers per family, a "min level 50"
  currency (Greater exalt, Perfect regal) only cuts the bottom 3–4 tiers, so
  T6 is still common. How much the tier floor narrows the pool depends on the
  base. The vendored mod pool already knows this (`modpool.ts` has required
  levels per tier).
- **Low weights are brutal:** a premium family weighted ~100 against a pool
  of ~90,000 is ~0.1% per roll. You have to look at that before you commit.

## The questions, in the order they matter

1. **Break-even hit rate.** If an attempt costs `c` and a hit sells for `v`,
   the craft pays only if the hit rate is above `c ÷ v`, plus whatever the
   misses sell for. The worked example from the memo: an attempt of ~8 div
   (Astrid's Creativity 5 div, plus base and materials), a hit at 50 div,
   so it needs 16%+. At 10% it loses about 30 div per batch of 10. At a
   100 div hit it clears.
2. **Variance / bankroll.** At a 10% hit rate a batch of 10 whiffs entirely
   `0.9¹⁰ ≈ 35%` of the time, and two batches in a row whiff 12% of the time.
   With a ~150 div bankroll, a 60–80 div batch is half of it. The tool should
   say "chance this batch hits nothing" next to the EV.
3. **Hit rate itself.** From recorded history for crafts already run; from
   weights and a step sequence for crafts not yet tried.

## Proposal: two stages, cheap first

### Stage 1: measured hit rate from what's already recorded (small)

The Profitability tab already has cost per item (`variantSpread`) and a price
per outcome tier. What it lacks is **how often results land in each tier**.
Every graded item already has a score, and tiers already have "Score ≥"
thresholds, so:

- Per variant: the share of finished items (sold + scrapped + crafted) whose
  grade reaches each tier, with `n` shown next to it.
- **Expected value per attempt** = Σ P(tier) × tier price + P(miss) × average
  miss recovery − cost per item.
- **Break-even hit rate** for the top tier, next to the measured one.
- One step deeper: **sale price by relevant-modifier count** (`relevantCount`
  is already on every grade). This answers "if I hit six, how often does it
  sell for a lot?" directly from my own sales.

This needs no new data source. It stays one interaction deep on the
Profitability tab and follows the existing seams (grading, money, `live.ts`).
It is honest only with enough items, so show `n` and don't show a rate
below ~5 results.

### Stage 2: a forward odds planner (larger, needs weights)

For crafts not yet tried: define the **target** ("T1–2 ES flat or %, T1 MS,
one T1–2 res, one premium suffix") and a **step sequence** (base → perfect
transmute → perfect augment → regal → essence …), and get:

- P(success) per attempt, expected attempts, expected cost per success,
  P(zero hits in a batch of N).
- The pool shrinking as families land and tier floors apply, which is what
  Craft of Exile's simulator does. This one is configured by the craft's own
  variant materials, not a flowchart editor.

**The blocker is weights.** RePoE's spawn weights are all 1 (eligibility
only). Real estimates live on poe2db / Craft of Exile. Options:

- **(a) Hand-entered, few numbers.** Stage-2 math only needs the weight of
  each *target* family per side and the side's total weight. That's 5–10
  numbers per variant, copied from poe2db once and stored on the craft.
  Everything else comes from `modpool.ts`.
- **(b) The research skill scrapes poe2db weights** through Playwright into
  a pinned file, and a pure `odds.ts` module does the math, usable by both
  the skill and the app. This is the same split as the mod pool.

**Hard parts to decide before building:** conditional loops ("if the
desecration is bad, essence to remove it, repeat") and choice steps
(desecration pick-1-of-3, Abyssal Echoes 1-of-6). Monte Carlo over a small
step language handles both. A closed-form formula only handles straight
sequences.

## Game knowledge surfaced (for the skill's verified-facts log, after checking)

- Corrupted essences (Hysteria, Delirium, Horror …) are also remove-one /
  add-one, slot-specific, several div each.
- A **fractured** mod can't be removed, so a random removal on a 3-mod side
  with one fractured mod is 50/50, not 1/3. This makes the Astrid's
  Creativity + essence-juggling loop viable for fishing a desecration.
- Mark of the Abyssal Lord: desecrating an item removes that mod and puts in
  an unrevealed desecrated one (~300 ex).
- Runic Ward boots (Rune-forging plus Sovereign Alloy's increased Runic Ward,
  Essence of Horror's socket effect) sell at 50–100 div with 300–400+ ward,
  and the cheapest listings have ward + 35% MS + 40% res. Worth a research
  run. (The memo was cut off partway through this part.)
