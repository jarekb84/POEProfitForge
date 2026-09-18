import { beforeAll, describe, expect, it } from "vitest";
import { buildTradeSearchUrl, categoryMatchesClass, knowledge } from "./index";

beforeAll(() => knowledge.load());

describe("knowledge seam (vendored EE2 data)", () => {
  it("resolves a parsed modifier template to a stat with a trade id", () => {
    const stat = knowledge.statByTemplateText("#% to Cold Resistance");
    expect(stat?.ref).toBe("#% to Cold Resistance");
    expect(knowledge.tradeStatId(stat as NonNullable<typeof stat>)).toMatch(/^explicit\.stat_\d+$/);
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
    expect(knowledge.currencyList()[0]?.name).toBe("Divine Orb");
    expect(knowledge.currencyList()[1]?.name).toBe("Exalted Orb");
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

describe("buildTradeSearchUrl", () => {
  it("encodes stats, base and league into an official trade2 link", () => {
    const url = buildTradeSearchUrl({
      league: "Runes of Aldur",
      statIds: ["explicit.stat_1"],
      baseType: "Topaz Ring",
      minItemLevel: 79,
      rarity: "nonunique",
    });
    expect(
      url.startsWith("https://www.pathofexile.com/trade2/search/poe2/Runes%20of%20Aldur?q="),
    ).toBe(true);
    const q = JSON.parse(decodeURIComponent(url.split("?q=")[1] ?? ""));
    expect(q.query.stats[0].filters).toEqual([{ id: "explicit.stat_1" }]);
    expect(q.query.type).toBe("Topaz Ring");
    expect(q.query.filters.misc_filters.filters.ilvl.min).toBe(79);
    expect(q.query.filters.type_filters.filters.rarity.option).toBe("nonunique");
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
