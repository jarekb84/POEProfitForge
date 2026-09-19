import { describe, expect, it } from "vitest";
import type { DesiredModifier } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import {
  effectiveTierOf,
  gradeWithRules,
  implicitEffectiveTier,
  rollPosition,
  rulesVersion,
  tierFactor,
  tierFactorAt,
} from "./grade";

const RESULT = parseItemText(`Item Class: Rings
Rarity: Rare
Doom Whorl
Topaz Ring
--------
Item Level: 79
--------
{ Implicit Modifier — Lightning, Resistance }
+25(20-30)% to Lightning Resistance (implicit)
--------
{ Prefix Modifier "Athlete's" (Tier: 2) — Life }
+119(100-119) to maximum Life
{ Prefix Modifier "Blazing" (Tier: 3) — Damage, Elemental, Fire }
Adds 12(11-16) to 22(19-24) Fire Damage to Attacks
{ Suffix Modifier "of the Yeti" (Tier: 4) — Elemental, Cold, Resistance }
+31(31-35)% to Cold Resistance
{ Suffix Modifier "of the Bear" (Tier: 6) — Attribute }
+10(9-12) to Strength
`);

const mod = (
  over: Partial<DesiredModifier> & Pick<DesiredModifier, "template" | "affix">,
): DesiredModifier => ({ id: over.template, ...over });

const noResolve = () => undefined;

describe("gradeWithRules", () => {
  const rules = {
    desiredMods: [
      mod({ template: "# to maximum Life", affix: "prefix", buildPct: 90 }),
      mod({ template: "#% to Cold Resistance", affix: "suffix", buildPct: 60 }),
      mod({ template: "#% increased Cold Damage", affix: "prefix", buildPct: 40 }),
      mod({ template: "# to Strength", affix: "suffix" }), // unknown build % → 0.5
    ],
    outcomeTiers: [
      { id: "o1", name: "1P1S", minScore: 50 },
      { id: "o2", name: "2P2S", minScore: 200 },
    ],
  };

  it("scores integer points from build %, tier and roll — never from a typed weight", () => {
    const g = gradeWithRules(rules, RESULT, noResolve, () => "2026-09-17T00:00:00Z");
    // Life: max-roll T2 → T2.0 → 0.85 × 0.9 = 76.5 → 77 (rounded).
    // Cold res: bottom-roll T4 → T4.5 → halfway 0.35→0.2 = 0.275 × 0.6 = 16.5 → 17.
    // Strength: roll 1/3 through T6 → T6.33 → floor 0.2 × 0.5 = 10.
    expect(g.matches.map((m) => [m.template, m.effectiveTier, m.credit])).toEqual([
      ["# to maximum Life", 2, 77],
      ["#% to Cold Resistance", 4.5, 17],
      ["# to Strength", 6.33, 10],
    ]);
    expect(g.score).toBe(104);
    expect(Number.isInteger(g.score)).toBe(true);
    expect(g.missed.map((m) => m.template)).toEqual(["#% increased Cold Damage"]);
    expect(g.tierCounts).toEqual({ "2": 1, "4": 1, "6": 1 });
    expect(g.extraCount).toBe(1); // Blazing fire damage isn't in the wish list
    expect(g.suggestedTierId).toBe("o1");
    expect(g.gradedAt).toBe("2026-09-17T00:00:00Z");
  });

  it("labels the item by good-mod count (T1/T2) and key flag, not by a threshold", () => {
    const g = gradeWithRules(rules, RESULT, noResolve);
    expect(g.goodCount).toBe(1);
    expect(g.keyPresent).toBe(false);
    expect(g.label).toBe("1 good");
  });

  it("multiplies the whole score when a key modifier lands", () => {
    const keyed = {
      ...rules,
      desiredMods: rules.desiredMods.map((m) =>
        m.template === "#% to Cold Resistance" ? { ...m, key: true } : m,
      ),
    };
    const g = gradeWithRules(keyed, RESULT, noResolve);
    expect(g.score).toBe(104 * 3);
    expect(g.keyPresent).toBe(true);
    expect(g.label).toBe("1 good ★");
    expect(g.suggestedTierId).toBe("o2");
    expect(gradeWithRules({ ...keyed, keyMultiplier: 10 }, RESULT, noResolve).score).toBe(1040);
  });

  it("does not multiply when the key modifier is missing", () => {
    const keyed = {
      ...rules,
      desiredMods: rules.desiredMods.map((m) =>
        m.template === "#% increased Cold Damage" ? { ...m, key: true } : m,
      ),
    };
    const g = gradeWithRules(keyed, RESULT, noResolve);
    expect(g.score).toBe(104);
    expect(g.keyPresent).toBe(false);
  });

  it("matches a stat that landed as the other affix, and says so", () => {
    // The wish list guessed prefix; the ring has cold resistance as a suffix.
    const g = gradeWithRules(
      { desiredMods: [mod({ template: "#% to Cold Resistance", affix: "prefix", buildPct: 100 })] },
      RESULT,
      noResolve,
    );
    expect(g.matches).toHaveLength(1);
    expect(g.matches[0]).toMatchObject({ affix: "prefix", landedAffix: "suffix", tier: 4 });
  });

  it("matches the desecrated '+1 to Level of all Melee Skills' suffix wished for as a prefix", () => {
    const gloves = parseItemText(`Item Class: Gloves
Rarity: Rare
Foe Talons
Ornate Cuffs
--------
Item Level: 82
--------
{ Prefix Modifier "Flaring" (Tier: 1) — Damage, Physical, Attack }
Adds 12(12-19) to 30(22-32) Physical Damage to Attacks
{ Desecrated Suffix Modifier "of Combat" (Tier: 2) — Attack }
+1 to Level of all Melee Skills
`);
    const g = gradeWithRules(
      {
        desiredMods: [
          mod({ template: "# to Level of all Melee Skills", affix: "prefix", buildPct: 80 }),
        ],
      },
      gloves,
      noResolve,
    );
    expect(g.missed).toEqual([]);
    // Fixed-value mod: no range, so the tier stands as-is (T2 → 0.85 × 0.8 = 68).
    expect(g.matches[0]).toMatchObject({ landedAffix: "suffix", roll: undefined, credit: 68 });
    expect(g.goodCount).toBe(1);
  });

  it("matches through a stat resolver when the text differs but the stat is the same", () => {
    const resolver = (t: string) => (t.includes("Cold Resistance") ? "cold_res" : undefined);
    const g = gradeWithRules(
      {
        desiredMods: [
          mod({
            template: "+#% to Cold Resistance (alt text)",
            affix: "suffix",
            statRef: "cold_res",
            buildPct: 100,
          }),
        ],
      },
      RESULT,
      resolver,
    );
    expect(g.matches).toHaveLength(1);
  });

  it("gives partial credit when tiers are unknown rather than zeroing or counting as good", () => {
    const plain = parseItemText(
      "Item Class: Rings\nRarity: Rare\nX\nTopaz Ring\n--------\nItem Level: 79\n--------\n+100 to maximum Life\n",
    );
    const g = gradeWithRules(
      { desiredMods: [mod({ template: "# to maximum Life", affix: "prefix", buildPct: 100 })] },
      plain,
      noResolve,
    );
    expect(g.score).toBe(70);
    expect(g.goodCount).toBe(0);
    expect(g.tierCounts).toEqual({ "?": 1 });
  });

  it("fingerprints rules so changing build %, key flags or the multiplier is detectable", () => {
    const a = rulesVersion(rules);
    expect(rulesVersion(rules)).toBe(a);
    expect(rulesVersion({ ...rules, keyMultiplier: 4 })).not.toBe(a);
    expect(
      rulesVersion({
        ...rules,
        desiredMods: rules.desiredMods.map((m, i) => (i === 0 ? { ...m, key: true } : m)),
      }),
    ).not.toBe(a);
  });
});

describe("roll within tier", () => {
  const ring = (life: number) =>
    parseItemText(
      `Item Class: Rings\nRarity: Rare\nX\nTopaz Ring\n--------\nItem Level: 79\n--------\n{ Prefix Modifier "Athlete's" (Tier: 2) — Life }\n+${life}(100-119) to maximum Life\n`,
    );
  it("reads the position inside the advertised range", () => {
    expect(rollPosition(ring(119).modifiers[0] as never)).toBe(1);
    expect(rollPosition(ring(100).modifiers[0] as never)).toBe(0);
    expect(rollPosition(RESULT.modifiers[1] as never)).toBeCloseTo((1 / 5 + 3 / 5) / 2); // hybrid, averaged
  });
  it("nudges the tier toward the next one on a low roll — a bottom-range T2 is a T2.5", () => {
    expect(effectiveTierOf(2, 1)).toBe(2);
    expect(effectiveTierOf(2, 0)).toBe(2.5);
    expect(effectiveTierOf(2, undefined)).toBe(2);
    expect(effectiveTierOf(undefined, 1)).toBeUndefined();
  });
  it("a max-roll T2 outscores a min-roll T2, which still beats a max-roll T3", () => {
    const rules = {
      desiredMods: [mod({ template: "# to maximum Life", affix: "prefix", buildPct: 100 })],
    };
    const hi = gradeWithRules(rules, ring(119), noResolve).score;
    const lo = gradeWithRules(rules, ring(100), noResolve).score;
    expect(hi).toBe(85);
    expect(lo).toBe(70);
    expect(lo).toBeGreaterThan(Math.round(tierFactor(3) * 100));
  });
});

describe("tierFactor", () => {
  it("is steep near the top, never reaches zero, and interpolates between tiers", () => {
    expect(tierFactor(1)).toBe(1);
    expect(tierFactor(2)).toBe(0.85);
    expect(tierFactor(3)).toBe(0.55);
    expect(tierFactor(4)).toBe(0.35);
    expect(tierFactor(5)).toBe(0.2);
    expect(tierFactor(9)).toBe(0.2);
    expect(tierFactor(undefined)).toBe(0.7);
    expect(tierFactorAt(2.5)).toBeCloseTo(0.7);
    expect(tierFactorAt(1.5)).toBeCloseTo(0.925);
    expect(tierFactorAt(undefined)).toBe(0.7);
  });
});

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

  it("matches a desired stat that landed as the implicit, reading a max roll as T1", () => {
    const g = gradeWithRules(rules, goldRing(15), noResolve);
    expect(g.missed).toEqual([]);
    expect(g.matches[0]?.tier).toBeUndefined();
    expect(g.matches[0]).toMatchObject({
      landedAffix: "implicit",
      roll: 1,
      effectiveTier: 1,
      credit: 100,
      modifierIndex: 0,
    });
    expect(g.goodCount).toBe(1);
    expect(g.tierCounts).toEqual({ implicit: 1 });
    expect(g.extraCount).toBe(1); // the mana prefix, not the implicit
  });

  it("reads a minimum-roll implicit as T3 — not good, but still a hit", () => {
    expect(implicitEffectiveTier(1)).toBe(1);
    expect(implicitEffectiveTier(0.5)).toBe(2);
    expect(implicitEffectiveTier(0)).toBe(3);
    const g = gradeWithRules(rules, goldRing(6), noResolve);
    expect(g.matches[0]).toMatchObject({ landedAffix: "implicit", effectiveTier: 3, credit: 55 });
    expect(g.goodCount).toBe(0);
  });

  it("credits the better slot when both the implicit and an explicit carry the stat", () => {
    // Max-roll implicit (read as T1) beats a T3 suffix; the suffix stays an extra.
    const g = gradeWithRules(rules, goldRing(15, 14), noResolve);
    expect(g.matches).toHaveLength(1);
    expect(g.matches[0]).toMatchObject({ landedAffix: "implicit", credit: 100 });
    expect(g.extraCount).toBe(2);
    // A weak implicit loses to the suffix.
    const h = gradeWithRules(rules, goldRing(6, 14), noResolve);
    expect(h.matches[0]).toMatchObject({ landedAffix: "suffix", tier: 3 });
  });
});
