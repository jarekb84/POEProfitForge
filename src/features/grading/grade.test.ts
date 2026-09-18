import { describe, expect, it } from "vitest";
import type { DesiredModifier } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import { gradeWithRules, rulesVersion, tierFactor } from "./grade";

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
+112(100-119) to maximum Life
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
      { id: "o1", name: "1P1S", minScore: 0.5 },
      { id: "o2", name: "2P2S", minScore: 2 },
    ],
  };

  it("derives credit from build % and tier, never from a typed weight", () => {
    const g = gradeWithRules(rules, RESULT, noResolve, () => "2026-09-17T00:00:00Z");
    // Life T2: 0.9×0.85 = 0.765; cold res T4: 0.6×0.35 = 0.21; strength T6: 0.5×0.2 = 0.1.
    expect(g.score).toBeCloseTo(1.075, 3);
    expect(g.maxScore).toBeCloseTo(2.4, 3);
    expect(g.matches.map((m) => [m.template, m.tier, m.credit])).toEqual([
      ["# to maximum Life", 2, 0.765],
      ["#% to Cold Resistance", 4, 0.21],
      ["# to Strength", 6, 0.1],
    ]);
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
    expect(g.score).toBeCloseTo(1.075 * 3, 3);
    expect(g.maxScore).toBeCloseTo(2.4 * 3, 3);
    expect(g.keyPresent).toBe(true);
    expect(g.label).toBe("1 good ★");
    expect(g.suggestedTierId).toBe("o2");

    const custom = gradeWithRules({ ...keyed, keyMultiplier: 10 }, RESULT, noResolve);
    expect(custom.score).toBeCloseTo(10.75, 3);
  });

  it("does not multiply when the key modifier is missing", () => {
    const keyed = {
      ...rules,
      desiredMods: rules.desiredMods.map((m) =>
        m.template === "#% increased Cold Damage" ? { ...m, key: true } : m,
      ),
    };
    const g = gradeWithRules(keyed, RESULT, noResolve);
    expect(g.score).toBeCloseTo(1.075, 3);
    expect(g.keyPresent).toBe(false);
    expect(g.maxScore).toBeCloseTo(2.4 * 3, 3); // the ceiling still assumes the key lands
  });

  it("refuses to match a prefix rule against a suffix modifier", () => {
    const g = gradeWithRules(
      { desiredMods: [mod({ template: "#% to Cold Resistance", affix: "prefix" })] },
      RESULT,
      noResolve,
    );
    expect(g.score).toBe(0);
    expect(g.missed).toHaveLength(1);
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
    expect(g.score).toBeCloseTo(0.35);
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
    expect(g.score).toBe(0.7);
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
    expect(
      rulesVersion({
        ...rules,
        desiredMods: rules.desiredMods.map((m, i) => (i === 0 ? { ...m, buildPct: 91 } : m)),
      }),
    ).not.toBe(a);
  });
});

describe("tierFactor", () => {
  it("is steep near the top and never reaches zero", () => {
    expect(tierFactor(1)).toBe(1);
    expect(tierFactor(2)).toBe(0.85);
    expect(tierFactor(3)).toBe(0.55);
    expect(tierFactor(4)).toBe(0.35);
    expect(tierFactor(5)).toBe(0.2);
    expect(tierFactor(9)).toBe(0.2);
    expect(tierFactor(undefined)).toBe(0.7);
  });
});
