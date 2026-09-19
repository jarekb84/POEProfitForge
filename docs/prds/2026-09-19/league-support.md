---
title: League support — the league as a first-class dimension
created: 2026-09-19 09:20 CDT
source: verbal feedback while adding a fourth craft, three weeks into Forbidden Rites
status: implemented 2026-09-19
builds-on: docs/prds/2026-09-17/craft-profitability-tracker.md, docs/prds/2026-09-18/feedback-round-2.md
---

# League support — the league as a first-class dimension

Path of Exile 2 resets its economy every three to four months. Forbidden
Rites (0.5.5) is the current league; the 1.0 release league arrives in
December; Runes of Aldur (0.5) came before. The user plays each league for a
few weeks to a couple of months, stops, and returns when the next one starts.
The app must be usable across that cadence: **knowledge carries over,
instances do not.**

Today nothing in the data model knows which league it belongs to. Prices are
the only place the league appears, and that was broken until this morning
(§0). This PRD makes the league a real dimension of the data and of every
view, without letting it clutter the screens used every day.

## 0. Already fixed (2026-09-19, same day)

Variant cost breakdowns showed Perfect Regal at ~366 ex when poe.ninja said
22 ex for Forbidden Rites. Standard-league prices (318 ex) were being used.

Root cause: `useLeague()` returned the placeholder `"Standard"` on the first
render, before Dexie had read the setting, and the Inventory page's
"refresh if stale" effect fired with it. That stored a Standard snapshot,
and every "current price" read the newest snapshot regardless of league.

Fixed by (a) `useLeague()` returning `undefined` until the setting is read,
with every price function refusing to act on an unknown league; (b) "latest
snapshot" being *latest for the selected league* everywhere
(`latestSnapshot(league)`, `useLatestSnapshot`, `useRates`), so a snapshot
from another league can never stand in; (c) refreshing whenever the selected
league changes; (d) the header strip naming the league its prices are for.
Also: the league list now shows every league poe.ninja prices, in its order
(current, previous, their HC variants, Standard, Hardcore) — HC leagues were
filtered out and the list was sorted by an unrelated `indexed` flag.

Frozen figures were never wrong: items crafted yesterday show 30 ex regals
because they froze against a Forbidden Rites snapshot at the time.

## 1. The rule

| Thing | Belongs to a league? | Why |
|---|---|---|
| Craft (desired modifiers, outcome tiers, links, research) | **No** — knowledge | "Is my boot craft profitable again in 1.0?" needs the craft to still exist. |
| Variant (materials plan, base estimate) | **No** — knowledge | Same craft, same recipe; only prices change. |
| Batch | **Yes** | An instance: bases bought, materials applied, in one economy. |
| Item (base price, applications, sale) | **Yes** (via its batch) | Every frozen figure is in one league's divines. |
| Price snapshot | **Yes** (already) | Divine ratios differ per league. |
| Setting `league` | The **selected** league | What "now" means. |

A Forbidden Rites divine and a Standard divine are different units. Nothing
ever sums money across leagues.

## 2. Data model

- `Batch.league: string` — required, set from the selected league at
  creation. Items inherit through `batchId`; do not duplicate it onto items
  unless an index needs it (see §6).
- `PriceSnapshot.league` becomes required.
- `Batch.number` stays "sequential per league" (it already says so in the
  entity comment; the repo counts globally today). Number batches within the
  league.
- Migration (`version(3)` + backup step): every existing batch and snapshot
  without a league gets the selected league at upgrade time; if none is set,
  `"Forbidden Rites"` for the user's current data. Backup import applies the
  same rule. Nothing else changes shape.

Crafts and variants get **no** league field. Their league-specific state
(profit, unsold count, batch list) is derived from batches.

## 3. The selected league is the lens

Every screen shows the selected league by default. That is the resting state
and it needs no extra UI: what you see is this league's data.

- **Crafts list** — per-craft stats (items, unsold, profit, variants) count
  only batches in the selected league. A craft with no batches here shows no
  stats, not zeros, so a carried-over craft reads as "untried this league".
- **Craft page** — batch list filtered to the selected league. Variant cost
  projections use the selected league's latest snapshot (done, §0).
- **Inventory** (unsold / sold) — selected league only. Last league's unsold
  items are not for sale any more.
- **Summary** — selected league only. Grouping by batch/craft/variant is
  unchanged.
- **Price strip** — already names the league.

## 4. Reaching other leagues: one switch, not per-screen tabs

The user's own framing: looking at old leagues is infrequent; creating
batches and selling is constant. So history is one deliberate interaction
away, and it is the *same* interaction everywhere.

- A single **league lens** control lives in the icon rail (bottom, above the
  gear). Resting state: the selected league's short name as a small pill.
  Clicking opens a compact popover: the selected league (checked), then
  "All leagues", then any league that has batches, each with its batch
  count. Nothing else.
- Choosing a league in the popover changes the **lens**, not the setting.
  The setting (Settings page) is where new batches go and what prices are
  fetched for; the lens is what you are looking at. They are usually the
  same. When they differ, the rail pill shows both ("Runes of Aldur ·
  viewing") in the warning colour, and every page title gets a small
  "showing Runes of Aldur" badge so it cannot be forgotten.
- The lens is session state (`sessionStorage`), not a persisted setting: a
  reload comes back to the selected league. Looking at history should never
  become the accidental default.
- "All leagues": lists and summaries group by league first, newest league
  first, with a league heading per group. Money is never totalled across
  groups; a grand total is simply not shown in this mode.
- Creating a batch while the lens is on another league is not possible; the
  "New batch" control says "Switch to <selected league> to start a batch"
  and switches the lens back on click.

Rejected alternatives, so they are not re-litigated: per-craft league tabs
(noise on every craft page for a rare action); a "show history" checkbox on
each list (four checkboxes that drift apart); making the Settings league
the lens (changes where new batches go just to look at old ones).

## 5. Carrying knowledge across a league boundary

When the user comes back for a new league:

- Settings lists the new league first (poe.ninja order). Selecting it fetches
  its prices; there are no batches yet, so every list is empty and every
  craft shows "untried this league". That emptiness is correct.
- Each craft's page keeps a **"Last league"** line under its stats when it
  has batches in a previous league: "Runes of Aldur: 12 items, +9.4 div,
  84 % sold". One line, derived, no interaction. It answers "was this worth
  it before?" without opening the lens. It is hidden when the craft has
  batches in the current league (the current numbers matter more then).
- Desired modifiers, outcome tiers and research links are not versioned per
  league. If the meta shifts, the user edits the craft. Observed tier prices
  (`OutcomeTier.observed`) are frozen money and carry their snapshot, so an
  old observation from another league displays with its league name and a
  "re-check" affordance rather than being silently compared with current
  prices.
- Grading is unaffected: it is a function of the craft's wish list and the
  item, not of prices.

## 6. Queries and indexes

Add `league` to the batches index (`"id, craftId, variantId, stage, number,
league, createdAt"`). Items are reached by batch; the item repo's
"all items" hooks take a set of batch ids for the lens. If a hot path needs
`items.where("league")`, denormalise then, with the batch as the source of
truth.

## 7. Friction budget (unchanged)

- Zero extra clicks on any everyday flow. The lens defaults to the selected
  league; nothing asks which league a batch is for.
- Looking at last league: one click on the rail pill, one click on the
  league. Back: one click on "selected league" (or reload).
- Nothing new on a resting row. No league column in tables when the lens is
  a single league.

## 8. Tests

- Batch creation stamps the selected league; numbering restarts per league.
- Migration gives every legacy batch and snapshot a league; backup
  round-trips it.
- Summary/profit helpers never combine lines from different leagues; the
  "all leagues" grouping yields one group per league and no grand total.
- Crafts-list stats for a craft with batches only in another league are
  absent, not zero.

## 9. Out of scope

Price history per league (poe.ninja "time machine"); comparing the same
craft's margins across leagues in one chart; per-league copies of desired
modifiers. All should be possible later without changing the model above.
