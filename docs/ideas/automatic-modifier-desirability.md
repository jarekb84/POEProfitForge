---
title: Automatic modifier desirability
created: 2026-09-18 10:50 CDT
status: idea — not scheduled
related: docs/prds/2026-09-18/feedback-round-1.md §E
---

# Automatic modifier desirability

The wish: never type a weight. Derive how desirable a landed modifier is from
things that can be observed, and produce one number where **higher is better**.

## Signals, in order of availability

1. **Build usage %** — share of researched builds (poe.ninja build filter)
   that use the modifier on this slot. Entered by hand today; the poe.ninja
   page is the source of truth and is linked from the craft (research link).
   Could later be pulled through the Worker proxy if poe.ninja exposes it.
2. **Tier** — from the paste (Advanced Mod Descriptions). T1 best. Internally
   an inverse scale; never show the raw tier number as if bigger were better.
3. **Key-modifier flag** — build-defining modifiers whose presence alone
   multiplies the item's value (gloves example: desecrated "chance to gain
   Arcane Surge on critical hit", which Stone Fist turns into power charges).
   Manual flag; there is no data source that knows this.
4. **Roll within tier** — deferred by the original PRD (§11, §9.2). The
   `@poe2-toolkit/mod-extractor` build-time tool can supply tier ranges so a
   "low T1 vs high T2" comparison becomes possible.
5. **Realized sale prices** — the app already stores grade + sale for every
   sold item. Once there are enough sales, the tier factors and key
   multiplier could be *fitted* rather than chosen: which modifier
   combinations actually sold high? This is the honest answer to "is my sense
   of good correct?" and it is the direction the summary's grade→price
   buckets already point.

## Shape of the score

```
credit(mod)  = desirability(buildPct) × tierFactor(tier) × rollFactor(roll)
score(item)  = Σ credit × keyMultiplier^(key mods landed)
```

Plus separate, human-readable counts: good mods (T1/T2), total relevant mods,
key present. The count of relevant modifiers matters on its own: six relevant
mods with three at T1/T2 beats three relevant mods, even if the extra three
are low tier.

## Open questions

- Should thresholds ("Sellable / Good / Premium") survive, or is
  "good-mod count + key flag" the grade people actually read?
- Should build % be per craft (current) or per (item class, build) so it can
  be reused across crafts targeting the same slot?
- How to display a modifier's desirability on the research table so the
  list can be sorted by it before any item exists.
