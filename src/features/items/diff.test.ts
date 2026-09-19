import { describe, expect, it } from "vitest";
import { parseItemText } from "@/domain/item-text/parse";
import { diffModifiers } from "./diff";

const ring = (mods: string) =>
  parseItemText(
    `Item Class: Rings\nRarity: Rare\nX\nGold Ring\n--------\nItem Level: 82\n--------\n${mods}\n`,
  );

const MANA = '{ Prefix Modifier "Zaffre" (Tier: 1) — Mana }\n+170(165-179) to maximum Mana';
const LIFE = '{ Prefix Modifier "Rotund" (Tier: 2) — Life }\n+92(85-99) to maximum Life';
const FIRE =
  '{ Suffix Modifier "of Magma" (Tier: 2) — Elemental, Fire, Resistance }\n+40(36-40)% to Fire Resistance';
const CRAFTED_MANA =
  '{ Crafted Prefix Modifier "Essences" — Mana }\n6(4-6)% increased maximum Mana';

describe("diffModifiers", () => {
  it("sees an essence swap as one removed and one added modifier", () => {
    const before = ring([MANA, LIFE, FIRE].join("\n"));
    const after = ring([MANA, CRAFTED_MANA, FIRE].join("\n"));
    const d = diffModifiers(before, after);
    expect(d.removed.map((m) => m.name)).toEqual(["Rotund"]);
    expect(d.added.map((m) => m.name)).toEqual(["Essences"]);
    expect(d.changed).toEqual([]);
  });

  it("reports a re-rolled value as a change, not a swap", () => {
    const before = ring([MANA, FIRE].join("\n"));
    const after = ring([MANA.replace("+170(", "+179("), FIRE].join("\n"));
    const d = diffModifiers(before, after);
    expect(d.removed).toEqual([]);
    expect(d.added).toEqual([]);
    expect(d.changed).toHaveLength(1);
    expect(d.changed[0]?.after.lines[0]?.values).toEqual([179]);
  });

  it("treats a different tier of the same stat as a swap", () => {
    const before = ring(MANA);
    const after = ring(
      MANA.replace("(Tier: 1)", "(Tier: 2)").replace("+170(165-179)", "+150(140-164)"),
    );
    const d = diffModifiers(before, after);
    expect(d.removed).toHaveLength(1);
    expect(d.added).toHaveLength(1);
  });

  it("nothing changes when catalysts only scale the shown value", () => {
    const before = ring(MANA);
    const after = ring(MANA.replace("— Mana }", "— Mana — 20% Increased }"));
    expect(diffModifiers(before, after)).toEqual({ removed: [], added: [], changed: [] });
  });

  it("handles duplicates of the same modifier (runes) by count", () => {
    const before = ring("+12% to Fire Resistance (rune)\n+12% to Fire Resistance (rune)");
    const after = ring("+12% to Fire Resistance (rune)");
    expect(diffModifiers(before, after).removed).toHaveLength(1);
  });
});
