---
title: Feedback round 6 — hit estimates, variants from bases, score distribution
created: 2026-09-27 15:30 CDT
source: ~40 minutes of voice notes with screenshots of two "still profitable?" cards (30% MS base, 2x T1 base no MS)
status: implemented 2026-09-27
builds-on: docs/prds/2026-09-26/builds.md, docs/prds/2026-09-27/feedback-round-5.md, docs/ideas/craft-odds-and-expected-value.md
---

# Feedback round 6 — hit estimates, variants from bases, score distribution

Crafting is getting odds-based: Craft of Exile simulations give a hit
chance, and the "still profitable?" card weighs trade prices against cost
per hit. Three days later a card read "Chance of a hit: 32 %" and nothing
said what the 32 % was *of*: three good affixes or four, 30% MS or 35%,
with an echo or without.

## 1. A hit chance says what it is a chance of

A variant's hit chance becomes a **hit estimate**: the chance, what counts
as a hit, and the simulation it came from.

- **What a hit is** — free text in the user's words ("30% MS + 4 good
  affixes"). It shows under the chance wherever the chance shows, click to
  edit.
- **The simulation** — Craft of Exile's export (JSON), stored verbatim.
  "+ Simulation" opens a box that saves on Ctrl+V. Once there:
  **Copy simulation** (one click, byte-for-byte, to import and re-run),
  **Update** (paste a newer export over it), **View** (read-only, with
  Remove). Hover says what it is (5 steps from a magic base, saved Sep 27).
  Text that isn't JSON is kept but flagged. A link opens Craft of Exile.
- Chance, target and simulation edit in place on the **Variants tab** and on
  the **"still profitable?" card**, whichever the user has open.
- Schema 7: `Variant.hitChance` → `Variant.hit.chance` (IndexedDB upgrade and
  backup migration).

**Considered and deferred: a chance per trade search.** The real shape is
several chances per variant (3 good affixes at 40 %, 4 at 30 %, 5 at 20 %),
each weighed against the search that defines that outcome. Mapping chances
to searches is a permutation of variant × search. Keeping it current was
judged busywork for now. One chance per variant, labelled, lets the user
match it to the right search by eye. See the craft-odds idea for where this
could go.

## 2. A variant is a base plus an approach

The same plan on magic boots that already rolled 30% MS is not the one on
plain boots: the first doesn't need the expensive echo. So a variant can
**start from a base search** (one of its build's trade searches marked
*base*).

- The base search is the variant's base link and its **base cost**, read
  live. It is never another base's price. (The build's first priced base
  search would price the plain-boots variant at the MS-boots price.)
- On the Builds tab, each base search gets **+ Variant**. It copies the
  build's plan (else the general one), names the variant for the base,
  and opens it. The base's row links to its variants.
- Opened, a variant picks its base beside its build ("from 30% MS magic").

## 3. The Variants tab, less wide and in order

- **The row shows only the variant's own base link** (its base search or
  its own links). The build's full list of base searches moved into the
  opened detail, where there's room. It made rows wide and repeated
  itself on every variant of a build.
- **Grouped by build**, like the Builds tab: a collapsible heading per
  build, "Every build" for unbound variants. The first group and a linked
  variant's group start open.
- **Reorder by drag** (the grip, as in material plans) within a group. That
  order is the order every tab lists variants in. A **duplicate lands under
  its source**, not at the bottom.

## 4. Score distribution in the summary

An expanded group's score table:

- gains **Share**: of the group's results, how many landed in the bucket
  (5.4 %, one decimal);
- sits beside a chart of the same numbers, with a toggle:
  - **Items by score** — a column per 100-point bucket, empty buckets
    included, stacked by outcome: sold at a profit / unsold / loss or
    scrapped. The bell curve, and where on it the money is.
  - **Profit by score** — every sold or scrapped result as a dot, score
    against realized profit, zero line. Answers "above what score do I
    reliably make money?" without choosing profit buckets: the dots spread
    to whatever range the craft has, 1 ex or 20 div. Unsold results are
    counted, not plotted.

Hover shows a bucket's counts or a dot's item. The table is the chart's
table view.

## Housekeeping done ahead

- `buildSections` groups any row with a `buildId` (searches and variants).
- The grade's persisted shape moved to `domain/grade.ts` (entities.ts was at
  the 400-line limit).
- Drag-to-reorder lives in `ui/dragOrder.tsx`, shared by material plans and
  variants. `InlineText` can be emptied (`allowEmpty`).
