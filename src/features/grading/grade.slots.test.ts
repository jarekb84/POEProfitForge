// Where a wanted stat may land: the implicit, either affix, a desecrated line.
import { describe, expect, it } from "vitest";
import type { DesiredModifier } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import { gradeWithRules, implicitEffectiveTier } from "./grade";
import { DEFAULT_WEIGHTS } from "./weights";

const mod = (
  over: Partial<DesiredModifier> & Pick<DesiredModifier, "template" | "affix">,
): DesiredModifier => ({ id: over.template, class: "good", ...over });

const noResolve = () => undefined;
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

  it("matches a desired stat that landed as the implicit, reading a max roll as T1", () => {
    const g = gradeWithRules(rules, goldRing(15), W, noResolve);
    expect(g.missed).toEqual([]);
    expect(g.matches[0]?.tier).toBeUndefined();
    expect(g.matches[0]).toMatchObject({
      landedAffix: "implicit",
      roll: 1,
      effectiveTier: 1,
      credit: 130,
      effectiveClass: "good",
      modifierIndex: 0,
    });
    expect(g.tierCounts).toEqual({ implicit: 1 });
    expect(g.extraCount).toBe(1); // the mana prefix, not the implicit
  });

  it("reads a minimum-roll implicit as T3 — okay, but still a hit", () => {
    expect(implicitEffectiveTier(1)).toBe(1);
    expect(implicitEffectiveTier(0.5)).toBe(2);
    expect(implicitEffectiveTier(0)).toBe(3);
    const g = gradeWithRules(rules, goldRing(6), W, noResolve);
    expect(g.matches[0]).toMatchObject({
      landedAffix: "implicit",
      effectiveTier: 3,
      credit: 72,
      effectiveClass: "okay",
    });
  });

  it("credits the better slot when both the implicit and an explicit carry the stat", () => {
    // Max-roll implicit (read as T1) beats a T3 suffix; the suffix stays an extra.
    const g = gradeWithRules(rules, goldRing(15, 14), W, noResolve);
    expect(g.matches).toHaveLength(1);
    expect(g.matches[0]).toMatchObject({ landedAffix: "implicit", credit: 130 });
    expect(g.extraCount).toBe(2);
    // A weak implicit loses to the suffix.
    const h = gradeWithRules(rules, goldRing(6, 14), W, noResolve);
    expect(h.matches[0]).toMatchObject({ landedAffix: "suffix", tier: 3 });
  });
});
