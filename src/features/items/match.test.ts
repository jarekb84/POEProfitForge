import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import {
  craftedFromBases,
  craftMatchScore,
  indistinguishableBases,
  isEarlierCapture,
  matchExactItem,
  matchResultToItems,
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

describe("matchResultToItems", () => {
  it("finds the base by what crafting cannot change: base, ilvl, implicit roll", () => {
    const pool = [item("a", base(25)), item("b", base(28)), item("c", base(25, 80))];
    expect(matchResultToItems(result(25), pool).map((i) => i.id)).toEqual(["a"]);
    expect(matchResultToItems(result(28), pool).map((i) => i.id)).toEqual(["b"]);
    expect(matchResultToItems(result(30), pool)).toEqual([]);
  });

  it("returns all candidates when bases are indistinguishable", () => {
    const pool = [item("a", base(25)), item("b", base(25))];
    expect(matchResultToItems(result(25), pool)).toHaveLength(2);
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
    expect(matchResultToItems(crafted, pool).map((i) => i.id)).toEqual(["b"]);
    expect(craftMatchScore(twin(23), crafted)).toBe(4); // ilvl, implicit, both mods with their rolls
    expect(craftMatchScore(twin(24), crafted)).toBe(-1); // half its modifiers lost their roll
  });

  it("prefers the most complete match but never crosses base types", () => {
    const amulet = parseItemText(
      "Item Class: Amulets\nRarity: Magic\nSolar Amulet of the Yeti\n--------\nItem Level: 79\n--------\n+31% to Cold Resistance\n",
    );
    const pool = [item("a", base(25)), item("b", amulet)];
    // The amulet shares the modifier but not the base type; ilvl mismatch would also disqualify.
    expect(matchResultToItems(result(25), pool).map((i) => i.id)).toEqual(["a"]);
    expect(matchResultToItems(result(25), [item("c", base(25, 80))])).toEqual([]);
  });
});

const boots = (prefix: string, suffix: string, rarity = "Magic", extra = "") =>
  parseItemText(`Item Class: Boots
Rarity: ${rarity}
${rarity === "Rare" ? "Gale Stride\nSandsworn Sandals" : "Sandsworn Sandals"}
--------
Item Level: 82
--------
{ Prefix Modifier "Hellion's" (Tier: 2) — Speed }
${prefix}
{ Suffix Modifier "of the Kiln" (Tier: 1) — Elemental, Fire, Resistance }
${suffix}
${extra}`);

const MS = "30% increased Movement Speed";
const regaled = boots(
  MS,
  "+41(41-45)% to Fire Resistance",
  "Rare",
  `{ Suffix Modifier "of the Wind" (Tier: 3) — Attribute }
+24(21-24) to Dexterity`,
);
const exalted = boots(
  MS,
  "+41(41-45)% to Fire Resistance",
  "Rare",
  `{ Suffix Modifier "of the Wind" (Tier: 3) — Attribute }
+24(21-24) to Dexterity
{ Prefix Modifier "Fortified" (Tier: 4) — Defences }
+60(52-70) to Evasion Rating`,
);

describe("magic bases from one trade search", () => {
  // Both bases have the modifier the search asked for, rolled the same; only the other differs.
  const a = () => item("a", boots(MS, "+41(41-45)% to Fire Resistance"), regaled);
  const b = () => item("b", boots(MS, "+45(41-45)% to Fire Resistance"));

  it("never take a rare that dropped half their modifiers", () => {
    // The regal'd rare is already recorded on a; b shares the base, item level and movement speed.
    expect(matchResultToItems(exalted, [b()])).toEqual([]);
  });

  it("send the rare pasted again after the exalts to the item it came from", () => {
    expect(matchResultToItems(exalted, [a(), b()]).map((i) => i.id)).toEqual(["a"]);
  });

  it("still match after an essence took one modifier of several", () => {
    const essenced = boots(
      MS,
      "+38(36-40)% to Cold Resistance",
      "Rare",
      `{ Suffix Modifier "of the Wind" (Tier: 3) — Attribute }
+24(21-24) to Dexterity
{ Prefix Modifier "Fortified" (Tier: 4) — Defences }
+60(52-70) to Evasion Rating`,
    );
    const crafted = item("a", boots(MS, "+41(41-45)% to Fire Resistance"), exalted);
    expect(matchResultToItems(essenced, [crafted, b()]).map((i) => i.id)).toEqual(["a"]);
  });

  it("know an old copy of an earlier capture when they see one", () => {
    const it = { ...a(), result: exalted, resultHistory: [{ parsed: regaled, capturedAt: "" }] };
    expect(isEarlierCapture(it, regaled)).toBe(true);
    expect(isEarlierCapture(it, exalted)).toBe(false);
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
    const hits = matchResultToItems(transmuted, pool);
    expect(hits).toHaveLength(3);
    expect(indistinguishableBases(hits)).toBe(true);
  });

  it("are told apart by sockets, so the user is asked", () => {
    const hits = matchResultToItems(transmuted, [item("a", white()), item("b", white("S"))]);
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
