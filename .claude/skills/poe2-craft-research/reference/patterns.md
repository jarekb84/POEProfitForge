# Crafting patterns — novice → master

Reusable recipes. Each one says what it needs, what is **targeted** (deterministic or
side-restricted) versus **gambled** (weighted random), what drives the cost, and when it
pays. A recommendation names the pattern it uses. Add a new pattern when research or the
user turns one up, and mark it [proposed] until the user has run it.

Mechanics, floors and confidence tags: `crafting-mechanics.md`. Prices: `../data/catalogue.md`.
Tiers stack: build a base (N0) → novice rare (N1/N2) → intermediate fixes (I1–I4) →
master finishing (M1–M5) only on items already worth it.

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

## Buying bases (trade filters that make a master craft viable)

- Premiums at tier on the side you're keeping. The **other mods have lower modifier
  levels** than the premiums, so they're whittle targets, not blockers.
- Avoid: corrupted/sanctified, fractured junk, desecrated premiums, crafted slots already
  used unless the crafted mod is part of the plan.
- Set a ceiling: expected sale − expected crafting spend − margin. Recheck when base
  supply thins.
- Pricing the output: search with premiums at min roll, prefixes/suffixes you don't
  control unchecked, and compare the closest comps.

## Choosing a pattern for a slot

1. Is there a cheap guaranteed adder (Perfect essence / alloy / desecrated family) for a
   top-3 demanded mod? → **I1/I2/I3**. This is the strongest signal.
2. Is demand spread over many families that survive a Greater/Perfect floor?
   → **N0/N1** work on their own.
3. Do bases with two premiums on one side trade cheaply relative to finished items?
   → **M4** (with M1–M3 as the tools).
4. Does the item only sell with 2+ premiums at top tier and there's no cheap base?
   → master patterns only. Flag the capital needed.
