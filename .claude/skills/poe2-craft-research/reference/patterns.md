# Crafting patterns — novice → master

Reusable recipes. Each one says what it needs, what is **targeted** (deterministic or
side-restricted) versus **gambled** (weighted random), what drives the cost, and when it
pays. A recommendation names the pattern it uses. Add a new pattern when research or the
user turns one up, and mark it [proposed] until the user has run it.

Mechanics, floors and confidence tags: `crafting-mechanics.md`. Prices: `../data/catalogue.md`.
Tiers stack: build a base (N0) → novice rare (N1/N2) → intermediate fixes (I1–I5) →
master finishing (M1–M6) only on items already worth it. Before costing any plan, read
**Sequencing a craft** and **Anti-patterns** near the end.

## Novice — gamble on families, the floor trims junk

### N0 · Make your own magic base  [user: runs this]
- **Needs:** a normal base with a good required level (better base defences; e.g. ≥59 on
  str helmets), ideally an exceptional one with an extra socket, and ilvl high enough for
  the tiers you want.
- **Steps:** Perfect Transmutation (floor 70 → the mod is T1/T2 of its family, ~15 ex).
  Repeat on fresh bases until a demanded family lands. Then add a second mod:
  - **rare premium hit** (e.g. +levels on a quarterstaff, <1% per try): Perfect
    Augmentation (floor 70, ~170 ex);
  - otherwise Greater Augmentation (floor 44, ~5 ex).
- **Targeted:** tier (via the floor). **Gambled:** family, weighted, so weights decide
  how many bases this takes.
- **Then:** N1 or N2 to go rare.

### N1 · Magic base → Perfect Regal → Greater Exalts  [user: runs this]
- **Needs:** a magic base with 1–2 demanded mods (bought for 10–50 ex, or from N0).
- **Steps:** Perfect Regal (floor 50, ~20 ex) → 2–3 Greater Exalts (floor 35, ~5 ex each).
  They're used because they're cheap with a usable floor.
- **Targeted:** nothing beyond the floors, which cut low tiers and low-level families.
- **Pays when:** demand is spread across many families, so most hits are sellable. Run
  `modpool.mjs --min-level 50` / `35` to see which demanded families survive.

### N2 · Greater essence start
- **Needs:** a magic base with 1–2 premium mods.
- **Steps:** Greater essence (magic → rare + a guaranteed demanded mod at a mid tier, e.g.
  T4 resistance) → exalts → desecration (I3) for more good mods.
- **Trade-off:** uses the one crafted slot, so no Perfect essence or alloy later
  (unless you add Astrid's Creativity).

## Intermediate — add targeted steps

### I1 · Perfect-essence fix-up  [user: the Arc mana ring, best craft so far]
- **Needs:** a rare with ≥1–2 premium mods and a weak one, **and a cheap Perfect essence
  whose guaranteed mod is a top-demand mod for this slot.**
- **Steps:** Perfect essence: removes one random mod, adds the premium mod. When the
  essence's side is full, removal hits that side. Crystallisation omens pick the side
  explicitly.
- **Targeted:** the added mod. **Gambled:** which mod leaves (1 ÷ removable on the side).
- **Pays when:** the essence mod is in the slot's top ~3 by build usage and the essence
  costs ≲ 30 ex. This is the signal to hunt for: **demanded mod ∩ cheap guaranteed adder.**

### I2 · Alloy fix-up
- Same shape as I1 with an alloy-exclusive mod. Some alloy mods also block heavy junk
  families. Crafted.

### I3 · Desecration: fill, replace, or lock in  [user: helmets/boots/armour]
- **No open affix needed.** On a full item the desecration **replaces** a random mod. With
  Necromancy (~2 ex) it acts on one side only: fills that side if it's open, or replaces a
  random mod on it if it's full.
- **Replace use:** a full side with one bad mod → Necromancy on that side gives
  1 ÷ (mods on side) to remove the bad one, and you choose the new family.
- **Lock-in use:** two premium mods on a side and one opening → desecrate the opening
  directly. Don't exalt and clean up afterwards: a random removal then has a 2/3 chance
  of hitting a premium.
- **Reveal:** choose 1 of 3. Add Abyssal Echoes (~100 ex) to see 6, only on items already
  worth it.
- **Targeted:** side and family choice. **Gambled:** tier, and which mod leaves when full.
- **Stacks with** I1/I2: desecrated mods aren't crafted. Bone prices differ a lot by class
  (Rib cheap, Collarbone much less so); check the catalogue.

### I4 · Side-restricted removal
- Annulment / Chaos plus Sinistral/Dextral Annulment or Erasure to clear a bad mod from one
  side, then refill with Sinistral/Dextral Exaltation. Price the omens: some
  Annulment/Erasure omens cost 9–17 div. M2 is often cheaper.

### I5 · Cross-side swap: bad mod out of one side, good mod into the other  [runic-ward video; proposed]
- **Needs:** a bad mod on side A, an **open slot on side B**, and a Perfect/Corrupted
  essence whose guaranteed mod is a side-B mod you want (boots: Horror → 60% socketed
  augment effect, Hysteria → 30% MS; both suffixes).
- **Steps:** Crystallisation omen for **side A** (Sinistral = prefix) + the side-B
  essence. The removal hits side A and the new mod lands on side B.
- **Targeted:** the added mod, always. The removal too, when side A holds only one
  removable mod. With two removable mods on side A it's 50/50, and so on.
- **Why:** it turns "remove a random mod" into "delete the one bad mod". Without the omen,
  a full side makes the removal land on the essence's own side (I1). The omen lets you
  aim it at the other side instead.
- **Cost:** omen ~0.25–0.5 div + a corrupted essence (Horror ~1.5 div, Hysteria several
  div). Crafted: this is the item's one crafted mod unless Astrid's Creativity is in.
- **Use it early:** it's a control step, so do it before any gamble that could land a
  mod you'd hate to lose on side A.

## Master — Keyson's techniques  [keyson: "3 crafting tips/tricks you must know in 0.5" + wand video]

These replace expensive single-purpose omens (Light ~8 div, Erasure ~9–15 div, Whittling
~11 div) with cheap essence moves. Most need **Astrid's Creativity** (~5 div rune, +1
crafted mod) socketed while crafting; swap it for a value rune at the end.

### M1 · Essence cycling to clear a desecration  (tip 1)
- **Needs:** a side with a **fractured** premium plus two other slots, Astrid's Creativity,
  and two essences that add a mod on that side: the one you want to keep (Keyson: Essence
  of Hysteria, crit damage on gloves, suffix) and a cheap filler (Perfect Essence of
  Opulence, gold find).
- **Target state:** fractured + wanted essence mod + unrevealed desecration on that side.
- **Loop:** desecrate with that side's Necromancy (replaces a random non-fractured mod) →
  re-apply the wanted essence until the state is back. Reveal (Echoes). On a miss,
  alternate filler ↔ wanted essence: each application removes a random non-fractured mod
  on the side, until the desecration is gone and the wanted essence remains. Then
  desecrate again.
- **Why:** one cycle ≈ 30 ex + ~1 div in essences, versus an Omen of Light at several div.
  Around 30 rerolls for the price of two Lights.
- **Pays when:** fractured premium + second premium sells for tens of divines (Keyson:
  monk gloves, fractured +melee levels, hunting Arcane Surge / attack speed).

### M2 · Delete one mod on a side, then desecrate over it  (tip 2)
- **Needs:** a side with exactly one removable mod (others fractured or absent), or
  acceptance of 1 ÷ n odds.
- **Steps:** Crystallisation omen for that side + Essence of the Abyss → the bad mod is
  replaced by **Mark of the Abyssal Lord** (placeholder). Desecrate (Necromancy for that
  side) over the Mark. Bad reveal → repeat Crystallisation + Abyss to remove it (needs
  Astrid's Creativity once a crafted mod is present) → desecrate again.
- **Why:** removal ≈ 1 div per try versus ~11 div for Omen of Light. Keyson rolled a
  spirit-reservation suffix onto a 3-div body armour and finished it at ~20–30 div.
- **Tip:** item with good prefixes and one dead suffix → blow the suffix out this way,
  then exalt or desecrate. Two empty suffixes also sell to gamblers.

### M3 · Whittle handles, blockers and the stair-step  (tip 3)
- **Rules used:** Whittling removes the **lowest modifier-level** mod, and its replacement
  can land on either side if open.
- **Handles:** level-0/1 mods (Mark of the Abyssal Lord, ring max-quality) are always
  whittled first. Use Essence of the Abyss to turn a bad mod into a handle, then whittle
  it (Chaos + Whittling, plain Chaos is fine). That removes it from the other side
  without the ~7 div side-specific Chaos omens.
- **Moving a slot:** with the other side open, the whittle's new mod can land there,
  freeing the side you want to work on.
- **Blockers:** every mod you keep must out-level the one you want gone. Put a high-level
  (≈75) blocker on the side you aren't working on. A desecration is ideal because it's
  removable later with Light.
- **Stair-step:** alternate whittling one side with blocking/desecrating the other.
  Keyson's gold ring: max attack-mod quality with a catalyst first → whittle the quality
  mod to move the slot → desecrate the open prefix (Echoes, Light until an ilvl-75
  blocker) → whittle suffixes to T1 resistances (~15 whittles) → Light cycles for a
  rarity prefix. Result: double rarity, double resistance, attack flats.
- **Cost:** a whittle costs a Chaos plus the omen (~11 div today). Plan for 2–15 per step.

### M4 · Two-premium base, cleaned and finished (Keyson's wand)
Worked example; the shape transfers to any class where two premiums sit on one side and
the other side can be finished with alloys/exalts/desecration.
- **Buy:** T1 crit chance for spells + ≥T4 all spell skills (suffixes; T1 modifier levels
  76/78), where the **third suffix has a low modifier level** (e.g. Intelligence, 55) so a
  whittle takes it. No corrupted/sanctified. Skip bases with a fractured non-premium, a
  desecrated premium (cleaning would destroy it) or "+4 with crafted" (reason not given).
  Ceiling ~30–40 div when finished wands sell for ~100; the premium base (Spellslinger)
  sells for ~200.
- **Steps:**
  1. Sinistral Crystallisation + Essence of the Abyss to strip flat mana, the heaviest
     prefix family, so the whittle's replacement lands as a prefix.
  2. Desecrate the prefix (bone over the Mark) and reveal a **desecration-only** family
     with modifier level above the junk suffix (e.g. gain as extra fire, 65). It blocks
     no regular weight.
  3. Chaos + Whittling until the junk suffix leaves and a prefix arrives (≈2–3 whittles).
     What lands doesn't matter.
  4. Socket Astrid's Creativity.
  5. Sinistral Crystallisation + Transcendent Alloy → cast speed + gain as elemental
     (suffix).
  6. Sinistral Crystallisation + Celestial Alloy → +1 spell skills + mana (prefix).
     This also blocks flat mana.
  7. Perfect Exalt (Greater if early or poor) → last prefix.
  8. Jawbone + Abyssal Echoes (+ Light as needed) → T2+ gain or spell damage.
  9. Swap Astrid's for a +1 spell skills rune (buyers search total levels).
- **Cost (at the time):** base ~20 div + 1–2 whittles (~8 div each) + ~1 Light ≈ 40–50 div.
  Sold at 95–105 (generic) / ~195–220 (Spellslinger). Price by comps with premiums at
  min roll and prefixes unchecked.
- **Caveat (Keyson):** depends on cheap bases. Once many people copy it, bases dry up;
  run the numbers first.

### M5 · Fracture then push
- Fracturing Orb on a rare with ≥4 mods locks one at random (1 ÷ mods to lock the
  premium). Compare with buying an already-fractured base, which is usually cheaper. Then
  work around it with M1–M3.

### M6 · Runic Ward boots (worked example)  [runic-ward video 2026-09; user simulated ×2, both negative]
Useful for its sequence even if the market has moved: every step before the last one is
a control step.
- **Base:** normal two-socket boots, ilvl 82 (35% MS and T1 resistances need it). They
  were ~1c each and rose to 8–10c within days of the video.
- **Steps (video):** Transmute/Augment/Perfect Regal until the suffixes are good (a T1 res)
  → **I5**: Sinistral Crystallisation + Essence of Horror deletes the lone bad prefix
  (mana) and adds a 60% socketed-augment-effect suffix → Perfect Exalt to try for MS
  → Astrid's Creativity (needed from here: a second crafted mod) → **M2**: Sinistral
  Crystallisation + Essence of the Abyss 50/50s the bad prefix into the Mark → Ancient
  Rib over the Mark (it replaces the Mark, so nothing else is at risk) → hit 35% MS →
  **Sovereign Alloy** (Runic Ward prefix; with 3 prefixes it's a 1-in-3 chance to lose
  the MS) → runeforge, quality, runes, Divine, Vaal.
- **Only one removal gamble, and it's last:** the alloy. The creator spent ~12 div,
  called the run lucky, and priced it at ~100 div.
- **User's simulation, round 1** (Craft of Exile, 10 attempts, rare bases with T1 life /
  armour / res): perfect exalts + Ancient Rib + alloy on the same prefix side. **~133 div
  including bases, ~13 div per attempt, the worst ~20 div, one sellable hit (~25–35
  div).** The alloy and the desecration kept removing each other (see the sequencing
  rules below).
- **Round 2:** Greater exalts + Preserved Rib. **~38 div, ~3.8 per attempt.** The best
  result (35% MS, T2 fire res, T1 armour-applies-to-elemental, ~20 div) came from Greater
  exalts alone. Preserved Rib MS rolls were mostly trash tiers, and nothing reached the
  Astrid's gate.
- **Market check (user):** 400+ ward / 35 MS / 40% res boots start at ~25 div, and most
  listings under ~50 div carry **one** crafted mod. The two-craft (Astrid's) versions
  start ~70 div. Price the one-craft route before paying 5 div for Astrid's.

## Buying bases (trade filters that make a master craft viable)

- Premiums at tier on the side you're keeping. The **other mods have lower modifier
  levels** than the premiums, so they're whittle targets, not blockers.
- Avoid: corrupted/sanctified, fractured junk, desecrated premiums, crafted slots already
  used unless the crafted mod is part of the plan.
- Set a ceiling: expected sale − expected crafting spend − margin. Recheck when base
  supply thins.
- Pricing the output: search with premiums at min roll, prefixes/suffixes you don't
  control unchecked, and compare the closest comps.

## Sequencing a craft  [user + runic-ward video, 2026-09-24]

- **Control steps first, gambles last.** Targeted steps (I5, M2, Necromancy to pick a
  side, whittle handles) set up the item. The random-removal gamble goes at the end,
  once, on the fewest mods you'd hate to lose. The user's habit of "cheapest steps
  first" put the gambles up front. The video did the opposite and needed one gamble.
- **Adding can't make the item worse; removing can.** Exalts, essences into an open
  slot and desecration into an open slot only add. Perfect/Corrupted essences, alloys,
  annulments and desecration on a full side remove at random. Take the adding gambles
  freely and the removal gambles rarely.
- **Count the random removers on each side before starting.** Two on one side (e.g.
  Sovereign Alloy + a Rib, both prefixes) can remove each other's mod, and each time
  you pay for the lost one again. User round 1 hit this loop at least twice in 10
  attempts. Keep one random remover per side, or put the cheap one first and land the
  expensive mod over a Mark (M2), where it removes nothing else.
- **Land the most expensive mod last** when the order is free. Then the step exposed to
  a later removal is the cheap one.
- **Gate each expensive step on the item already being worth it.** Astrid's, Ancient
  bones and Echoes go only on items that passed the cheap steps. Aborting at a gate is
  the cheapest outcome. Cost per attempt is mostly set by the gate pass rates.
- **Rehearse anything that costs several divines per attempt** in Craft of Exile's
  crafter first: 10 manual attempts, recording the cost and outcome of each. It showed
  M6 round 1 losing ~100 div before any currency was spent. Ten attempts give a cost
  per attempt you can trust, not a hit rate (1 in 10 fits anything from under 1% to
  ~45%).

## Anti-patterns (tested)

- **Desecration hunting one specific mod.** Six looks at one family (35% MS) mostly
  return other families or low tiers, especially with a Preserved bone. Desecration
  pays when **many** offered families are sellable. For a single must-have mod, price a
  base that already has it.
- **Perfect Exalt + Greater Exaltation (~3 div for two mods) on a side you'll mostly
  overwrite.** If the plan later removes or replaces about half the mods (alloy,
  essence, desecration), those rolls are thrown away. Use Greater exalts, or skip
  straight to the steps that stay.
- **Ancient bone on a side that still has a random remover to come** (the collision
  above). 5 div at risk on a 1-in-3.
- **Astrid's Creativity just for a second craft**, when the price band you're aiming at
  sells with one. It pays when you use its extra slot to cycle essences (M1/M2/I5), or
  when two-craft listings actually sell higher.
- **Copying a fresh video recipe late.** A ~2,000-view video moved the base price
  8–10× in days. Check the base supply and finished-item prices before you commit.

## Cost ladder (user, 2026-09-24; check the catalogue for current prices)

| Band | Tools |
|---|---|
| Cheap (≤ ~0.5 div) | Greater exalts/regals, Perfect Transmute, Necromancy omens, Crystallisation omens (~0.25–0.5), Annulment (~0.5), Preserved Rib |
| Mid (~1–3 div) | Essence of the Abyss (~100–300 ex), Essence of Horror (~1.5), Perfect Exalt (~3), Abyssal Echoes (~150 ex) |
| Expensive (5–10+ div) | Astrid's Creativity (~5), Ancient Rib (5–7), Hysteria (several), Fracturing Orb (~8), Whittling / side-specific Annulment omens (~10) |

At ~10 div per attempt, a 25–35 div sale needs about a 1-in-3 hit rate. Before a
master-band craft, check that the patterns above can plausibly deliver that.

## Choosing a pattern for a slot

1. Is there a cheap guaranteed adder (Perfect essence / alloy / desecrated family) for a
   top-3 demanded mod? → **I1/I2/I3**. This is the strongest signal.
2. Is demand spread over many families that survive a Greater/Perfect floor?
   → **N0/N1** work on their own.
3. Do bases with two premiums on one side trade cheaply relative to finished items?
   → **M4** (with M1–M3 as the tools).
4. Does the item only sell with 2+ premiums at top tier and there's no cheap base?
   → master patterns only. Flag the capital needed.
5. Is there a bad mod on one side and an open slot on the other, with a demanded
   corrupted/Perfect essence mod for that open side? → **I5** before anything random.
6. Whatever the pattern: check the plan against the sequencing rules (one random remover
   per side, gambles last) and quote the cost per attempt against the break-even hit rate.
