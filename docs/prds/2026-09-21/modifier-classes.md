---
title: Modifier classes — premium, good, okay, filler, trash
created: 2026-09-21 21:30 CDT
source: verbal feedback after selling the first rings and helmets; sold-item examples (a 4-good ring that lost 50 ex, a 3-good ring that sold for 13 div, a 4-good flameblast ring that lost 64 ex)
status: implemented 2026-09-21
builds-on: docs/prds/2026-09-18/feedback-round-1.md §E, docs/prds/2026-09-19/feedback-round-3.md §A
supersedes: the key-modifier flag and multiplier
---

# Modifier classes

## Why

The grade said "4 good · 4 wanted · 181" about a ring that sold at a loss,
and "3 good · 6 wanted · 198" about one that sold for 13 divine. Build usage
% was the whole of desirability, so a T1 *increased item rarity* at 70 %
of builds earned 70 of those 181 points — but rarity only *enhances* an item
that is already good. Meanwhile *% of armour applies to chaos damage* sits on
2–3 % of builds because it is rare and expensive, and landing it beside two
armour prefixes is a ten-divine helmet. Build % is a fine signal of the meta
(life beats a resistance), but it is not what makes an item.

What makes an item, in the user's words:

- **Premium** — the modifier you go out of your way for; what you would want
  on a magic base before regaling it. Two or three of these *make* the item.
  Both armour prefixes on a helmet; flat and % mana on a mana-stacker ring;
  flat damages on a weapon; +levels to melee skills.
- **Good** — used by many builds, T1/T2 makes it worth having. Life. Rarity.
- **Okay** — a good modifier that landed T3/T4. Useful, not valuable.
- **Filler** — attributes, a low-tier good, a T5 life. Better than nothing;
  a sixth relevant modifier still lifts the item.
- **Trash** — reduced attribute requirements, light radius, stun. Anything
  not on the list.

And two relationships that no per-modifier number captures:

- Several premiums together are worth more than their sum (both armours; the
  rarity that pays only on a good item).
- The count of relevant modifiers is a multiplier on the whole: six relevant
  with one filler beats four relevant; three relevant is worth *less* than
  the arithmetic says.

## The model

### Configured class (the wish list)

`DesiredModifier.class`: `premium | good | filler | trash`. Replaces `key`.
Defaults to `good` when a row is added by hand (anything with a build % is
good), `filler` when seeded from the base pool (§ Seeding). A modifier not
on the list is trash. `Craft.keyMultiplier` is gone.

The research table's Key column becomes a four-segment control coloured
like the game: premium = unique orange, good = rare yellow, filler = normal
white, trash = red. One click sets it; position and colour both read.

### Effective class (what landed)

The tier decides what a landed modifier really is. Bands are absolute on
the game's tier number, nudged by the roll as before (`effectiveTier`):

| landed at | premium → | good → | filler → | trash → |
|---|---|---|---|---|
| T1–T2 | premium | good | filler | trash |
| T3–T4 (or no tier data) | good | okay | filler | trash |
| T5 and worse | okay | filler | filler | trash |

One step down per band. "Okay" is only ever an effective class. Relative
position in the family (bottom 20 % of a 10-tier family) needs family
sizes, which the RePoE data now provides — a follow-up once the absolute
bands have been lived with.

### Score

```
credit(mod)  = round((classPoints[class] + buildPct) × tierFactor(effectiveTier))
               classPoints: premium 120 · good 30 · filler 10 · trash 0
               buildPct unknown → 0

premium credits × premiumSynergy[n]   n = effective premiums landed: 1 → ×1, 2 → ×1.5, 3+ → ×2
score        = round(Σ credit × relevantMultiplier[r])
               r = landed modifiers whose effective class is not trash: ≤3 → ×0.8, 4 → ×1, 5 → ×1.25, 6+ → ×1.5
```

Build % stays in the arithmetic with real weight — it is the meta — but it
is added to the class base, not multiplied through it, so a 3 % premium
(123) still clears a 90 % good (120), and within good a 64 % life (94)
beats a 35 % resistance (65). The tier factor is unchanged (T1 1, T2 0.85,
T3 0.55, T4 0.35, worse 0.2, unknown 0.7) and the roll still nudges it. The
raw value never enters: a +5 levels and a +45 % resistance are both "a T1".

The points table makes the effective-class ladder consistent on its own:
premium at T3 (0.55 × 162 = 89) sits next to good at T1 (94); good at T4
(0.35 × 94 = 33) next to filler at T1 (10 + build %).

Every number above is global, lives on **Settings → Grading**, and is part
of the rules fingerprint, so changing one makes every grade stale (the
existing Re-grade button on each craft's research tab applies it). The
explain table shows the numbers that were applied, so an old grade still
reads correctly.

### What the grade shows

The pill: `P2 G1 O1 F1 T1 · 240` — counts by effective class, letters in
the class colours, zero counts omitted, trash counting both flagged-trash
and unlisted modifiers. Tone by the count of okay-and-above (premium +
good + okay): 4 → gold, 5 → green, 6 → "prime" (unique orange); fewer stays
muted. The tier spread stays on hover. The inventory's grade filter and the
summary's grade→price buckets group by this label as they did by "3 good ★".

The explain table gains the class (configured → effective, when they
differ), the build % and the class base that make up the credit, then a
synergy row and a relevant-count row before the score.

## Seeding the wish list from the base pool

Listing twenty modifiers by hand per craft, from poe.ninja's table, is the
research tab's whole friction. Exiled Exchange 2's data has no mod pools,
so the app now also vendors the **RePoE poe2 export**
(`src/knowledge/vendor/repoe`, MIT tooling, GGG-owned data like everything
else vendored): every prefix/suffix modifier with its text, family,
required level and spawn weights by base tag, and every released base with
its tags. The knowledge seam derives a base's pool from that — the families
that can roll on it, each with its tier count — the same way the game does
(rank the family's spawnable members by level).

The research tab gets **Seed from base**: a base picker pre-filled with
this craft's most common base; Enter adds one row per family (the T1 text
as the template, prefix/suffix from the data, class *filler*) that is not
already listed. The user then types the poe.ninja percentages on the rows
that show up there and clicks premium/good/trash where it applies.
Desecrated, essence-only and unique mods are not seeded; those are added by
hand as before. A hybrid family ("#% increased Armour / # to maximum Life")
seeds as one row whose template is both lines joined by " / "; matching
requires every part on the same modifier.

## Tag a modifier from any item view

An unlisted modifier is trash by default, and the list will never be
complete. Every modifier line in the item detail (dossier, history, trial)
that the grade did not count gets a small class control on hover; one
click adds it to the craft's list with that class and re-grades the item
in front of the user. Other items go stale as usual.

## Migration

Schema v4: `key: true` → `class: "premium"`, everything else → `good`;
`keyMultiplier` dropped. Mirrored in the backup migration. Grades carry
new fields (`counts`, `relevantCount`, the multipliers; per match `class`,
`effectiveClass`, `basePoints`); old grades keep their old fields, read as
stale, and display with a fallback until re-graded.

## Out of scope this round

Relative tier bands (needs the family sizes now vendored — later), linked
modifiers (two armours as a declared pair; the synergy multiplier covers
it for now), fitting the weights to realized sales.
