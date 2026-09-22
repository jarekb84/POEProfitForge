// Where a wanted stat may land: the implicit, either affix, a desecrated line.
import { describe, expect, it } from "vitest";
import type { DesiredModifier } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import { gradeWithRules, rollOnlyTier } from "./grade";
import { NO_LOOKUPS } from "./lookups";
import { DEFAULT_WEIGHTS } from "./weights";

const mod = (
  over: Partial<DesiredModifier> & Pick<DesiredModifier, "template" | "affix">,
): DesiredModifier => ({ id: over.template, class: "good", ...over });

const W = DEFAULT_WEIGHTS;

describe("implicits", () => {
  const goldRing = (rarity: number, suffixRarity?: number) =>
    parseItemText(
      [
        "Item Class: Rings",
        "Rarity: Rare",
        "Agony Knuckle",
        "Gold Ring",
        "--------",
        "Item Level: 82",
        "--------",
        "{ Implicit Modifier }",
        `${rarity}(6-15)% increased Rarity of Items found`,
        "--------",
        '{ Prefix Modifier "Zaffre" (Tier: 1) — Mana }',
        "+170(165-179) to maximum Mana",
        ...(suffixRarity === undefined
          ? []
          : [
              '{ Suffix Modifier "of Plunder" (Tier: 3) }',
              `${suffixRarity}(11-14)% increased Rarity of Items found`,
            ]),
      ].join("\n"),
    );
  const rules = {
    desiredMods: [
      mod({ template: "#% increased Rarity of Items found", affix: "suffix", buildPct: 100 }),
    ],
  };

  it("matches a desired stat that landed as the implicit, but grades it filler", () => {
    const g = gradeWithRules(rules, goldRing(15), W, NO_LOOKUPS);
    expect(g.missed).toEqual([]);
    expect(g.matches[0]?.tier).toBeUndefined();
    expect(g.matches[0]).toMatchObject({
      landedAffix: "implicit",
      roll: 1,
      effectiveTier: 1,
      // Filler class points at a max roll — the 100% build share does not lift it.
      class: "good",
      effectiveClass: "filler",
      basePoints: W.classPoints.filler,
      credit: 10,
      modifierIndex: 0,
    });
    expect(g.matches[0]?.buildPct).toBeUndefined();
    expect(g.tierCounts).toEqual({ implicit: 1 });
    expect(g.extraCount).toBe(1); // the mana prefix, not the implicit
    // An implicit is not one of the item's affixes: it never pads the count.
    expect(g.relevantCount).toBe(0);
    expect(g.relevantMultiplier).toBe(W.relevantMultiplier[3]);
  });

  it("still reads an implicit's roll, so a minimum roll is worth less", () => {
    expect(rollOnlyTier(1)).toBe(1);
    expect(rollOnlyTier(0.5)).toBe(2);
    expect(rollOnlyTier(0)).toBe(3);
    const g = gradeWithRules(rules, goldRing(6), W, NO_LOOKUPS);
    expect(g.matches[0]).toMatchObject({
      landedAffix: "implicit",
      effectiveTier: 3,
      credit: 6,
      effectiveClass: "filler",
    });
  });

  it("never grades an implicit premium, however the wish list filed it", () => {
    // The real item: +21(20-30) maximum Mana on a ring is a T11 prefix roll,
    // not the premium T1 prefix the wish list means.
    const item = parseItemText(
      [
        "Item Class: Rings",
        "Rarity: Rare",
        "Dusk Knot",
        "Lazuli Ring",
        "--------",
        "Item Level: 82",
        "--------",
        "{ Implicit Modifier — Mana }",
        "+21(20-30) to maximum Mana",
        "--------",
        '{ Crafted Prefix Modifier "Essences" — Mana }',
        "6(4-6)% increased maximum Mana",
      ].join("\n"),
    );
    const g = gradeWithRules(
      {
        desiredMods: [
          mod({ template: "# to maximum Mana", affix: "prefix", buildPct: 60, class: "premium" }),
          mod({
            template: "#% increased maximum Mana",
            affix: "prefix",
            buildPct: 70,
            class: "premium",
          }),
        ],
      },
      item,
      W,
      NO_LOOKUPS,
    );
    const implicit = g.matches.find((m) => m.landedAffix === "implicit");
    expect(implicit).toMatchObject({ class: "premium", effectiveClass: "filler", credit: 6 });
    // The crafted prefix is tierless too, but it *is* an affix: a max roll is premium.
    const crafted = g.matches.find((m) => m.landedAffix === "prefix");
    expect(crafted).toMatchObject({ effectiveClass: "premium", credit: 190 });
    expect(g.counts.premium).toBe(1);
    expect(g.counts.filler).toBe(1);
    expect(g.relevantCount).toBe(1);
  });

  it("places a tierless crafted mod by its roll, like an implicit — a max roll is a T1 premium", () => {
    const manaRing = parseItemText(
      [
        "Item Class: Rings",
        "Rarity: Rare",
        "Brood Loop",
        "Topaz Ring",
        "--------",
        "Item Level: 82",
        "--------",
        '{ Crafted Prefix Modifier "Essences" — Mana }',
        "6(4-6)% increased maximum Mana",
        '{ Prefix Modifier "Zaffre" (Tier: 1) — Mana }',
        "+170(165-179) to maximum Mana",
      ].join("\n"),
    );
    const g = gradeWithRules(
      {
        desiredMods: [
          mod({
            template: "#% increased maximum Mana",
            affix: "prefix",
            buildPct: 70,
            class: "premium",
          }),
          mod({ template: "# to maximum Mana", affix: "prefix", buildPct: 60, class: "premium" }),
        ],
      },
      manaRing,
      W,
      NO_LOOKUPS,
    );
    expect(g.matches[0]?.tier).toBeUndefined();
    expect(g.matches[0]).toMatchObject({
      roll: 1,
      effectiveTier: 1,
      effectiveClass: "premium",
      credit: 190,
    });
    expect(g.counts.premium).toBe(2);
    expect(g.premiumSynergy).toBe(1.5);
    // A bottom roll reads as T3: good, not premium.
    const low = gradeWithRules(
      {
        desiredMods: [
          mod({ template: "#% increased maximum Mana", affix: "prefix", class: "premium" }),
        ],
      },
      parseItemText(manaRing.raw.replace("6(4-6)%", "4(4-6)%")),
      W,
      NO_LOOKUPS,
    );
    expect(low.matches[0]).toMatchObject({ effectiveTier: 3, effectiveClass: "good" });
  });

  it("credits both slots when the implicit and an affix carry the same stat", () => {
    // A max-roll implicit no longer swallows the wish: the suffix is a hit too.
    const g = gradeWithRules(rules, goldRing(15, 14), W, NO_LOOKUPS);
    expect(g.matches).toHaveLength(2);
    expect(g.matches[0]).toMatchObject({ landedAffix: "suffix", tier: 3, effectiveClass: "okay" });
    expect(g.matches[1]).toMatchObject({ landedAffix: "implicit", effectiveClass: "filler" });
    expect(g.extraCount).toBe(1); // the mana prefix only
    expect(g.relevantCount).toBe(1); // the suffix; the implicit does not count
  });
});

describe("a stat that landed twice", () => {
  // The reported item: lightning resistance as the implicit and as a T2
  // suffix. The suffix was being counted as an unlisted extra — trash.
  const spiritCoil = parseItemText(
    [
      "Item Class: Rings",
      "Rarity: Rare",
      "Spirit Coil",
      "Topaz Ring",
      "--------",
      "Item Level: 82",
      "--------",
      "{ Implicit Modifier — Elemental, Lightning, Resistance }",
      "+30(20-30)% to Lightning Resistance",
      "--------",
      '{ Prefix Modifier "Zaffre" (Tier: 1) — Mana }',
      "+168(165-179) to maximum Mana",
      '{ Suffix Modifier "of the Lightning" (Tier: 2) — Elemental, Lightning, Resistance }',
      "+38(36-40)% to Lightning Resistance",
      '{ Suffix Modifier "of the Savant" (Tier: 2) — Attribute }',
      "+28(28-30) to Intelligence",
    ].join("\n"),
  );

  it("does not trash the affix copy when the implicit carries the stat too", () => {
    const g = gradeWithRules(
      {
        desiredMods: [
          mod({ template: "#% to Lightning Resistance", affix: "suffix", buildPct: 50 }),
        ],
      },
      spiritCoil,
      W,
      NO_LOOKUPS,
    );
    expect(g.matches).toHaveLength(2);
    expect(g.matches[0]).toMatchObject({
      landedAffix: "suffix",
      tier: 2,
      effectiveClass: "good",
      credit: 62,
    });
    expect(g.matches[1]).toMatchObject({ landedAffix: "implicit", effectiveClass: "filler" });
    expect(g.counts.good).toBe(1);
    expect(g.counts.filler).toBe(1);
    // Trash is the mana prefix and the intelligence suffix — not the res suffix.
    expect(g.extraCount).toBe(2);
    expect(g.counts.trash).toBe(2);
  });

  it("credits a stat that landed on both affixes", () => {
    const item = parseItemText(
      [
        "Item Class: Rings",
        "Rarity: Rare",
        "Agony Knuckle",
        "Gold Ring",
        "--------",
        "Item Level: 82",
        "--------",
        '{ Prefix Modifier "Hoarder" (Tier: 1) }',
        "19(16-19)% increased Rarity of Items found",
        '{ Suffix Modifier "of Plunder" (Tier: 1) }',
        "14(14-17)% increased Rarity of Items found",
      ].join("\n"),
    );
    const g = gradeWithRules(
      {
        desiredMods: [
          mod({
            template: "#% increased Rarity of Items found",
            affix: "suffix",
            class: "premium",
          }),
        ],
      },
      item,
      W,
      NO_LOOKUPS,
    );
    expect(g.matches.map((m) => m.landedAffix)).toEqual(["prefix", "suffix"]);
    expect(g.extraCount).toBe(0);
    expect(g.counts.trash).toBe(0);
    expect(g.relevantCount).toBe(2);
    expect(g.counts.premium).toBe(2);
    expect(g.premiumSynergy).toBe(W.premiumSynergy[2]);
  });
});
