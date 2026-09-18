---
title: Feedback round 1 — first hands-on pass
created: 2026-09-18 10:50 CDT
source: ~1 hour recorded walkthrough of the first build (crafts → research → tiers → variant → batch → sell)
status: implemented 2026-09-18 (see Implementation notes)
builds-on: docs/prds/2026-09-17/craft-profitability-tracker.md
---

# Feedback round 1 — first hands-on pass

The first pass works end to end and the overall shape is right ("quite excited
about this"). This document turns the walkthrough feedback into work items. The
original PRD's ethos still governs everything here: friction budget, progressive
disclosure, capture maximally, one seam per concern.

**Development mode for this round:** no backwards compatibility and no data
migrations are required. The only data in existence is throwaway test data; the
IndexedDB will be wiped. Change the schema freely (bump the Dexie version, no
`upgrade` callbacks needed), and add a **Reset all data** button so the wipe
doesn't require devtools (see §I).

Suggested commit grouping is at the end. Each group should leave the app usable.

---

## A. Two bugs with known root causes

### A1. Omens, catalysts, runes etc. get no market price

**Symptom:** after "Start crafting", Omen of Abyssal Echoes and Omen of Sinistral
Necromancy showed `?` while exalts/chaos were priced.

**Root cause:** `src/features/prices/poeNinja.ts` only fetches the poe.ninja
overview types `Currency` and `Essences`. poe.ninja's PoE2 exchange overview
files other materials under different `type` values:

| Material family | poe.ninja `type` |
|---|---|
| Omens | `Ritual` |
| Catalysts | `Breach` |
| Abyssal bones | `Abyss` |
| Liquid emotions | `Delirium` |
| Runes | `Runes` |
| Soul cores | `SoulCores` |
| Essences | `Essences` |
| Currency | `Currency` |
| Fragments | `Fragments` |

All are served by the same endpoint
`/poe2/api/economy/exchange/current/overview?league=…&type=…` and the same
response shape, so this is a one-line list change plus the Worker allowlist
already matching. Names in the response match `items.ndjson` names (verified for
omens: "Omen of Abyssal Echoes" = 0.056 div).

**Fix:** fetch every type in the table above (one request each, `allSettled`,
merge). Verify with a variant that uses an omen: the craft-time price strip must
show its rate after refresh.

### A2. Manual rate entry misreads the number (0.1 became 10 div)

**Symptom:** with no market rate for an omen, typing `0.1` (meaning 0.1 div
each) and "Use these rates" stored 10 div each; `0.8` became 1.25 div.

**Root cause:** `RateEditor` in `src/features/prices/PriceStrip.tsx` decides
whether the typed number means "units per divine" or "divines each" by looking
at the currency's *existing* rate. With no existing rate it assumes "per
divine" and stores `1 / 0.1`.

**Fix:** stop guessing. Rates are entered as **an amount plus a currency**
(the existing `MoneyInput` — "0.1 div", "60 ex", "5 c"), converted to divines
through the current snapshot's rates. The "per div / div each" hint goes away.
Applies to the header rate editor and the craft-time rate editor alike (one
implementation — it already is).

---

## B. Navigation and small display fixes

- **B1. Crafts list rows are fully clickable.** The `Open` button is redundant
  with the name link; clicking anywhere on the row opens the craft. Keep hover
  actions (delete) on the right.
- **B2. Modifier tags read badly.** "PT1" / "ST4" glues the affix letter to the
  tier. Show the affix as its own small colored badge (P blue-ish, S purple —
  the existing `pill--prefix` / `pill--suffix` tones), then `T1` with a space.
  Applies to `ItemDetail` and anywhere else a modifier line is listed.
- **B3. Acquisition rows show more of what was captured.** Per base row: when
  it was pasted (`acquiredAt`, already stored — show as relative time), and a
  compact affix/tier summary (`1P 2S · T1×1 T3×2`), not just `1S`. Depth stays
  in the expanded detail.
- **B4. Batch metadata is visible.** The batch header and the craft's batch
  list show the variant name (already there — make it read as a label, not
  incidental text), when the batch was created, when crafting started, and
  when it was closed (`craftingStartedAt` / `closedAt` are stored but never
  shown).

---

## C. Links: categories instead of one flat list

Today a craft has one flat list of links and the app *also* auto-builds trade
searches from desired modifiers. Both are wrong for how the user works:

> "I don't want you to replicate the trade site's extremely flexible filtering.
> The trade search link should be something I just define."

Real base searches use OR-groups with counts, item-level floors, base-type
sets — they will never be reconstructible from the desired-modifier list.
**Remove every auto-constructed trade search** (the "Trade search" button on
the research tab and the prefilled `tradeUrl` on new outcome tiers). Keep
`buildTradeSearchUrl` in the knowledge seam as a utility, unused for now.

Replace the flat list with **categorized links**:

| Category | Level | Purpose | Where it must be visible |
|---|---|---|---|
| **Base search** (one or more) | craft, and optionally per variant | the trade searches used to buy bases; several because a craft may target "T1 fire damage prefix bases first, then any T1/T2 desired prefix" | craft header; **the batch acquisition stage** (prominent, next to the paste box); the variant row in the variants list (a variant-level base link, if set, so "are bases worth buying right now?" is one click) |
| **Research** | craft | the poe.ninja builds filter the build-% numbers came from (e.g. Gemling, rare rings, main skill Flameblast → ring modifiers), the build guide | craft header; the research & grading tab, next to the desired-modifiers table |
| **Outcome tier** | tier | already exists on outcome tiers; unchanged | tier row |

Adding a link stays inline (URL, optional label, Enter). A variant's base
link is optional; when absent, the batch shows the craft's base links.

Model note: `RefLink` gains a `kind: "base" | "research"`; variants get their
own `baseLinks: RefLink[]`. Reuse `LinksBar` with a `kind` filter — one
implementation.

Left open deliberately (do not build now, do not preclude): outcome tiers per
variant with inheritance from the craft. Today outcome tiers stay at the craft
level; the "still profitable" tab is liked as is.

---

## D. Research & grading table — quality of life

The desired-modifier autocomplete is liked ("type roughly what you remember"
works, affix is guessed correctly). The table around it needs work.

- **D1. Alignment.** Column headers and their cells don't line up (numeric
  headers sit left of their inputs; Notes is far off). Right-align numeric
  headers over right-aligned inputs; give Notes a real column width.
- **D2. Notes is not obviously editable.** Replace the bare "…" with a muted
  "add note" placeholder or a pencil icon on hover.
- **D3. Explain the columns.** Small info icons next to headers with the
  explanation on hover (the current header `title`s are invisible until you
  happen to hover). Same treatment for the Quality thresholds panel.
- **D4. Keyboard flow for adding modifiers.** Target sequence, no mouse:
  1. Type in the add-modifier box; **Tab or Enter selects the highlighted
     suggestion** (today Tab moves focus into the popover and loses it).
  2. Focus lands on the **Build %** cell of the newly added row.
  3. Type the percentage; **Tab returns to the add-modifier box** for the
     next one.
  Weight and want-tier are not in this flow (see §E — they go away).
- **D5. Up/Down moves within a column.** From any cell in the table, ↑/↓ move
  to the same column in the previous/next row (updating build % for five
  rows from the poe.ninja page becomes: type, ↓, type, ↓ …). Left/right are
  not needed.
- **D6. Sortable columns.** Click a header to sort by affix (groups prefixes
  and suffixes), build %, or modifier text. Sort is a view preference.
- **D7. Thresholds are collapsible and explained.** The user did not understand
  "cumulative bars on the score". Make the panel collapsed by default and
  explain in one sentence what the score is and how a threshold maps to it
  (depends on §E's outcome). Keep **Try the rules** — it is the favourite
  part of the tab.

---

## E. Grading model v2 — derive the score, don't ask for weights

This is the substantive design change. Today each desired modifier carries a
manually entered `weight` and `minTier`. The user does not want to enter
either:

> "The only thing I really want to enter is the percentage of builds using
> it, and maybe a flag that says this is the modifier you actually want."

What the user knows about each desired modifier:

1. **Build %** — share of researched builds using it (from poe.ninja). This is
   the *basis* of desirability.
2. Optionally a **key modifier flag** — a build-defining modifier that moves
   an item from "a few chaos" to "tens of divines" on its own (example: the
   desecrated "chance to gain Arcane Surge on critical hit" on gloves, which
   the Stone Fist ascendancy turns into power charges). Presence of this mod
   dominates everything else; it should not be a weight of 1 vs 0.5.

What is known about each landed modifier from the paste: its **tier** (T1 is
best; the numeric inverse must not leak into the UI — higher displayed number
= better) and, later, roll within tier (out of scope, PRD §11).

Observed pricing reality the score should reflect (gloves example): one good
prefix + one good suffix ≈ 1 ex; four good T1/T2 affixes ≈ 1 div; two good
affixes + the key suffix ≈ 8 div and up; two good prefixes + key suffix ≈
dozens of div. So: the key modifier is a multiplier, more relevant mods are
better, T1 > T2 > T3 with a steep drop-off, and low-tier relevant mods still
count for a little (an item with six relevant mods where only three are
T1/T2 is better than one with three).

### Proposed scheme (starting point; keep it explainable and adjustable)

Per landed desired modifier:

```
credit = desirability × tierFactor
desirability = buildPct / 100            (0.5 when unknown)
tierFactor   = T1 1.00 · T2 0.85 · T3 0.55 · T4 0.35 · T5+ 0.20 · unknown 0.7
```

Item score = Σ credit over landed desired modifiers, then
`× keyMultiplier` (default 3, per craft) when a key modifier landed.

Also report, per item: **good-mod count** (desired mods at T1/T2 — this is the
"4-grade / 5-grade" the user keeps in the spreadsheet), **key modifier
present**, and the existing **tier distribution**. `GradeExplain` shows the
per-mod arithmetic exactly as today.

Thresholds (§D7) then become optional named bands on the score, seeded from
sensible defaults, or are replaced by "good-mod count + key flag" as the
displayed grade. Decide during implementation; the constraint is that the
user never types weights. Whatever is chosen, it lives in `grade.ts`, is pure,
keeps `rulesVersion`, and "Try the rules" keeps working.

Schema: `DesiredModifier` loses `weight` and `minTier`, gains `key?: boolean`.
Craft gains `keyMultiplier?: number`.

A longer exploration of automatic desirability (roll-within-tier, market
back-testing against realized sale prices) is parked in
`docs/ideas/automatic-modifier-desirability.md`.

---

## F. Outcome tiers — entry flow and layout

The concept and the record-a-price flow are right ("I like that I can click
the link and record without entering edit mode"). The row layout and the add
flow are clunky.

- **F1. Add flow:** clicking **+ Tier** creates the row *in edit mode* with
  focus in the **name**; Tab → **trade link** input; Tab → **score ≥**; Enter
  or a Done button commits. No prefilled name ("Tier 1") and no prefilled
  constructed URL (§C).
- **F2. Two modes per row.** Resting: `[link icon] Name · score ≥ N · last
  seen 4 div (Sep 17) · [seen at ___ div] [Record] · [Edit] [×]`. The link
  icon is the first thing on the row and is only enabled once a URL exists.
  **Edit** switches the row to inputs for name / URL / score. No standalone
  "Change link" button; no repeated "score ≥" labels — make it a column
  header (table layout is preferred over stacked rows here).
- **F3. Names are verbose** ("2P2S + rarity", "2P incl. fire damage + rarity")
  — give the name column room and don't truncate.

---

## G. Variants and materials

- **G1. Material picker is fine.** The fuzzy search over the full catalogue
  ("perfect regal" → Perfect Regal Orb, "necromancy" → the omen) is the right
  tool for defining a variant; a tabbed browser is not needed. Keep it.
- **G2. The catalogue must include every crafting material**: currencies,
  essences, omens, runes, soul cores, catalysts, liquid emotions, bones,
  fragments. Today the knowledge seam only admits categories `Currency` and
  `Omen`; runes/soul cores are not selectable. Extend the material category
  set in `src/knowledge/index.ts` (and the price types in §A1 accordingly —
  the same list should drive both, or at least be cross-checked by a test).
- **G3. Variant base link** — see §C. Shown on the variant row.
- **G4. Variant identity on batches** — see §B4.

---

## H. Selling — column entry instead of a currency picker

The sale row currently has one amount field with a currency dropdown. Wanted:

- **Three amount columns per unsold row, in this order: exalt · chaos ·
  divine**, each with its orb icon in the column header.
- **Tab from the search box lands in the first row's exalt cell** (skipping
  the filter selects), then Tab moves exalt → chaos → divine.
- **Typing into one cell disables the other two** for that row and the next
  Tab lands on **Sold**. Enter in any cell also sells.
- After **Sold**, clear the search box (and the highlight) so the next search
  starts clean.
- A sale is still one currency and one amount; the snapshot behaviour is
  unchanged.

---

## I. Development conveniences

- **I1. Reset all data** in Settings: wipes every table (two-step confirm, no
  modal). Export is offered right next to it.
- **I2. No migration work** during this round; bump the Dexie schema version
  and drop the `upgrade` scaffolding until data is worth keeping.

---

## Suggested commit grouping

Each group is independently shippable; order is by value ÷ size.

1. **Price fixes** — A1 (fetch all material types) + A2 (rate entry as money)
   + G2 (catalogue categories) + a test asserting the price types and the
   knowledge material categories cover each other.
2. **Small display fixes** — B1, B2, B3, B4, I1.
3. **Links model** — C (categorized links, base links on batch/variant,
   remove constructed trade searches).
4. **Outcome tier rows** — F1–F3.
5. **Research table QoL** — D1–D7 (D4/D5 keyboard flow are the important
   ones).
6. **Grading v2** — E (schema change, `grade.ts`, explain view, thresholds
   decision, docs/ideas note).
7. **Sales column entry** — H.

Run the pre-flight check from `AGENTS.md` before each group; several of these
touch the same primitives (`Autocomplete`, `ListRow`, `LinksBar`,
`MoneyInput`) and should extend them rather than fork them.

---

## Implementation notes (2026-09-18)

Shipped in seven commits, one per group above (order 1, 2, 3, 4, 6, 5, 7 —
grading v2 went before the table QoL so the columns settled first).
Decisions taken where the document left room:

- **§E thresholds → replaced, not kept.** The displayed grade is derived:
  *good-mod count* (desired modifiers landed at T1/T2) plus the key flag,
  rendered as `3 good ★`. `GradeThreshold` and `Craft.thresholds` are gone;
  the inventory grade filter and the summary's grade→price buckets group by
  this label. The numeric score remains for outcome-tier suggestion
  (`score ≥ N` on a tier). `GradeExplain` recovers the key multiplier from
  the grade itself so an old grade still explains correctly after the
  craft's multiplier changes.
- **§A2 default denomination.** Every rate row in the editor starts in
  divines, even when a rate exists; the unit is switched explicitly
  (d / e / c). The alternative — pre-filling in whatever `formatDivine`
  would show — reintroduced the "0.1 meant 0.1 ex" surprise in testing.
  Only rates the user touched are committed; pre-fills never rewrite the
  snapshot.
- **§C variant links.** `Variant.links` was replaced by `Variant.baseLinks`
  (a variant has no other link kind). `LinksBar` takes a `kind` and edits
  that slice of a mixed list.
- **§G2 catalogue.** EE2 already files essences, catalysts, liquid emotions
  and abyssal bones under `Currency`; `SoulCore` (runes, soul cores, idols)
  and `MapFragment` were added. `poeNinja.test.ts` asserts one
  representative of each family is both selectable and priced.
- **§I2 schema.** Dexie version 2 with unchanged indexes; schema-1 backups
  are refused on import rather than migrated.
- **§F1 unnamed tiers.** Cancelling or committing an empty name drops the
  new tier.

Verified end to end in a headless browser (paste → price → start crafting
→ omen priced from poe.ninja → manual rate as money → result graded
`3 good ★` → three-column sale → clean search), plus `npm run check`.
