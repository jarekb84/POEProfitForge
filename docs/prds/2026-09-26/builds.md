---
title: Builds — searches, variants and wish lists per build
created: 2026-09-26 16:30 CDT
source: verbal request while setting up the projectile-skill marksman gloves craft
status: implemented 2026-09-26 (first pass, awaiting feedback)
builds-on: docs/prds/2026-09-26/outcome-tier-groups-and-market-depth.md
supersedes: the "group" naming of outcome-tier-groups-and-market-depth.md
---

# Builds — searches, variants and wish lists per build

A craft can serve several builds. The motivating one: a rune socketed into
gloves gives a ~21 % chance at a premium modifier (projectile skill levels).
The crafting method is the same for every glove, but who buys the result
differs by armour type — armour, armour/evasion, evasion, … six
permutations — each with its own base price, its own market depth, its own
number of characters playing it, and its own idea of which other modifiers
are good. The craft needs those permutations side by side, *and* each
permutation's variant and wish list tied to it, without cloning the craft.

Most crafts don't need any of this. With no builds, every screen looks
exactly as it did.

## Naming

- The *tier groups* of the previous round are **builds**. A build is loose:
  an armour type, a skill, an ascendancy — whoever the output is for.
- Tabs: *Research & grading* → **Modifiers**; *Still profitable?* →
  **Builds** (old links still land). The top panel is **Trade searches**
  (*+ Build*, *+ Search*); the bottom keeps *Still profitable?*.
- In code: `Build`, `Craft.builds`, `OutcomeTier.buildId`. The stored search
  is still an `OutcomeTier` (renaming it would touch grades and analytics
  for no user-visible gain). Schema v6 renamed the fields, with a backup
  migration step.

## 1. A build's own metadata

On its heading: the poe.ninja link(s) it was researched from (the link
icon), and how many characters play it — typed in the same pass as the name
(name → Tab → characters → Enter). Its searches sit under it as before; one
marked *base* is its base search.

## 2. A variant crafts for a build (optional)

`Variant.buildId`, a select on the variant (shown once a build exists).
What it reads from the build is read live, never copied — renaming the
build or re-pointing its base search shows on the variant at once:

- **Base search:** the variant's own links, else the build's base searches,
  else the craft's. On the variant and where bases are bought.
- **Base cost:** a typed estimate wins; else the build's base search price
  (current league only); else what recent batches paid.

**+ Variant** on a build's heading, or **+ Own variant** on a build's
section of a general variant's spread, copies the general plan into a
variant bound to the build and opens it. The copy leaves the base to the
build (its base search replaces copied base links; a priced one, the copied
estimate).

## 3. The spread splits by build

- A variant bound to a build is priced against that build's searches only.
- An unbound (general) variant covers the craft's own searches and every
  build that has no variant of its own, **each at its own base cost** — so
  "which build is most profitable at this plan?" reads off one card. A
  build's heading shows its character count, and its cost when its base
  makes it differ from the card's. Builds priced by their own variant are
  named at the bottom instead of repeated.

## 4. A build's own wish list (optional)

`Build.desiredMods`. Items grade against the list of the build their
variant is bound to, when it has one, else the craft's — decided in one
place (`grading/rules.ts`, `rulesFor`). Batches need nothing new: a batch
has a variant, the variant names the build.

- **+ Modifiers** on a build's heading (top panel or spread) starts the list
  as a copy of the craft's and opens it; **Modifiers →** opens it later.
- The Modifiers tab is unchanged with one list. With several, each is a
  folding panel: how many modifiers, which variants it grades, its own
  research links, re-grade and seed. A build's list can be dropped
  (two-click ×). Builds without a list are offered below.
- Try the rules picks the list; tagging a modifier from an item files it on
  the list that item grades with.

## Not done — for the feedback round

- Wish lists per *variant* (rather than per build). The seam (`rulesFor`)
  takes the variant, so it is a small step if needed.
- A batch page doesn't show which build/list grades it (the variant name
  usually says so).
- The Builds tab count shows builds when any exist, else searches.
