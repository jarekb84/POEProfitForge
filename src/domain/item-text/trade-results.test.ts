import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { looksLikeItemText } from "./parse";
import { looksLikeTradeResults, parseTradeResults } from "./trade-results";

// A results page as copied from the browser; sellers renamed.
const page = readFileSync("src/test/fixtures/trade-results.txt", "utf8");

describe("trade results copied as text", () => {
  const { total, listings } = parseTradeResults(page);

  it("reads every listing, its price and its weighted sum", () => {
    expect(total).toBe(16);
    expect(listings).toHaveLength(16);
    expect(listings.every((l) => l.price && l.sum && l.base)).toBe(true);
    expect(listings[0]).toMatchObject({
      name: "Glyph Grip",
      base: "Grand Bracers",
      price: { amount: 17, currency: "Divine Orb" },
      sum: 276.5,
      listed: "2 hours ago",
      itemLevel: 81,
      defences: { ev: 255 },
    });
    expect(listings.find((l) => l.name === "Fate Talons")?.modifiers.map((m) => m.text)).toEqual([
      "Can roll Marksman modifiers",
      "Bonded: 20% increased Projectile Damage",
      "Adds 11 to 17 Physical Damage to Attacks",
      "Adds 22 to 34 Fire damage to Attacks",
      "+1 to Level of all Projectile Skills",
      "10% increased Attack Speed",
      "+25% Surpassing chance to Pierce a target",
      "Adds 2 to 42 Lightning damage to Attacks",
    ]);
  });

  it("reads how many matched, not how many the page would show", () => {
    const count = (line: string) => {
      const { total, atLeast } = parseTradeResults(line);
      return [total, atLeast];
    };
    expect(count("Showing 100 results (2,287 matched)")).toEqual([2287, false]);
    expect(count("Showing 16 results")).toEqual([16, false]);
    // Cut off, whatever the words: never taken for all there are.
    expect(count("Showing 100 results (10,000+ matched)")).toEqual([10000, true]);
    expect(count("Showing 50 results")).toEqual([50, true]);
  });

  it("tells a results page from an item copied in-game", () => {
    expect(looksLikeTradeResults(page)).toBe(true);
    expect(looksLikeItemText(page)).toBe(false);
    expect(looksLikeTradeResults("Item Class: Gloves\nRarity: Rare\nGlyph Grip")).toBe(false);
  });

  it("reads other currencies, thousands and a page without icon texts", () => {
    const l = (price: string) =>
      parseTradeResults(`Ring of X\nItem Level: 80\n${price}\nme#1 listed yesterday`).listings[0];
    expect(l("1,200×exaltedExalted Orb")?.price).toEqual({ amount: 1200, currency: "Exalted Orb" });
    expect(l("2.5 × Chaos Orb")?.price).toEqual({ amount: 2.5, currency: "Chaos Orb" });
  });
});
