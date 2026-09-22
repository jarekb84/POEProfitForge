import { beforeAll, describe, expect, it } from "vitest";
import { modPool, templateOf } from "./modpool";

beforeAll(() => modPool.load());

describe("mod pool (vendored RePoE poe2 data)", () => {
  it("derives a strength helmet's pool with tiers ranked like the game", () => {
    const fams = modPool.familiesFor("Elite Greathelm");
    expect(fams).toBeDefined();
    const ordinary = (fams ?? []).filter((f) => f.domain === "item");
    const life = ordinary.find((f) => f.group === "IncreasedLife");
    expect(life?.affix).toBe("prefix");
    expect(life?.template).toBe("# to maximum Life");
    expect(life?.tiers[0]?.text).toBe("+(150-174) to maximum Life");
    expect(life?.tiers.length).toBe(10);
    // Suffix pool of a str helmet includes armour → elemental, not evasion mods.
    expect(ordinary.map((f) => f.template)).toContain(
      "#% of Armour also applies to Elemental Damage",
    );
    expect(ordinary.map((f) => f.template)).not.toContain("# to Evasion Rating");
    // Desecrated families are listed separately, never mixed in.
    const chaos = (fams ?? []).find((f) => f.template.includes("Chaos Damage"));
    expect(chaos?.domain).toBe("desecrated");
  });

  it("hybrid families template as their lines joined", () => {
    const fams = modPool.familiesFor("Elite Greathelm") ?? [];
    expect(fams.map((f) => f.template)).toContain("#% increased Armour / # to maximum Life");
  });

  it("a ring's life tier ladder differs from armour's (spawn weights are per tag)", () => {
    const ring = modPool.familiesFor("Topaz Ring")?.find((f) => f.group === "IncreasedLife");
    const helm = modPool.familiesFor("Elite Greathelm")?.find((f) => f.group === "IncreasedLife");
    expect(ring?.tiers[0]?.text).not.toBe(helm?.tiers[0]?.text);
  });

  it("knows nothing about an unknown base", () => {
    expect(modPool.familiesFor("Not A Base")).toBeUndefined();
  });

  it("groups a class into its attribute flavours, each with a plain base to read", () => {
    const helmets = modPool.subtypesFor("Helmet");
    const keys = helmets.map((s) => s.key);
    expect(keys).toContain("str");
    expect(keys).toContain("str_int");
    // Every flavour names a base the pool knows, and they differ by flavour.
    for (const s of helmets) expect(modPool.baseNamed(s.base)).toBeDefined();
    const intPool = modPool.familiesFor(helmets.find((s) => s.key === "int")?.base ?? "") ?? [];
    const strPool = modPool.familiesFor(helmets.find((s) => s.key === "str")?.base ?? "") ?? [];
    expect(intPool.map((f) => f.template)).toContain("# to maximum Energy Shield");
    expect(strPool.map((f) => f.template)).not.toContain("# to maximum Energy Shield");
    // A class with no attribute split answers with a single unnamed flavour.
    expect(modPool.subtypesFor("Ring").map((s) => s.key)).toEqual([""]);
    expect(modPool.classes()).toContain("Ring");
  });

  it("places an untiered roll on the base's own affix ladder", () => {
    // The two rings that showed the grading bug, and the user's own estimates.
    expect(modPool.impliedTierOf("Topaz Ring", "#% to Lightning Resistance", 30)).toMatchObject({
      tier: 4,
      of: 8,
    });
    expect(modPool.impliedTierOf("Lazuli Ring", "# to maximum Mana", 21)).toMatchObject({
      tier: 11,
      of: 12,
    });
    // A top roll is T1; below the whole ladder is its bottom rung.
    expect(modPool.impliedTierOf("Topaz Ring", "#% to Lightning Resistance", 99)?.tier).toBe(1);
    expect(modPool.impliedTierOf("Topaz Ring", "#% to Lightning Resistance", 1)?.tier).toBe(8);
    // Nothing to read against.
    expect(modPool.impliedTierOf("Topaz Ring", "#% increased Movement Speed", 30)).toBeUndefined();
    expect(modPool.impliedTierOf("Not A Base", "#% to Lightning Resistance", 30)).toBeUndefined();
  });

  it("templates game text the way pasted lines template", () => {
    expect(templateOf("+(41-45)% to Cold Resistance")).toBe("#% to Cold Resistance");
    expect(templateOf("15% increased Light Radius\n+(41-60) to Accuracy Rating")).toBe(
      "#% increased Light Radius / # to Accuracy Rating",
    );
  });
});
