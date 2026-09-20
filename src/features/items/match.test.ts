import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import {
  baseMatchScore,
  craftedFromBases,
  indistinguishableBases,
  matchExactItem,
  matchResultToBases,
  textMatches,
} from "./match";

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

  it("tells twin bases apart by a modifier's roll, not just its text", () => {
    const twin = (cast: number) =>
      parseItemText(`Item Class: Rings
Rarity: Magic
Prismatic Ring of Legerdemain
--------
Item Level: 82
--------
{ Implicit Modifier — Resistance }
+8(7-10)% to all Elemental Resistances (implicit)
--------
{ Prefix Modifier "Volcanic" (Tier: 2) — Damage, Elemental, Fire }
26(23-26)% increased Fire Damage
{ Suffix Modifier "of Legerdemain" (Tier: 1) — Caster, Speed }
${cast}(22-24)% increased Cast Speed
`);
    const crafted = parseItemText(`Item Class: Rings
Rarity: Rare
Hate Hold
Prismatic Ring
--------
Item Level: 82
--------
{ Implicit Modifier — Resistance }
+8(7-10)% to all Elemental Resistances (implicit)
--------
{ Prefix Modifier "Volcanic" (Tier: 2) — Damage, Elemental, Fire }
26(23-26)% increased Fire Damage
{ Prefix Modifier "Phased" (Tier: 4) — Evasion }
+121(108-141) to Evasion Rating
{ Suffix Modifier "of Legerdemain" (Tier: 1) — Caster, Speed }
23(22-24)% increased Cast Speed
{ Suffix Modifier "of the Virtuoso" (Tier: 1) — Attribute }
+31(31-33) to Intelligence
`);
    const pool = [item("a", twin(24)), item("b", twin(23))];
    expect(matchResultToBases(crafted, pool).map((i) => i.id)).toEqual(["b"]);
    expect(baseMatchScore(twin(23), crafted)).toBe(4); // ilvl, implicit, both base mods
    expect(baseMatchScore(twin(24), crafted)).toBe(3);
  });

  it("prefers the most complete match but never crosses base types", () => {
    const amulet = parseItemText(
      "Item Class: Amulets\nRarity: Magic\nSolar Amulet of the Yeti\n--------\nItem Level: 79\n--------\n+31% to Cold Resistance\n",
    );
    const pool = [item("a", base(25)), item("b", amulet)];
    // The amulet shares the modifier but not the base type; ilvl mismatch would also disqualify.
    expect(matchResultToBases(result(25), pool).map((i) => i.id)).toEqual(["a"]);
    expect(matchResultToBases(result(25), [item("c", base(25, 80))])).toEqual([]);
  });
});

const white = (sockets = "S S") =>
  parseItemText(`Item Class: Quarterstaves
Rarity: Normal
Bolting Quarterstaff
--------
Physical Damage: 44-90
Critical Hit Chance: 10.00%
--------
Sockets: ${sockets}
--------
Item Level: 82
--------
{ Implicit Modifier — Damage, Elemental, Lightning }
100% of Physical Damage Converted to Lightning Damage (implicit)
`);

const transmuted = parseItemText(`Item Class: Quarterstaves
Rarity: Magic
Bolting Quarterstaff of Stunning
--------
Physical Damage: 44-90
Critical Hit Chance: 10.00%
--------
Sockets: S S
--------
Item Level: 82
--------
{ Implicit Modifier — Damage, Elemental, Lightning }
100% of Physical Damage Converted to Lightning Damage (implicit)
--------
{ Suffix Modifier "of Stunning" (Tier: 1) — Stun }
40(35-40)% increased Stun Buildup
`);

describe("bulk-bought white bases", () => {
  it("are indistinguishable, so a transmuted one can go to any of them", () => {
    const pool = [item("a", white()), item("b", white()), item("c", white())];
    const hits = matchResultToBases(transmuted, pool);
    expect(hits).toHaveLength(3);
    expect(indistinguishableBases(hits)).toBe(true);
  });

  it("are told apart by sockets, so the user is asked", () => {
    const hits = matchResultToBases(transmuted, [item("a", white()), item("b", white("S"))]);
    expect(hits).toHaveLength(2);
    expect(indistinguishableBases(hits)).toBe(false);
  });

  it("recognise their own crafted version pasted as if it were a new base", () => {
    const pool = [item("a", white()), item("b", base(25))];
    expect(craftedFromBases(transmuted, pool).map((i) => i.id)).toEqual(["a"]);
    // A second white base of the same kind is a purchase, not a result.
    expect(craftedFromBases(white(), pool)).toEqual([]);
    // A rare pasted over a magic base is its crafted version too.
    expect(craftedFromBases(result(25), pool).map((i) => i.id)).toEqual(["b"]);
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
