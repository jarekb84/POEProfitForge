# PoE2 crafting mechanics — what the catalogue's effect text leaves out

`data/catalogue.md` has every item's in-game description and price. This file holds the
rules that descriptions don't state and the interactions between items. Every rule has a
**confidence** tag. Before a recommendation depends on a rule, check it (poe2db item page,
or ask the user). When you confirm or correct one, edit this file and add the date and
source. This file is meant to accumulate knowledge across runs.

Tags: **[game]** in-game text or datamined data · **[poe2db]** checked on poe2db ·
**[user]** the user's own crafting experience · **[keyson]** from Keyson's crafting
videos (see patterns.md) · **[verify]** believed but unconfirmed.

## Three different "levels" — don't mix them up

- **Required level** (base): the character level needed to *wear* the item. Fixed by base
  type (e.g. Noble Greathelm 59, Warmonger Greathelm 65). Higher required-level bases
  have better base defences. It does **not** decide which modifiers can roll. [user]
- **Item level (ilvl)**: set by where the item dropped. A modifier tier can roll only if
  its modifier level ≤ ilvl. `modpool.mjs --ilvl N` shows what's reachable. [game]
- **Modifier level**: each tier's own level (T1 = highest). Greater/Perfect currency
  floors filter on this. Whittling removes the mod with the lowest one. [game]

## Item shape

- Magic items: at most 1 prefix + 1 suffix. Rare items: at most 3 prefixes + 3 suffixes. [game]
- Mods in the same **group** exclude each other. A family already on the item can't roll
  again. Pass it to `modpool.mjs --have`. [game]
- A family that is on the item drops its weight out of the pool. That's how you **steer**
  random adds: fill or block the heavy families you don't want. [keyson]
- Desecration-only families take up a slot but block no regular family's weight, which
  makes them "free" blockers. [keyson]
- **Spawn weights are not in the game files.** Real odds come from poe2db mod pages (which
  show weights) or Craft of Exile's estimates. Use those numbers and name the source.
  Never treat the vendored RePoE weights as odds; they're all 1. [game]

## Tiered currency: minimum modifier level  [poe2db, 2026-09-22]

| Orb | Greater | Perfect | What it does |
|---|---|---|---|
| Transmutation | 44 | **70** | normal → magic, 1 mod |
| Augmentation | 44 | **70** | magic + 1 mod |
| Regal | 35 | 50 | magic → rare, + 1 mod |
| Exalted | 35 | 50 | rare + 1 mod |
| Chaos | 35 | 50 | rare: remove random, add random |

- The floor cuts low tiers **and** whole families whose best tier is below it, which also
  shrinks the junk in the pool. `modpool.mjs --min-level N` shows which demanded families
  survive (0 tiers ≥ min = can't be hit).
- Why the user's staples work: a Perfect Regal (floor 50, ~20 ex) and a Greater Exalt
  (floor 35, ~5 ex) are cheap with a decent floor. A Perfect Transmute (floor 70, ~15 ex)
  gives a T1/T2 on a fresh base. A Perfect Augment (floor 70) costs ~170 ex, so only use
  it after a rare hit. Prices move; read the catalogue. [user + poe2db]
- Essence tiers (Lesser → Greater → Perfect) raise the guaranteed modifier's tier; they
  don't set a floor on other rolls. [user]

## Essences

- Lesser / normal / Greater: **magic → rare, adding one guaranteed modifier**. [game]
- **Perfect** (and Corrupted, and "Essence of X" specials like Hysteria and the Abyss) on a
  **rare**: **remove one random modifier, then add the guaranteed one**. [game]
- If the added mod is a suffix and suffixes are full, the removal must hit a suffix (and
  likewise for prefixes). Keyson relies on this ("Hysteria is always a suffix"). [user + keyson]
- Omen of Sinistral / Dextral Crystallisation: the removal hits only prefixes / only
  suffixes. On a side holding a single removable mod, removal is deterministic. [game + keyson]
- The removal side and the added mod's side are independent. A suffix essence under
  **Sinistral** Crystallisation removes a *prefix* and adds the suffix (needs an open
  suffix). This is the cross-side swap, patterns.md I5. [runic-ward video; verify]
- **Essence of the Abyss** adds **Mark of the Abyssal Lord**: modifier level 0, prefix or
  suffix, any equipment. It's a cheap removable placeholder, and whittling always picks
  it because it's the lowest-level mod. [poe2db + keyson]
- Which modifier an essence adds per item class: look it up on poe2db (the class's
  modifier page, Essence section) and log it below.
- **Crafted modifiers:** essence and alloy mods are "crafted". An item holds **one**.
  Desecrated mods are not crafted. [user]
  **Astrid's Creativity** (augment rune, ~5 div) gives +1 crafted modifier, which is what
  allows essence-on-essence cycling. It isn't retrievable, but another augment/rune can
  replace it, so the finished item shows no trace of it. [poe2db + keyson]

## Alloys (Verisium)

- Same shape as a Perfect essence: remove a random modifier, add a guaranteed
  **alloy-exclusive** modifier. Crafted (counts against the limit). [game + user]
- Examples on wands: Transcendent → cast speed + gain as elemental; Celestial → +1 spell
  skills + mana. The Celestial mod also blocks the heavy flat-mana family. [keyson]
  Check poe2db per class.

## Desecration (Abyss bones)

- Bone sets the class: Jawbone → weapon/quiver, Rib → armour, Collarbone →
  amulet/ring/belt, Cranium → jewel. Ancient bones: minimum modifier level 40 [poe2db];
  Preserved show no floor on poe2db. [game]
- **No open affix needed.** On a full item, desecrating **removes a random modifier** and
  puts the unrevealed desecrated mod in its place. On an item with an open slot it fills
  the slot. [user + keyson]
- **Necromancy omens (Sinistral = prefix, Dextral = suffix)** restrict the desecration to
  that side. If the side has an opening it fills it; if the side is full it replaces a
  random mod on that side. They don't "open" anything. [user + keyson]
  With a fractured mod on the side, removal can only hit the others.
- When revealed you **choose 1 of 3** offered families. The tier is random. Omen of
  Abyssal Echoes: reroll the three once (≈6 looks). [user + game]
- Omen of the Liege / Sovereign / Blackblooded: guarantee an Amanamu / Ulaman / Kurgal
  modifier (weapon or jewellery). [game]
- Omen of Light: the next Annulment removes only desecrated mods. It costs several divines,
  and the essence cycling in patterns.md M1/M2 replaces it at a fraction of the cost. [game + keyson]
- **Lock-in:** with two premium mods on a side and one opening, desecrating the opening is
  safer than exalting it and cleaning later. A random removal would have a 2/3 chance of
  hitting a premium. [user]

## Whittling

- Omen of Whittling + Chaos Orb (any tier): removes the **lowest modifier-level** mod, then
  adds a random mod. The new mod can land on **either side** if that side has an opening,
  so whittling can "move" a slot across. [game + keyson]
- Level-0/1 mods (Mark of the Abyssal Lord, ring max-quality mods) are always the
  whittle target, which makes them deterministic handles. [keyson]
- **Blockers:** to protect good mods, everything else must have a higher modifier level
  than the mod you want gone. Desecrated mods (≈65) make removable blockers (Omen of Light
  takes them off later). [keyson]
- To make the whittle's replacement land on a chosen side, open that side and keep its
  heavy families unblocked (e.g. clear flat mana from a wand's prefixes first). [keyson]

## Side and targeting omens

| Omen | Next … | Effect |
|---|---|---|
| Sinistral / Dextral Exaltation | Exalted Orb | adds only a prefix / only a suffix |
| Greater Exaltation | Exalted Orb | adds two random modifiers |
| Catalysing Exaltation | Exalted Orb | consumes catalyst quality to favour that modifier type |
| Sinistral / Dextral Erasure | Chaos Orb | removes only a prefix / only a suffix |
| Whittling | Chaos Orb | removes the lowest-level modifier |
| Sinistral / Dextral Annulment | Orb of Annulment | removes only a prefix / only a suffix |
| Light | Orb of Annulment | removes only desecrated modifiers |
| Sinistral / Dextral Crystallisation | Perfect/Corrupted essence | removes only a prefix / only a suffix |
| Sinistral / Dextral Necromancy | desecration | adds (and, if full, replaces) only a prefix / only a suffix |

Prices vary a lot (Necromancy ~2 ex, Whittling ~11 div). Cost them every run.

## Other deterministic tools

- Fracturing Orb: fractures (locks) a random modifier on a rare with ≥4 mods. [game]
- Divine Orb: rerolls values within tiers. Omen of the Blessed limits it to implicits. [game]
- Hinekora's Lock: foresee the next result. Hundreds of divines; ignore.
- A final rune (e.g. +1 spell skills) raises "total levels" and trade searches filter on
  that. Swap Astrid's Creativity for it at the end. [keyson]

## Odds cheat sheet

- One roll hitting family F: p = w(F) ÷ Σw(open families of the affix types that can
  roll). With both prefix and suffix open and no side omen, sum both pools.
- n tries: P(≥1 hit) = 1 − (1 − p)^n. Expected tries = 1/p. Expected cost = cost per try ÷ p.
- Desecration, choose 1 of 3: P(target offered) ≈ 1 − (1 − p)³, or ≈ 1 − (1 − p)⁶ with
  Abyssal Echoes (p = share within the desecrated pool).
- Random removal (Perfect essence, alloy, desecration on a full side): P(hitting the bad
  one) = 1 ÷ removable mods on the eligible side(s). A fractured mod isn't removable.
- Always state the weights you used and where they came from.

## Verified facts (append; newest first)

<!-- Format: - YYYY-MM-DD · fact · source (poe2db URL / in-game / user) -->
- 2026-09-24 · **Runic Ward boots market:** 400+ ward + 35% MS + 40% res from ~25 div; most
  listings under ~50 div have one crafted mod; two-craft (Astrid's) versions from ~70 div.
  Two-socket normal ilvl-82 bases went 1c → 8–10c after a small video · user, trade site
- 2026-09-24 · A Preserved Rib shows no modifier-level floor, and in 10 simulated boots attempts
  its MS rolls were mostly low tiers (10–15%). Ancient Rib (floor 40) gave T1–T3 MS about 6 in 10 ·
  user, Craft of Exile crafter
- 2026-09-22 · **Bow essences:** Perfect Battle → **+2 to Level of all Attack Skills** (suffix, lvl 72,
  essence-only, so it stacks with natural +proj levels) · Perfect Abrasion/Ice/Flames/Electricity →
  (15–20)% gain as extra phys/cold/fire/lightning (prefix, one group) · Perfect Haste → Onslaught on
  kill · Greater Abrasion (16–24)-(28–42) flat phys · Greater Ice (31–38)-(47–59) flat cold · Greater
  Seeking +(3.11–3.8)% crit (T1 natural is 4.41–5) · poe2db.tw/us/Perfect_Essence_of_Battle, /Essence
- 2026-09-22 · **Bow weights** (poe2db): prefixes 44,755 = flat phys 6,300 (9t) · fire 5,880 · cold
  5,880 · lightning 8,820 (10t each) · phys% 3,775 (8t) · phys%/accuracy 5,300 (8t) · accuracy 5,800 ·
  ele-attack% 3,000. Suffixes 52,277 = +proj levels **1,600 (4t)** · crit chance 3,875 (6t) · crit dmg
  3,875 · Surpassing extra arrow **1,025 (4t)** · Dex 8,000 · life/mana per kill 6,000 each · leech
  3,001 each · attr req 5,000 · life per hit 4,000 · attack speed 3,900 · light radius 3,000.
  Bow desecrated: Kurgal cold pen (15–25)% / chain from terrain / quiver bonuses (30–40)% (prefixes).
  Obliterator Bow implicit = 50% reduced Projectile Range; Warmonger none · poe2db.tw/us/Bows
- 2026-09-22 · **Ring/Gloves have no adder for flat attack damage.** Ring essences: life/mana
  prefixes only; Swift Alloy (7–9)% attack speed suffix (ring); **Sovereign Alloy on jewellery =
  (20–30)% increased Explicit Resistance Modifier magnitudes (prefix)**. Ring prefixes 69,500 (flat
  phys to attacks 7,800, each ele to attacks 3,900). Dex gloves prefixes 63,700 (flat phys 7,800, ele
  3,900 each); gloves suffix Deflection 5,000; gloves Perfect/Alloy prefix "Damage Penetrates (9–15)%
  Elemental Resistances" (source item unchecked) · poe2db.tw/us/Rings, /Gloves_dex
- 2026-09-22 · **Dex body weights:** prefixes 54,000 = life 13,000 · flat eva 11,000 · eva% 8,000 ·
  eva%/life 6,000 · eva%/flat eva 6,000 · thorns 7,000 · Spirit 3,000. Suffix Deflection 6,000 of
  70,500. Desecrated body suffix "Prevent +(3–5)% of Damage from Deflected Hits". Slipstrike Vest:
  req 70, 519 eva, implicit −0.03 base movement speed · poe2db.tw/us/Body_Armours_dex, /Slipstrike_Vest
- 2026-09-22 · Int helmet prefixes 56,200 = life 10,000 · mana 10,000 · flat ES 8,000 · ES% 7,000 ·
  ES%/life 6,000 · ES%/mana 6,000 · accuracy 6,200 · rarity 3,000 · poe2db.tw/us/Helmets_int
- 2026-09-22 · Runeforged bases show extra pools on poe2db ("Kolr's Hunt" on dex gloves: +proj
  damage, Surpassing extra projectile, +Mark levels; "Medved's Tending" on dex body). How a base gets
  them is [verify] · poe2db.tw/us/Gloves_dex
- 2026-09-22 · **Perfect essences, per class:** Mind → Ring (4–6)% max Mana (ring only) ·
  Body → Body (8–10)% max Life · Enhancement → Amulet (20–30)% global Armour/Eva/ES ·
  Infinite → Amulet (7–10)% Str/Dex/Int · Sorcery → Wand +3 all Spell Skills (suffix, lvl 72),
  Staff +5 · Alacrity → Wand/Focus (18–20)% Mana Cost Efficiency · Command → Sceptre Aura
  Magnitudes (15–20)% · Thawing → Helmet cold recoup · Grounding → Gloves lightning recoup ·
  Insulation → Belt fire recoup · Seeking → Body crit-dmg-taken · Ruin → Body phys-as-chaos ·
  Opulence → Gloves gold · Haste/Battle/Abrasion/Flames/Ice/Electricity → martial weapons only ·
  poe2db.tw/us/Essence
- 2026-09-22 · **Essence of Hysteria** (remove + add): Helmet +1 minion levels · Body thorns ·
  Gloves (25–29)% crit dmg · **Boots 30% Movement Speed** · **Ring (50–59)% Mana Regen** ·
  Amulet (19–21)% dmg recouped as Life · Belt stun threshold · Shield block · Quiver bow dmg ·
  Focus ES recharge. Horror → Gloves/Boots 60% Socketed Augment effect. Breach → Jewellery
  +20% max quality. Delirium → Body random notable. Insanity → Belt 2 enchants on corruption ·
  poe2db.tw/us/Essence
- 2026-09-22 · Greater Essence of the Mind (magic → rare): Belt/Boots/Gloves/Helmet +(80–89)
  mana, Jewellery +(90–104). Greater Alacrity: Wand/Focus (25–28)% cast speed. Greater Sorcery:
  Wand/Focus (75–89)% spell dmg. Greater Seeking: Wand/Focus (47–53)% spell crit ·
  poe2db.tw/us/Essence
- 2026-09-22 · **Alloys:** Celestial → Staff/Wand +(142–188) mana & +1 all Spell Skills
  (prefix); martial: accuracy & attack speed · Transcendent → Wand/Focus (26–31)% cast speed &
  (7–11)% ele as extra cold (suffix); Staff (39–47)% & (11–16)%; martial (15–20)% phys & all attr
  · **Sovereign → weapons (20–30)% Socketed Augment effect**; armour Runic Ward; jewellery/belt
  (20–30)% explicit resistance magnitudes · Mystic → Helmet spell AoE, Gloves attack AoE,
  **Boots +(10–15) Spirit**, Wand/Staff/Sceptre +1 Elemental Infusion · Adaptive → Wand fire
  while missing ward, Sceptre Puppet Master · Runebinder's → Wand +1 Limit for Elemental Skills
  · Runic → jewellery/belt Runic Ward · poe2db.tw/us/<Name>_Alloy
- 2026-09-22 · Crests (Medved's/Olroth's/Uhtred's/Vorana's) only transform **uniques** at the
  Verisium Anvil; irrelevant to rare crafting · poe2db.tw/us/Medveds_Crest_of_the_Circle
- 2026-09-22 · **poe2db weights** are listed per family (≈1000 per tier is typical; chaos res
  250/tier; body-armour Spirit 375/tier; amulet Spirit 480/tier). Cast speed on **rings (5) and
  amulets (6)** shows placeholder weights, so treat it as unknown. The site says weights "cannot
  be obtained from game files" · poe2db class pages
- 2026-09-22 · Shared groups: wand "+# to Level of all {Spell, Fire, Cold, Lightning, Chaos,
  Physical} Spell Skills" = one group (29 tiers, 13,500 w). Amulet "+# to Level of all {Spell,
  Minion, Melee, Projectile} Skills" = one group (3,400 w). modpool.mjs shows each under one
  family name · poe2db.tw/us/Wands, /Amulets
- 2026-09-22 · Desecrated highlights: **Amulet suffix Ulaman "+1 to Level of all Skills"**,
  Kurgal "+(3–5)% Quality of all Skills"; Helmet suffix Spirit Reservation Efficiency (4–8)%,
  Mana Cost Efficiency (6–10)%; Body suffix Spirit Reservation Efficiency (6–12)%; Wand prefix
  Amanamu (74–89)% Elemental Damage · poe2db class pages
- 2026-09-22 · Minimum modifier levels: Transmutation/Augmentation Greater 44, Perfect 70;
  Regal/Exalted/Chaos Greater 35, Perfect 50; Ancient Rib 40; Preserved Rib none shown ·
  poe2db item pages
- 2026-09-22 · Essence of the Abyss → "Mark of the Abyssal Lord", modifier level 0, prefix
  or suffix, all equipment · poe2db.tw/us/Essence_of_the_Abyss
- 2026-09-22 · Astrid's Creativity: "Can have 1 additional Crafted Modifiers", augment
  socket, replaceable not retrievable · poe2db.tw/us/Astrids_Creativity
