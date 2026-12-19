---
title: Inventory filters that follow the tab, a variant's base searches on its build, and small fixes
created: 2026-12-19 14:50 CST
source: one voice note ("a grab bag of small feature updates") and four screenshots (two variants' base-search bars, the Builds tab's headings, the summary's profit chart)
status: implemented 2026-12-19
builds-on: docs/prds/2026-12-17/pricing-flow-price-check-and-time-spent.md
---

# Inventory filters, a variant's base searches, small fixes

Six requests and three questions from one session of repricing stale
stock and setting up a boots variant. No schema version: everything reads
what is already stored.

## What was asked, and what was built

### 1. The batch filter follows the tab (Inventory & sales)

Asked: looking for stale stock, the user picked a craft and walked its
batches from the oldest; batch 3 turned out to be all sold. On Unsold the
batch list should offer only batches with something unsold, on Sold only
those with sales: a tab-specific filter.

Built: every filter offers only what has an item on the current tab, with
a count (`#2 · 3`). Variants and batches narrow to the chosen craft (and
variant). A choice made on one tab stays when switching, even if the new
tab holds nothing for it, so Unsold → Sold on the same batch keeps
working. The logic is pure in `inventory/inventoryFilters.ts` (tested);
the selects are `InventoryFilterBar.tsx`.

### 2. The craft filter shows crafts with data

Asked: of nine or ten crafts, only two had sales this league; the list
should hold only those.

Built: the same rule as the batches: a craft is offered when it has an
item on the tab.

### 3. Score buckets in place of the grade select

Asked: the grade select (one entry per label permutation) is useless;
buckets of score would help. Multi-select, or "everything below"? The user
leaned to multi-select.

Built: a multi-select of 100-wide score buckets (the summary's own
buckets, via the shared `scoreFloor`), best first, ungraded last, each
with its count on the tab. Several can be checked in a row; "Any score"
clears. Multi-select rather than "below N" because a range in the middle
("the 600s and 700s I priced too low") is the common case, and adjacent
buckets cover "below" in two clicks. The control is `ui/MultiSelect.tsx`;
its outside-click closing is the new `ui/useClickOutside.ts`, which also
replaced four copies of the same effect.

Also fixed: a paste that finds an item cleared only the craft filter, so a
hidden variant or batch filter could keep the found item off the list.
It now clears all of them.

### 4. A variant's base searches

Asked (screenshots 1–2): on a variant, the base searches inherited from
the build could be neither edited nor removed; a link added on the variant
("r80+" on Rare Base Cleanup) stayed the variant's own and unpriced; and
picking a base ("from 35% MS lvl 65+") still showed every other search.
The user thought aloud about how it should work and landed on: a link
added on a variant should become the variant's base, and should show on
the Builds tab under the variant's build, where listings and price are
tracked over time.

Built (`variants/VariantBaseSearches.tsx`, `builds/search.repo.ts`):

- A link added on a variant becomes a base search of its build (or of the
  craft, for a variant crafting for every build) and the base the variant
  starts from. A toast says where it went. One record, so the Builds
  tab's count and price entry track it like any other search.
- Picking a base narrows the bar to that base's search; "Any base" shows
  them all. This is how searches that don't apply to a variant are set
  aside, without deleting one other variants use.
- The searches are editable in place (hover pencil: label and URL). They
  are the build's records, so the edit shows on the Builds tab too.
- Removing a search stays on the Builds tab, where its row shows which
  variants start from it. Deleting it from one variant's bar would
  silently take it from the others; narrowing covers "I don't want to see
  it here".
- Links a variant already kept for itself (the existing "r80+") stay its
  own, editable and removable. To have one priced on the Builds tab,
  remove it and add it again on the variant.

`LinksBar` gained `onAdd` (where a new link goes), `addable` and
`removable`, rather than a second link-editing component.

### 5. Rename a build from its name (Builds tab)

Asked (screenshot 3): renaming "Armour -> 42 builds" took a while to find:
the pencil is at the far right. Keep it there, and let the name itself
open the edit, with a pencil on hover.

Built: the name is a button that opens the same edit row (name, then
character count); a pencil shows on hover. The right-hand pencil stays.

### 6. Leaving a changed projection moves on (batch)

Asked: Enter on a projected price collapses the row and opens the next.
Do the same when focus leaves the field, but only if the value changed:
clicking in and out without a change leaves the row alone.

Built in `ExpectedPriceField`: a blur that keeps a change also hands over
(`onDone`), so in a batch the next item opens with the cursor in its
projection. A blur after Enter or Tab doesn't hand over a second time.
Where the field has no hand-over (the inventory's dossier), leaving only
keeps the price, as before.

### 7. The profit chart's labels (summary)

Asked (screenshot 4): why are only two columns labeled (+156 div,
+13.8 div)? It reads as random. And use the currency's icon, not "div".

Answer: the chart labeled the highest and lowest columns only (on an
all-gain week the lowest is just the smallest gain), leaving the rest to
hover. Built: every column carries its figure while each has room (about
twenty columns; past that, the extremes and hover as before). The figure
renders through `MoneyText` (a new small size), so the currency shows as
its orb.

## Questions answered

- **Are a variant's base searches tied to the build's?** Yes: the ones
  listed on a variant were the build's base searches (marked *base* on the
  Builds tab), read live; only links added on the variant were its own.
  Now both live on the build (section 4).
- **Multi-select or "everything below"?** Multi-select (section 3).
- **Why only two chart labels?** Extremes only (section 7).

## Deferred

- Moving a variant's existing own links onto its build automatically. It
  would need a migration step for one link; removing and re-adding it is
  two actions.
