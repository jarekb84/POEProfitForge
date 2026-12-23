import { beforeAll, describe, expect, it } from "vitest";
import { categoryMatchesClass, knowledge } from "./index";

beforeAll(() => knowledge.load());

describe("knowledge seam (vendored EE2 data)", () => {
  it("resolves a parsed modifier template to a stat with a trade id", () => {
    const stat = knowledge.statByTemplateText("#% to Cold Resistance");
    expect(stat?.ref).toBe("#% to Cold Resistance");
    expect(knowledge.tradeStatId(stat as NonNullable<typeof stat>)).toMatch(/^explicit\.stat_\d+$/);
  });

  it("finds a stat by any of its trade ids; its local and global forms are one entry", () => {
    expect(knowledge.statByTradeStatId("explicit.stat_1202301673")?.ref).toBe(
      "# to Level of all Projectile Skills",
    );
    const evasion = knowledge
      .searchStats("increased evasion rating", 40)
      .filter((s) => s.ref === "#% increased Evasion Rating");
    expect(evasion).toHaveLength(1);
    expect(evasion[0]?.tradeIds.explicit?.length).toBeGreaterThan(1);
  });

  it("gives a wording two stats share to the one it names", () => {
    // The map modifier lists it first; a ring with rarity must score by the item one.
    const rarity = "#% increased Rarity of Items found";
    expect(knowledge.statByTemplateText(rarity)?.ref).toBe(rarity);
    expect(knowledge.statByTradeStatId("explicit.stat_3917489142")?.ref).toBe(rarity);
  });

  it("knows 1.0's wording, and which lines count against their stat", () => {
    expect(knowledge.statByTemplateText("#% Surpassing chance to Pierce a target")).toBeDefined();
    expect(knowledge.isNegated("#% reduced Attribute Requirements")).toBe(true);
    expect(knowledge.isNegated("#% increased Attribute Requirements")).toBe(false);
  });

  it("autocompletes modifiers from approximate memory", () => {
    const hits = knowledge.searchStats("max life");
    expect(hits.map((h) => h.ref)).toContain("# to maximum Life");
    expect(hits.length).toBeLessThanOrEqual(15);
  });

  it("knows equipment bases and currency with icons", () => {
    expect(knowledge.baseNamed("Topaz Ring")?.category).toBe("Ring");
    expect(knowledge.currencyNamed("Divine Orb")?.icon).toMatch(/^https:\/\//);
    expect(knowledge.currencyNamed("Omen of Whittling")?.category).toBe("Omen");
    // Most-used materials first, so pickers never start with "Adaptive Alloy".
    expect(knowledge.searchCurrency("", 2).map((c) => c.name)).toEqual([
      "Divine Orb",
      "Exalted Orb",
    ]);
  });

  it("offers a league-only material in its league only, and resolves it everywhere", () => {
    const hides = (league?: string) =>
      knowledge.searchCurrency("hide", 15, league).map((c) => c.name);
    expect(hides("Conquerors of Wraeclast")).toEqual(
      expect.arrayContaining(["Incurable Hide", "Undying Hide", "Scarlet Hide"]),
    );
    expect(hides("Forbidden Rites")).not.toContain("Incurable Hide");
    expect(hides(undefined)).not.toContain("Incurable Hide");
    // Already recorded on an item: its icon and trade tag still resolve in any league.
    expect(knowledge.currencyIcon("Incurable Hide")).toMatch(/^https:\/\/web\.poecdn\.com\//);
    expect(knowledge.currencyForTradeTag("incurable-hide")?.name).toBe("Incurable Hide");
  });

  it("recovers a magic item's base from its full name", () => {
    expect(knowledge.resolveMagicBase("Blazing Topaz Ring of the Yeti", "Rings")).toBe(
      "Topaz Ring",
    );
    expect(knowledge.resolveMagicBase("Solar Amulet of the Lynx", "Amulets")).toBe("Solar Amulet");
  });
});

describe("categoryMatchesClass", () => {
  it("tolerates the game's plural item class names", () => {
    expect(categoryMatchesClass("Ring", "Rings")).toBe(true);
    expect(categoryMatchesClass("Body Armour", "Body Armours")).toBe(true);
    expect(categoryMatchesClass("Focus", "Foci")).toBe(true);
    expect(categoryMatchesClass("Staff", "Staves")).toBe(true);
    expect(categoryMatchesClass("Ring", "Amulets")).toBe(false);
  });
});

describe("stat search ranking", () => {
  it("prefers the short canonical stat over long ones containing the same words", () => {
    expect(knowledge.searchStats("maximum life")[0]?.ref).toBe("# to maximum Life");
    expect(knowledge.searchStats("cold resistance")[0]?.ref).toBe("#% to Cold Resistance");
    expect(knowledge.searchStats("fire damage attacks")[0]?.ref).toMatch(
      /^Adds # to # Fire Damage to Attacks$/i,
    );
  });
});
