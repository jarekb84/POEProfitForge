import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import { matchExactItem, matchResultToBases, textMatches } from "./match";

const base = (implicit: number, ilvl = 79) =>
  parseItemText(`Item Class: Rings
Rarity: Magic
Topaz Ring of the Yeti
--------
Item Level: ${ilvl}
--------
{ Implicit Modifier — Lightning, Resistance }
+${implicit}(20-30)% to Lightning Resistance (implicit)
--------
{ Suffix Modifier "of the Yeti" (Tier: 4) — Elemental, Cold, Resistance }
+31(31-35)% to Cold Resistance
`);

const result = (implicit: number, name = "Doom Whorl") =>
  parseItemText(`Item Class: Rings
Rarity: Rare
${name}
Topaz Ring
--------
Item Level: 79
--------
{ Implicit Modifier — Lightning, Resistance }
+${implicit}(20-30)% to Lightning Resistance (implicit)
--------
{ Prefix Modifier "Blazing" (Tier: 3) — Damage, Elemental, Fire }
Adds 12(11-16) to 22(19-24) Fire Damage to Attacks
{ Suffix Modifier "of the Yeti" (Tier: 4) — Elemental, Cold, Resistance }
+31(31-35)% to Cold Resistance
`);

function item(id: string, b: ReturnType<typeof base>, r?: ReturnType<typeof result>): Item {
  return {
    id,
    batchId: "b",
    variantId: "v",
    craftId: "c",
    status: r ? "crafted" : "base",
    base: b,
    result: r,
    acquiredAt: "",
    applications: [],
    createdAt: "",
    updatedAt: "",
  };
}

describe("matchResultToBases", () => {
  it("finds the base by what crafting cannot change: base, ilvl, implicit roll", () => {
    const pool = [item("a", base(25)), item("b", base(28)), item("c", base(25, 80))];
    expect(matchResultToBases(result(25), pool).map((i) => i.id)).toEqual(["a"]);
    expect(matchResultToBases(result(28), pool).map((i) => i.id)).toEqual(["b"]);
    expect(matchResultToBases(result(30), pool)).toEqual([]);
  });

  it("returns all candidates when bases are indistinguishable", () => {
    const pool = [item("a", base(25)), item("b", base(25))];
    expect(matchResultToBases(result(25), pool)).toHaveLength(2);
  });
});

describe("matchExactItem", () => {
  it("matches a sold-history paste to the crafted result", () => {
    const pool = [item("a", base(25), result(25)), item("b", base(28), result(28, "Grim Loop"))];
    expect(matchExactItem(result(28, "Grim Loop"), pool).map((i) => i.id)).toEqual(["b"]);
  });
});

describe("textMatches", () => {
  it("searches names, bases and modifier text, all words required", () => {
    const it = item("a", base(25), result(25));
    expect(textMatches("doom topaz", it)).toBe(true);
    expect(textMatches("fire damage", it)).toBe(true);
    expect(textMatches("doom amulet", it)).toBe(false);
  });
});
