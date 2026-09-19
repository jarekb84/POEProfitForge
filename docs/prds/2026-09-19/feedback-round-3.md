---
title: Feedback round 3 — rings, catalysts and re-pasting
created: 2026-09-19 12:30 CDT
source: verbal feedback while crafting a batch of mana rings, with pasted examples (Agony Knuckle, catalysed; two merchant-tab bases with buyout notes)
status: implemented 2026-09-19
builds-on: docs/prds/2026-09-18/feedback-round-2.md
---

# Feedback round 3 — rings, catalysts and re-pasting

A second real batch, this time on rings: regal + exalts to fill six mods,
then a perfect essence or desecration that can remove a modifier, sometimes
catalysts on top. Four things came out of it.

## A. A desired stat counts wherever it lands — prefix, suffix or implicit

Item rarity rolls as a prefix or a suffix (an Essence of Opulence forces the
suffix; a regal or exalt can go either way), and a Gold Ring's implicit is
rarity too — a max-roll implicit is as good as a low T1. The wish list's
prefix/suffix toggle is wanted as a *categorization* (how many prefixes vs
suffixes the craft is chasing), not as a requirement, and the "(wanted P)"
yellow note in the grade table meant nothing.

**Now:** the grader (`src/features/grading/grade.ts`) considers the implicits
alongside the explicit modifiers. When several slots carry the stat the
best-tiered one is credited; the others stay "extra". `landedAffix` records
where it sits (`prefix` / `suffix` / `implicit`) and the grade table shows
that as a slot pill (P / S / I) — the "(wanted …)" note is gone. An implicit
has no tier, so its roll is read across T1–T3: max roll = T1, minimum = T3
(`IMPLICIT_TIER_SPAN`). "Good" is judged on the roll-adjusted tier, which is
unchanged for explicit mods and lets a strong implicit count. The rules
version is bumped, so existing grades read as stale and can be re-graded.
The wish-list toggle stays, with a hover explaining what it is for.

## B. A merchant-tab paste brings its buyout along as the price

Bases bought in a hideout copy with `Note: ~b/o 60 exalted` on them. Typing
60 again is a duplicated action.

**Now:** `parseItemText` keeps `listedPrice` (amount + the note's trade tag);
`knowledge.currencyForTradeTag` maps the tag to a currency (with `div` /
`ex` / `c` shorthand in `src/features/items/listing.ts`). The acquisition
paste freezes it as the purchase price against the current snapshot; with no
snapshot the price cell is pre-filled and commits on Enter. Unknown tags keep
the raw note and leave the cell empty.

## C. Catalyst quality is captured and the in-game numbers shown

`Quality (Mana Modifiers): +20%` was falling into the unparsed sections, and
the per-modifier `— 20% Increased` was being thrown away. The pasted line
shows the raw roll (67% regen) while the game shows 80%.

**Now:** the item carries `catalyst: { scope, pct }` and each affected
modifier `increasedPct`. The raw stat lines are untouched (they are what the
tier and range describe). The detail view shows the catalyst line above the
implicit and, after each scaled modifier, a green `→ +204` /
`→ 80%` computed the way the game rounds (`scaledValuesText`). Verified
against the pasted Agony Knuckle: +170 → +204, 6% → 7%, 67% → 80%.

## D. Every re-pasted result is kept, and the swap is visible

The workflow is: paste the magic base, paste the six-mod rare, then paste
again after a perfect essence (33% to remove a modifier), a desecration, or
catalysts — sometimes several times on one item. Re-pasting overwrote the
result, so "did the essence remove a wanted modifier?" could not be answered.

**Now:** `captureResult` moves the replaced result — with the grade it had
— into `Item.resultHistory` (oldest first; identical text pasted twice is
not a version). The result's modifier list folds in a diff against the
capture before it, or the base (`src/features/items/diff.ts`, identity =
group + tier + affix + templates, not values):

- removed modifiers sit struck-through in red at the end of their affix
  group, with **wanted** when the previous grade had counted them;
- new modifiers are marked only when something was removed, so a swap reads
  as one and the first paste after a base is not a wall of "new";
- a re-rolled value says what it was.

The Result label shows "capture N · −1 removed"; earlier captures are one
click away under the result, each diffed against its own predecessor. The
data is what a later "how often does the essence eat a wanted mod" figure
needs; that figure is not built yet.

`resultHistory` is optional and additive — no schema version, older items
simply have none.

## Out of scope this round

- Interlacing removed lines directly under the modifier that replaced them
  (which one replaced which is not knowable from two pastes).
- A per-craft rate of "wanted modifier removed by the situational step".
