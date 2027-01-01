import { describe, expect, it } from "vitest";
import { parseItemText, parseListedPrice, parseModifierLine, toTemplate } from "./parse";
import { displayName, prefixCount, realModifiers, scaledValuesText, suffixCount } from "./types";

const RARE_ADVANCED = `Item Class: Rings
Rarity: Rare
Doom Whorl
Topaz Ring
--------
Requires: Level 55
--------
Item Level: 79
--------
{ Implicit Modifier — Lightning, Resistance }
+25(20-30)% to Lightning Resistance (implicit)
--------
{ Prefix Modifier "Blazing" (Tier: 3) — Damage, Elemental, Fire }
Adds 12(11-16) to 22(19-24) Fire Damage to Attacks
{ Prefix Modifier "Athlete's" (Tier: 2) — Life }
+112(100-119) to maximum Life
{ Suffix Modifier "of the Yeti" (Tier: 4) — Elemental, Cold, Resistance }
+31(31-35)% to Cold Resistance
{ Desecrated Suffix Modifier "of the Bone" (Tier: 1) — Attribute }
+30(25-30) to Strength (desecrated)
{ Fractured Suffix Modifier "of the Wraith" (Tier: 5) — Life, Mana }
+12(10-14) to maximum Mana (fractured)
--------
Corrupted
--------
Note: ~price 2 divine
`;

const MAGIC_ADVANCED = `Item Class: Amulets
Rarity: Magic
Solar Amulet of the Lynx
--------
Requires: Level 44
--------
Item Level: 81
--------
{ Implicit Modifier — Spirit }
+22(20-30) to Spirit (implicit)
--------
{ Suffix Modifier "of the Lynx" (Tier: 6) — Attribute }
+15(13-16) to Dexterity
`;

const RARE_PLAIN = `Item Class: Rings
Rarity: Rare
Doom Whorl
Topaz Ring
--------
Item Level: 79
--------
+25% to Lightning Resistance (implicit)
--------
Adds 12 to 22 Fire Damage to Attacks
+112 to maximum Life
+31% to Cold Resistance
`;

const BASE_WITH_RUNE = `Item Class: Gloves
Rarity: Normal
Bound Gauntlets
--------
Quality: +20% (augmented)
Armour: 85 (augmented)
Energy Shield: 30 (augmented)
--------
Requires: Level 65, 40 Str, 40 Int
--------
Sockets: S S
--------
Item Level: 82
--------
+12% to Fire Resistance (rune)
+12% to Fire Resistance (rune)
`;

describe("parseItemText — advanced rare", () => {
  const item = parseItemText(RARE_ADVANCED);

  it("reads the header", () => {
    expect(item.itemClass).toBe("Rings");
    expect(item.rarity).toBe("Rare");
    expect(item.name).toBe("Doom Whorl");
    expect(item.baseType).toBe("Topaz Ring");
    expect(displayName(item)).toBe("Doom Whorl");
    expect(item.itemLevel).toBe(79);
    expect(item.requirements).toBe("Level 55");
    expect(item.corrupted).toBe(true);
    expect(item.note).toBe("~price 2 divine");
    expect(item.listedPrice).toEqual({ amount: 2, tag: "divine" });
    expect(item.raw).toBe(RARE_ADVANCED);
    expect(item.hasAdvancedInfo).toBe(true);
    expect(item.warnings).toEqual([]);
  });

  it("captures the implicit with its actual roll and range", () => {
    expect(item.implicits).toHaveLength(1);
    const imp = item.implicits[0];
    expect(imp?.kind).toBe("implicit");
    expect(imp?.tags).toEqual(["Lightning", "Resistance"]);
    expect(imp?.lines[0]?.text).toBe("+25% to Lightning Resistance");
    expect(imp?.lines[0]?.values).toEqual([25]);
    expect(imp?.lines[0]?.ranges).toEqual([{ min: 20, max: 30 }]);
    expect(imp?.lines[0]?.template).toBe("#% to Lightning Resistance");
  });

  it("captures every explicit with tier, affix, name and kind", () => {
    expect(item.modifiers).toHaveLength(5);
    expect(prefixCount(item)).toBe(2);
    expect(suffixCount(item)).toBe(3);

    const [blazing, athlete, yeti, bone, wraith] = item.modifiers;
    expect(blazing).toMatchObject({ affix: "prefix", name: "Blazing", tier: 3, kind: "explicit" });
    expect(blazing?.lines[0]?.template).toBe("Adds # to # Fire Damage to Attacks");
    expect(blazing?.lines[0]?.values).toEqual([12, 22]);
    expect(blazing?.lines[0]?.ranges).toEqual([
      { min: 11, max: 16 },
      { min: 19, max: 24 },
    ]);
    expect(athlete).toMatchObject({ affix: "prefix", name: "Athlete's", tier: 2 });
    expect(yeti).toMatchObject({ affix: "suffix", name: "of the Yeti", tier: 4 });
    expect(bone).toMatchObject({ affix: "suffix", kind: "desecrated", tier: 1 });
    expect(bone?.lines[0]?.text).toBe("+30 to Strength");
    expect(wraith).toMatchObject({ affix: "suffix", kind: "fractured", tier: 5 });
  });
});

describe("parseItemText — magic item", () => {
  it("recovers the base with a resolver and falls back without one", () => {
    const resolved = parseItemText(MAGIC_ADVANCED, {
      resolveMagicBase: (full) => (full.includes("Solar Amulet") ? "Solar Amulet" : undefined),
    });
    expect(resolved.rarity).toBe("Magic");
    expect(resolved.name).toBeUndefined();
    expect(resolved.fullName).toBe("Solar Amulet of the Lynx");
    expect(resolved.baseType).toBe("Solar Amulet");
    expect(resolved.implicits[0]?.lines[0]?.values).toEqual([22]);
    expect(resolved.modifiers).toHaveLength(1);
    expect(resolved.modifiers[0]).toMatchObject({ affix: "suffix", tier: 6 });

    const guessed = parseItemText(MAGIC_ADVANCED);
    expect(guessed.baseType).toBe("Solar Amulet");
  });
});

describe("parseItemText — non-advanced paste", () => {
  const item = parseItemText(RARE_PLAIN);

  it("accepts the item and warns about missing tier data instead of rejecting", () => {
    expect(item.name).toBe("Doom Whorl");
    expect(item.hasAdvancedInfo).toBe(false);
    expect(item.implicits).toHaveLength(1);
    expect(item.modifiers).toHaveLength(3);
    expect(item.modifiers.every((m) => m.affix === undefined && m.tier === undefined)).toBe(true);
    expect(item.warnings.join(" ")).toMatch(/Advanced Mod Descriptions/);
  });
});

describe("parseItemText — base with properties and runes", () => {
  const item = parseItemText(BASE_WITH_RUNE);

  it("keeps quality, defences, requirements, sockets and rune mods", () => {
    expect(item.rarity).toBe("Normal");
    expect(item.baseType).toBe("Bound Gauntlets");
    expect(item.quality).toBe(20);
    expect(item.properties).toEqual([
      { name: "Armour", value: "85", augmented: true },
      { name: "Energy Shield", value: "30", augmented: true },
    ]);
    expect(item.requirements).toBe("Level 65, 40 Str, 40 Int");
    expect(item.sockets).toBe("S S");
    expect(item.modifiers).toHaveLength(2);
    expect(item.modifiers.every((m) => m.kind === "rune")).toBe(true);
    // Runes on a normal base should not trigger the advanced-mods warning.
    expect(item.warnings).toEqual([]);
  });
});

describe("parseItemText — resilience", () => {
  it("handles Windows line endings and trailing whitespace", () => {
    const item = parseItemText(RARE_ADVANCED.replace(/\n/g, "\r\n"));
    expect(item.modifiers).toHaveLength(5);
  });

  it("never throws on garbage", () => {
    const item = parseItemText("hello world");
    expect(item.rarity).toBe("Unknown");
    expect(item.warnings.length).toBeGreaterThan(0);
    expect(item.raw).toBe("hello world");
  });
});

describe("parseItemText — a fractured item's closing line", () => {
  const closed = RARE_ADVANCED.replace(
    "--------\nCorrupted",
    "--------\nFractured Item\n--------\nCorrupted",
  );
  it("is not a modifier, pasted now or stored as one before", () => {
    const now = parseItemText(closed);
    expect(now.modifiers).toHaveLength(5);
    expect(now.corrupted).toBe(true);
    const line = { ...parseModifierLine("Fractured Item") };
    const before = {
      ...now,
      modifiers: [...now.modifiers, { kind: "explicit" as const, tags: [], lines: [line] }],
    };
    expect(realModifiers(before)).toEqual(now.modifiers);
  });
});

describe("parseItemText — flavour text", () => {
  const FLAVOUR = "Build the mind, so that it may serve.";
  const text = `Item Class: Rings
Rarity: Rare
Dread Circle
Mnemonic Ring
--------
Item Level: 82
--------
{ Implicit Modifier — Mana }
6(4-6)% increased maximum Mana
--------
{ Suffix Modifier "of Archaeology" (Tier: 1) }
18(15-18)% increased Rarity of Items found
Cannot be Frozen (rune)
--------
${FLAVOUR}
--------
Fractured Item`;

  it("is told from a modifier by having no description, pasted now or stored as one before", () => {
    const now = parseItemText(text);
    expect(now.modifiers.map((m) => m.kind)).toEqual(["explicit", "rune"]);
    expect(now.flavour).toBe(FLAVOUR);
    const line = parseModifierLine(FLAVOUR);
    const before = {
      ...now,
      modifiers: [...now.modifiers, { kind: "explicit" as const, tags: [], lines: [line] }],
    };
    expect(realModifiers(before)).toEqual(now.modifiers);
  });

  it("stays where it can't be told apart, and a granted skill always does", () => {
    const plain = parseItemText(text.replace(/^\{.*\n/gm, ""));
    expect(plain.modifiers.map((m) => m.lines[0]?.text)).toContain(FLAVOUR);
    const wand = parseItemText(text.replace(FLAVOUR, "Grants Skill: Level 11 Chaos Bolt"));
    expect(wand.modifiers).toHaveLength(3);
  });
});

describe("toTemplate", () => {
  it("matches the vendored stat matcher format", () => {
    expect(toTemplate("+31(31-35)% to Cold Resistance")).toBe("#% to Cold Resistance");
    expect(toTemplate("-5% to Fire Resistance")).toBe("#% to Fire Resistance");
    expect(toTemplate("12.5% increased Attack Speed")).toBe("#% increased Attack Speed");
  });
});

describe("parseListedPrice", () => {
  it("reads buyout and price notes and lowercases the tag", () => {
    expect(parseListedPrice("~b/o 15 divine")).toEqual({ amount: 15, tag: "divine" });
    expect(parseListedPrice("~price 2.5 Exalted")).toEqual({ amount: 2.5, tag: "exalted" });
    expect(parseListedPrice("~b/o 5 chaos extra words")).toEqual({ amount: 5, tag: "chaos" });
  });
  it("yields nothing for non-price notes and zero prices", () => {
    expect(parseListedPrice("keep")).toBeUndefined();
    expect(parseListedPrice("~b/o 0 divine")).toBeUndefined();
    expect(parseListedPrice("~b/o divine")).toBeUndefined();
  });
});

const CATALYSED = `Item Class: Rings
Rarity: Rare
Agony Knuckle
Gold Ring
--------
Quality (Mana Modifiers): +20% (augmented)
--------
Requires: Level 63
--------
Item Level: 82
--------
{ Implicit Modifier }
15(6-15)% increased Rarity of Items found
--------
{ Prefix Modifier "Zaffre" (Tier: 1) — Mana — 20% Increased }
+170(165-179) to maximum Mana
{ Prefix Modifier "Coursing" (Tier: 3) — Damage, Elemental, Lightning }
22(18-22)% increased Lightning Damage
{ Crafted Prefix Modifier "Essences" — Mana — 20% Increased }
6(4-6)% increased maximum Mana
{ Suffix Modifier "of Magma" (Tier: 2) — Elemental, Fire, Resistance }
+40(36-40)% to Fire Resistance
{ Suffix Modifier "of Convalescence" (Tier: 1) — Life }
17(13.1-18) Life Regeneration per second
{ Suffix Modifier "of Nirvana" (Tier: 1) — Mana — 20% Increased }
67(60-69)% increased Mana Regeneration Rate
--------
Note: ~b/o 15 divine
`;

describe("parseItemText — catalyst quality", () => {
  const item = parseItemText(CATALYSED);

  it("reads the catalyst's scope and which modifiers it scales, leaving raw rolls alone", () => {
    expect(item.catalyst).toEqual({ scope: "Mana Modifiers", pct: 20 });
    expect(item.quality).toBe(20);
    expect(item.unparsedSections).toEqual([]);
    expect(item.warnings).toEqual([]);
    expect(item.modifiers.map((m) => m.increasedPct)).toEqual([
      20,
      undefined,
      20,
      undefined,
      undefined,
      20,
    ]);
    expect(item.modifiers[0]?.tags).toEqual(["Mana"]);
    expect(item.modifiers[0]?.lines[0]?.values).toEqual([170]);
    expect(item.modifiers[2]).toMatchObject({ kind: "crafted", affix: "prefix", name: "Essences" });
    expect(item.implicits[0]?.lines[0]?.ranges).toEqual([{ min: 6, max: 15 }]);
    expect(item.listedPrice).toEqual({ amount: 15, tag: "divine" });
  });

  it("shows the in-game (scaled) numbers next to the raw line, cut off as the game does", () => {
    const scaled = (i: number) => scaledValuesText(item.modifiers[i]?.lines[0] as never, 20);
    expect(scaled(0)).toBe("+204"); // +170 to maximum Mana
    expect(scaled(2)).toBe("7%"); // 6% increased maximum Mana
    expect(scaled(5)).toBe("80%"); // 67% increased Mana Regeneration Rate
    expect(scaledValuesText(parseModifierLine("Adds 12(11-16) to 22(19-24) Fire Damage"), 20)).toBe(
      "14 / 26",
    );
    // Both read off one ring in-game: 214.8 and 6.456.
    expect(scaledValuesText(parseModifierLine("+179(165-179) to maximum Mana"), 20)).toBe("+214");
    expect(
      scaledValuesText(
        parseModifierLine("Leech 5.38(5-5.9)% of Physical Attack Damage as Mana"),
        20,
      ),
    ).toBe("6.45%");
  });
});
