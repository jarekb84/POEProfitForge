---
title: Craft tags — build, skill, ascendancy, slot
created: 2026-09-19 09:20 CDT
source: verbal feedback while adding a fourth craft
status: proposed — needs a little more thought before building
builds-on: docs/prds/2026-09-17/craft-profitability-tracker.md
related: docs/prds/2026-09-19/league-support.md
---

# Craft tags — build, skill, ascendancy, slot

With three crafts the names carry all the structure: "Whirling Assault Stone
Fist gloves", "Arc mana ring", "Flameblast ring". Each name is really a
tuple — *skill* (Whirling Assault, Arc, Flameblast), *build / ascendancy*
(Monk; Gemling Legionnaire for both rings), *slot* (gloves, ring) — and the
user already reaches for it: "these two are my Gemling ring crafts", "the
boots craft was general, used by three of the top five meta builds". At five
or ten crafts the names stop scaling and grouping becomes a job.

Tags make that tuple explicit without making it required.

## 1. Scope decision: crafts only

Tags live on the **craft**. Variants are recipes for the same target and
inherit the grouping. Batches and items are instances and inherit through
the craft. This can be revisited if a real need for variant tags appears; the
model in §2 does not preclude it.

## 2. Model

- `Craft.tags: string[]` — free text, trimmed, case-insensitive for
  matching, display-cased as first typed. Empty by default.
- No tag table. The set of known tags is derived from existing crafts (for
  autocomplete). A tag with no crafts ceases to exist. Renaming a tag is a
  rewrite across crafts (one action from the tag's chip in the filter bar,
  §4).
- Optional **facet prefix**, by convention not by schema: `skill:Arc`,
  `build:Gemling Legionnaire`, `slot:ring`. The UI understands the three
  prefixes for grouping and colour but stores the plain string. A tag
  without a prefix is a plain tag. This keeps the model one string array
  while letting "group by slot" work when the user wants it.
- Migration: none needed for an optional array (`version(3)` if it lands
  with league support; otherwise a version bump with no upgrade step,
  matching how v2 was handled).

## 3. Entering tags

- On the craft page, next to the name: a "+ tag" ghost affordance that is
  only visible on hover of the title row when the craft has no tags, and a
  row of small chips with a trailing "+" when it has some.
- Typing in the tag box autocompletes from existing tags (including
  facet-prefixed ones) and from a small seeded list of prefixes
  (`skill:`, `build:`, `slot:`). Enter adds; Backspace on an empty box
  removes the last chip; Escape closes. No modal, no save button.
- Suggestion on creation: when a craft's first base is pasted, suggest
  `slot:<item class>` from the parsed item (the item class is already
  captured by `parseItemText`). It is a suggestion chip that becomes a tag
  on click; never applied silently.

## 4. Where tags show — the noise rule

Tags never appear in the resting state of any list. The user's words: "ten
tags on a screen — barf". Concretely:

- **Crafts list** — resting rows show name and stats only. A **filter bar**
  above the list appears only when at least one craft has a tag: a single
  "Filter by tag" chip that expands into the tag set on click. Selecting
  tags narrows the list (AND across selected tags; the common case is one
  or two). Active filters are shown as chips; × clears. Once a filter is
  active, each visible row shows its matching tags dimly, so the user can
  see why a row is here.
- **Group by** — the same bar has a "Group by: none / slot / build / skill"
  control, shown only when at least one craft has a tag with that prefix.
  Grouping adds section headings, nothing per row.
- **Craft page** — chips under the title, small, muted, always visible here
  (this is the one place the craft's metadata belongs).
- **Summary** — "Profit by" gains "tag" as a grouping *only* when tags
  exist. A craft with two tags contributes to two groups; the header says so
  ("crafts may appear under several tags") and no grand total is shown in
  that grouping, same rule as league groups.
- **Inventory** — no tags. Filtering inventory by craft already exists.
- A single **"Show tags"** toggle is *not* introduced: the filter-bar
  presence rule above does the same job with less state. Reconsider if the
  bar itself becomes noise.

## 5. Interaction with leagues

Orthogonal. Tags describe what the craft is for; the league lens (league
PRD §4) selects which instances are shown. Both filters compose on the
crafts list. Tags are knowledge, so they carry across leagues untouched.

## 6. Open questions (why this PRD is "needs thought")

- Are facet prefixes worth it, or is a flat tag cloud enough at ten crafts?
  Flat is simpler; prefixes make "group by slot" possible. Decide after
  entering tags for the current four crafts by hand.
- Should the Summary grouping by tag exist at all in v1 of this, or is the
  crafts-list filter enough?
- Colour: one muted chip colour for all tags, or facet colours (slot in the
  base-type colour, skill in the gem colour)? Default to one colour; add
  facet colours only if the grouping headings are not enough.

## 7. Tests

- Tag normalisation (trim, case-insensitive match, prefix parsing) and
  rename-across-crafts are logic; they get tests. Chips and the filter bar
  do not.
