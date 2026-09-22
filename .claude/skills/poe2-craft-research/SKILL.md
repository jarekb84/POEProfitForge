---
name: poe2-craft-research
description: Research which PoE2 items to craft for a given build (ascendancy + primary skill). Reads build demand per gear slot from poe.ninja in a browser, joins it with the mod pools, crafting-currency effects and prices, and writes a short markdown report of the top 2–3 crafts with novice/intermediate/master approaches and a confidence rating. Use when the user asks for craft ideas, "what should I craft for <build>", or craft research for a build or skill.
---

# PoE2 craft research

Give the user a **head start**, not a verdict. They check the return on investment on the
trade site themselves. The output is a short markdown report: the 2–3 crafts most worth
their research time, how to craft each one at increasing budgets, and an honest
confidence rating with the reasons behind it.

Inputs (ask only for what's missing):
- **Ascendancy** and **primary skill** (required). The user decides the primary skill;
  don't infer it from poe.ninja.
- A pre-filtered poe.ninja builds URL (optional, preferred).
- A build guide URL (optional).
- Slots (default: Helmet, Body Armour, Gloves, Ring, Amulet, Jewel).

## Tools

- **Playwright MCP** (`.mcp.json`, server `playwright`) for poe.ninja (client-rendered,
  virtualised lists) and poe2db's tabbed modifier tables.
- **WebFetch** for single poe2db item pages (`https://poe2db.tw/us/<Item_Name>`, e.g.
  `Perfect_Regal_Orb`, `Essence_of_the_Abyss`). They're server-rendered and cheaper than
  the browser, and they give the minimum modifier level and exact effect.
- `node .claude/skills/poe2-craft-research/scripts/refresh-catalogue.mjs --if-stale 24`
  builds `data/catalogue.md` (≈250 crafting items: effect text + poe.ninja price). It
  skips the refresh if the file is under 24 h old. Run it first, every time.
- `node .claude/skills/poe2-craft-research/scripts/modpool.mjs --class <Class> --attr <int|str_dex|…> [--min-level N] [--have "a;b"] [--match "a;b"]`
  answers what can roll on a base: families, tier counts, how many tiers survive a
  Greater/Perfect floor, and the desecrated pool. `--subtypes` lists attribute flavours.
  **It has no real weights.** Odds come from poe2db. Jewels aren't in the vendored data:
  use poe2db for jewel pools.

## Knowledge files (read before reasoning)

- `reference/crafting-mechanics.md`: rules the effect text leaves out, confidence-tagged,
  plus an odds cheat sheet. Rules tagged **[verify]** must be checked before a
  recommendation leans on them.
- `reference/patterns.md`: the pattern library (N0–N2, I1–I4, M1–M5), a base-buying
  checklist, and how to pick a pattern.
- `reference/ninja-builds.md`: how to read the build pages.
- `data/catalogue.md`: every crafting item, what it does and what it costs right now.

## Workflow

1. **Refresh and load.** Run `refresh-catalogue.mjs --if-stale 24`. Read the three
   reference files and the catalogue.
2. **Demand per slot** (`reference/ninja-builds.md`). One page load per slot. Capture
   every mod ≥ 10%, the base types, and the character counts. Separate implicits from
   craftable demand.
3. **Guide hints** (optional). If a guide URL is given (or a quick search finds a
   well-known guide for this ascendancy + skill), note what it says each slot needs.
   Guides show the target item, not just popular mods.
4. **Screen the slots.** For each slot, in one or two lines: build share wearing a rare
   there, the top demanded craftable mods, the base flavour to buy (from base types →
   `--attr`). Drop slots where demand is scattered (no mod ≥ ~40%) or mostly implicits.
5. **Look for enablers** on the 3–4 best slots. This is the heart of the skill.
   - On poe2db (browser), open the item class's modifier page for that attribute flavour
     and read the **Essence**, **Desecrated** and **Alloy** sections plus **weights** for
     the demanded families.
   - Match each demanded mod against: a Perfect or Greater essence that guarantees it, an
     alloy that adds it, a desecrated family that is it, a side omen that makes it
     likelier. Price every enabler from the catalogue.
   - Run `modpool.mjs --min-level` to see which demanded families survive a
     Greater/Perfect floor.
   - Write every new fact you confirm (e.g. "Perfect Essence of the Mind adds (4–6)%
     increased maximum Mana on rings") into the **Verified facts** section of
     `reference/crafting-mechanics.md` with the date and source URL.
6. **Cost and odds.** For each candidate, pick patterns from `reference/patterns.md`.
   Estimate the cost per attempt from catalogue prices and the chance of the key hit from
   poe2db weights (cheat sheet formulas). Show the arithmetic briefly. Where a weight is
   missing, say "weight unknown" and don't invent one.
7. **Rank and write** the report (template below). Top 2–3 only. A slot that needs a
   master-tier pattern to sell can rank only if the user's budget allows it; flag the
   capital needed.
8. **Hand-off.** In chat: the report path, the one-line headline per pick, and what the
   user should check on trade (search hints per pick).

## Scoring (explain it, don't hide it)

Rate each pick **High / Medium / Low** confidence from four signals, and name the ones
that decided it:

- **Demand:** share of the build wearing a rare there × how concentrated the top
  craftable mods are (two mods at 70%+ beats six at 20%).
- **Targetability:** a cheap guaranteed adder or side omen exists for a top-3 mod. The
  user's best craft came from exactly this: a ~15 ex Perfect essence adding the second
  mana mod on Arc rings.
- **Odds:** the chance per attempt of reaching a sellable state, from real weights.
- **Cost:** attempt cost versus a plausible sale. Base price is unknown until trade, so
  say what base price would break it.

A pick with no real weights and no verified enabler is at best **Low**.

## Report

Write `docs/research/<YYYY-MM-DD>-<ascendancy>-<skill>.md` (kebab-case), with
frontmatter `title`, `created` (date and time), `status: research`, `build`, `skill`,
`league`, `sources` (URLs visited). Keep the top of the report short:

```markdown
# <Ascendancy> · <Skill> — craft research

**Look at first:** <pick 1, one line> · <pick 2> · <pick 3>

## 1. <Slot> — <base flavour/type> · Confidence: High|Medium|Low
**Why:** <demand numbers>, <enabler + price>, <odds in one line>.
**Target item:** <the 3–5 mods that make it sell>.
**Craft it:**
- *Novice (≈X ex/attempt):* <pattern + steps>.
- *Intermediate (≈Y ex/attempt):* <pattern + steps, what's targeted>.
- *Master (≈Z div):* <pattern, or "not worth it here" with a reason>.
**Check on trade:** <base search (filters per patterns.md "Buying bases") and a ceiling price; finished-item comps>.
**Risks / unverified:** <[verify] rules this leans on, unknown weights>.

(2, 3 same shape)

---
## Appendix A — demand per slot
<table per slot: mod, %, implicit?> + character counts + base types

## Appendix B — rejected slots
<one line each: why not>

## Appendix C — sources and assumptions
```

## Rules

- Never invent mechanics, weights, essence mods or prices. Unknown → say so, and add it to
  the report's "unverified" line.
- Prices are ballparks from the catalogue timestamp. Quote them as "≈".
- Don't scrape the trade site. ROI is the user's step.
- Be gentle with the sites: sequential page loads, no retry loops. If blocked, stop and
  report.
- Keep the report scannable. The user reads the top in 30 seconds and digs into one pick.
