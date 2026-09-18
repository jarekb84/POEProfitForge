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
): DesiredModifier => ({
  id: over.template,
  weight: 1,
  ...over,
});

const noResolve = () => undefined;

describe("gradeWithRules", () => {
  const rules = {
    desiredMods: [
      mod({ template: "# to maximum Life", affix: "prefix", minTier: 2 }),
      mod({ template: "#% to Cold Resistance", affix: "suffix", minTier: 2 }),
      mod({ template: "#% increased Cold Damage", affix: "prefix", weight: 0.5 }),
      mod({ template: "# to Strength", affix: "suffix", weight: 0.5 }),
    ],
    thresholds: [
      { id: "t1", name: "Sellable", minScore: 1 },
      { id: "t2", name: "Good", minScore: 2 },
      { id: "t3", name: "Premium", minScore: 3 },
    ],
    outcomeTiers: [
      { id: "o1", name: "1P1S", minScore: 1 },
      { id: "o2", name: "2P2S", minScore: 2 },
    ],
  };

  it("scores by weight and tier, cumulatively, and explains every point", () => {
    const g = gradeWithRules(rules, RESULT, noResolve, () => "2026-09-17T00:00:00Z");
    // Life T2 at minTier 2 → 1; Cold res T4 at minTier 2 → 0.25; Strength (no minTier) → 0.5; cold dmg missed.
    expect(g.score).toBeCloseTo(1.75);
    expect(g.maxScore).toBe(3);
    expect(g.threshold).toBe("Sellable");
    expect(g.suggestedTierId).toBe("o1");
    expect(g.matches.map((m) => [m.template, m.tier, m.credit])).toEqual([
      ["# to maximum Life", 2, 1],
      ["#% to Cold Resistance", 4, 0.25],
      ["# to Strength", 6, 0.5],
    ]);
    expect(g.missed.map((m) => m.template)).toEqual(["#% increased Cold Damage"]);
    expect(g.tierCounts).toEqual({ "2": 1, "4": 1, "6": 1 });
    expect(g.extraCount).toBe(1); // Blazing fire damage isn't in the wish list
    expect(g.gradedAt).toBe("2026-09-17T00:00:00Z");
  });

  it("refuses to match a prefix rule against a suffix modifier", () => {
    const g = gradeWithRules(
      {
        desiredMods: [mod({ template: "#% to Cold Resistance", affix: "prefix" })],
        thresholds: [],
      },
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
          }),
        ],
        thresholds: [],
      },
      RESULT,
      resolver,
    );
    expect(g.score).toBe(1);
  });

  it("gives full credit when tiers are unknown rather than silently zeroing", () => {
    const plain = parseItemText(
      "Item Class: Rings\nRarity: Rare\nX\nTopaz Ring\n--------\nItem Level: 79\n--------\n+100 to maximum Life\n",
    );
    const g = gradeWithRules(
      {
        desiredMods: [mod({ template: "# to maximum Life", affix: "prefix", minTier: 1 })],
        thresholds: [],
      },
      plain,
      noResolve,
    );
    expect(g.score).toBe(1);
    expect(g.tierCounts).toEqual({ "?": 1 });
  });

  it("fingerprints rules so changing them is detectable", () => {
    const a = rulesVersion(rules);
    const b = rulesVersion({
      ...rules,
      thresholds: [{ id: "t", name: "Sellable", minScore: 1.5 }],
    });
    expect(a).not.toBe(b);
    expect(rulesVersion(rules)).toBe(a);
  });
});

describe("tierFactor", () => {
  it("steps down below the wanted tier", () => {
    expect(tierFactor(1, 2)).toBe(1);
    expect(tierFactor(2, 2)).toBe(1);
    expect(tierFactor(3, 2)).toBe(0.5);
    expect(tierFactor(5, 2)).toBe(0.25);
    expect(tierFactor(undefined, 2)).toBe(1);
    expect(tierFactor(7, undefined)).toBe(1);
  });
});
