// An implicit has no tier; the base's own affix ladder is what places it.
// Against the real vendored pool, on the two rings that showed the problem.
import { beforeAll, describe, expect, it } from "vitest";
import type { DesiredModifier } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import { modPool } from "@/knowledge/modpool";
import { gradeWithRules } from "./grade";
import { defaultLookups, NO_LOOKUPS } from "./lookups";
import { DEFAULT_WEIGHTS } from "./weights";

beforeAll(() => modPool.load());

const mod = (
  over: Partial<DesiredModifier> & Pick<DesiredModifier, "template" | "affix">,
): DesiredModifier => ({ id: over.template, class: "good", ...over });

const W = DEFAULT_WEIGHTS;
// The stat resolver would need the other 2.5 MB dataset; these templates match verbatim.
const poolOnly = {
  ...NO_LOOKUPS,
  implicitTier: defaultLookups.implicitTier,
  tag: defaultLookups.tag,
};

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
    '{ Suffix Modifier "of the Lightning" (Tier: 2) — Elemental, Lightning, Resistance }',
    "+38(36-40)% to Lightning Resistance",
  ].join("\n"),
);

const duskKnot = parseItemText(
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
    '{ Prefix Modifier "Zaffre" (Tier: 1) — Mana }',
    "+168(165-179) to maximum Mana",
  ].join("\n"),
);

describe("an implicit placed on the base's affix ladder", () => {
  it("reads a ring's +30% Lightning Resistance implicit as the T4 suffix band", () => {
    const g = gradeWithRules(
      {
        desiredMods: [
          mod({ template: "#% to Lightning Resistance", affix: "suffix", buildPct: 50 }),
        ],
      },
      spiritCoil,
      W,
      poolOnly,
    );
    const implicit = g.matches.find((m) => m.landedAffix === "implicit");
    // T1 is 41-45, so a max-roll 30 sits at the top of the T4 band (26-30).
    expect(implicit?.impliedTier).toEqual({
      tier: 4,
      of: 8,
      text: "+(26-30)% to Lightning Resistance",
    });
    expect(implicit).toMatchObject({ effectiveTier: 4, effectiveClass: "okay", credit: 28 });
    // The T2 suffix is still the real one, and still not trash.
    expect(g.matches.find((m) => m.landedAffix === "suffix")).toMatchObject({
      tier: 2,
      effectiveClass: "good",
    });
    expect(g.counts.trash).toBe(0);
  });

  it("reads a ring's +21 maximum Mana implicit as the T11 prefix band — filler, not premium", () => {
    const g = gradeWithRules(
      {
        desiredMods: [
          mod({ template: "# to maximum Mana", affix: "prefix", buildPct: 60, class: "premium" }),
        ],
      },
      duskKnot,
      W,
      poolOnly,
    );
    const implicit = g.matches.find((m) => m.landedAffix === "implicit");
    expect(implicit?.impliedTier).toMatchObject({ tier: 11, of: 12 });
    expect(implicit?.effectiveClass).toBe("filler");
    // The T1 prefix of the same stat is the premium, worth nearly five times as much.
    const prefix = g.matches.find((m) => m.landedAffix === "prefix");
    expect(prefix).toMatchObject({ tier: 1, effectiveClass: "premium", credit: 169 });
    expect(implicit?.credit).toBe(36);
    expect(g.counts.premium).toBe(1);
    // The implicit is not an affix, so the relevant multiplier ignores it.
    expect(g.relevantCount).toBe(1);
  });

  it("falls back to filler when the base has no affix counterpart for the implicit", () => {
    const g = gradeWithRules(
      {
        desiredMods: [
          mod({ template: "#% to Lightning Resistance", affix: "suffix", buildPct: 50 }),
        ],
      },
      // Same item, but nothing the pool can look the base up by.
      parseItemText(spiritCoil.raw.replace("Topaz Ring", "Nonexistent Ring")),
      W,
      poolOnly,
    );
    const implicit = g.matches.find((m) => m.landedAffix === "implicit");
    expect(implicit?.impliedTier).toBeUndefined();
    expect(implicit).toMatchObject({ effectiveClass: "filler", credit: 10 });
  });

  it("makes a grade taken before the pool landed read as stale", () => {
    const rules = {
      desiredMods: [mod({ template: "#% to Lightning Resistance", affix: "suffix" })],
    };
    const cold = gradeWithRules(rules, spiritCoil, W, NO_LOOKUPS);
    const warm = gradeWithRules(rules, spiritCoil, W, poolOnly);
    expect(cold.rulesVersion).not.toBe(warm.rulesVersion);
  });
});
