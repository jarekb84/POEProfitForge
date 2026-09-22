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

  it("templates game text the way pasted lines template", () => {
    expect(templateOf("+(41-45)% to Cold Resistance")).toBe("#% to Cold Resistance");
    expect(templateOf("15% increased Light Radius\n+(41-60) to Accuracy Rating")).toBe(
      "#% increased Light Radius / # to Accuracy Rating",
    );
  });
});
