import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { BuildWeights } from "@/domain/craft";
import { parseItemText } from "@/domain/item-text/parse";
import {
  looksLikeTradeResults,
  parseTradeResults,
  type TradeResults,
} from "@/domain/item-text/trade-results";
import type { ParsedItem } from "@/domain/item-text/types";
import type { MarketPage } from "@/domain/market";
import type { TradeQuery } from "@/domain/trade-query";
import { knowledge } from "@/knowledge";
import { decodeTradeLink } from "@/knowledge/trade-link";
import { betterForLess, listedHours, rivals } from "./compete";
import { defencesOf, leastDefences, speaksFor } from "./defences";
import { type MarketQuery, readMarket } from "./market";

const link = readFileSync("src/test/fixtures/weighted-link.txt", "utf8").trim();
const results = parseTradeResults(readFileSync("src/test/fixtures/trade-results.txt", "utf8"));
const rates = { "Divine Orb": 1, "Chaos Orb": 0.02 };
const mine = { name: "Fate Talons", baseType: "Polished Bracers" } as ParsedItem;
const cheapestFirst = [...results.listings].sort(
  (a, b) => (a.price?.amount ?? 0) - (b.price?.amount ?? 0),
);

let weights: BuildWeights;
beforeAll(async () => {
  await knowledge.load();
  weights = { id: "w", at: "", url: link, query: (await decodeTradeLink(link)) as TradeQuery };
});

const read = (page: TradeResults, over: Partial<MarketQuery> = {}) => {
  const r = readMarket(page, { rates, weights, league: "L", minScore: 240, own: [], ...over });
  if ("problem" in r) throw new Error(r.problem);
  return r;
};

describe("a copied results page as a reading", () => {
  it("takes the third-cheapest, whatever order the page was in, leaving out the user's own", () => {
    const r = read(results, { own: [mine] });
    expect(r.price).toEqual({ amount: 19, currency: "Divine Orb" });
    expect(r.listings).toBe(15);
    expect(r.seen.map((s) => s.price.amount)).toEqual([14, 17, 19, 20, 22]);
    expect(r.own[0]?.sum).toBe(255);
  });

  it("gives no price from part of a page unless it is the cheapest part", () => {
    expect(read({ ...results, total: 40 }).price).toBeUndefined();
    expect(read({ ...results, total: 40 }).note).toContain("sort by price");
    expect(read({ total: 40, listings: cheapestFirst }).price?.amount).toBe(19);
    // The site puts 48 chaos before 0.9 div; by our rates it is a little dearer. Still in order.
    const [first, second, third] = cheapestFirst;
    const mixed = [
      { ...first, price: { amount: 48, currency: "Chaos Orb" } },
      { ...second, price: { amount: 0.9, currency: "Divine Orb" } },
      { ...third, price: { amount: 2, currency: "Divine Orb" } },
    ] as typeof results.listings;
    expect(read({ total: 40, listings: mixed }).price?.amount).toBe(2);
  });

  it("counts only what competes: the score, and the defences when they matter", () => {
    const evasion = (ev: number) => read(results, { defences: { ev } });
    expect(evasion(230).listings).toBeLessThan(16);
    expect(evasion(5000).price).toBeUndefined();
    expect(evasion(5000).listings).toBe(0);
    expect(read(results, { minScore: 270 }).seen.every((s) => (s.sum ?? 0) >= 269)).toBe(true);
  });

  it("refuses another league's page, and one whose sums aren't this build's", () => {
    const [l] = results.listings;
    const line = { text: "+2 to Level of all Projectile Skills", kind: "explicit" as const };
    const page = (sum: number, league = "L"): TradeResults => ({
      league,
      listings: l ? [{ ...l, sum, modifiers: [line] }] : [],
    });
    expect(read(page(210), { minScore: 200 }).price).toBeDefined();
    expect(() => read(page(210, "Standard"))).toThrow("Standard");
    expect(() => read(page(340))).toThrow("other weights");
    expect(() => read({ listings: l ? [{ ...l, sum: undefined }] : [] })).toThrow("No sums");
  });
});

describe("defences", () => {
  const pair = (evasion: number, extra = "") =>
    parseItemText(
      `Item Class: Gloves\nRarity: Rare\nX\nPolished Bracers\n--------\n${extra}Evasion Rating: ${evasion}\n--------\nItem Level: 81`,
    );
  it("compare as the site does: at 20% quality, unless corrupted", () => {
    expect(defencesOf(pair(170))).toEqual({ ev: 204 });
    expect(defencesOf(pair(204, "Quality: +20%\n"))).toEqual({ ev: 204 });
    expect(defencesOf({ ...pair(98), corrupted: true })).toEqual({ ev: 98 });
  });

  it("ask for three quarters of the item's own; a reading speaks for items near it", () => {
    expect(leastDefences(pair(170))).toEqual({ ev: 150 });
    expect(speaksFor({ ev: 150 }, { ev: 160 })).toBe(true);
    expect(speaksFor({ ev: 150 }, { ev: 100 })).toBe(false);
    expect(speaksFor({ ar: 150 }, { ev: 150 })).toBe(false);
    expect(speaksFor(undefined, { ev: 150 })).toBe(false);
  });
});

describe("what else is for sale", () => {
  const now = Date.parse("2026-12-23T12:00:00Z");
  const page = (hoursAgo: number, over: Partial<MarketPage> = {}): MarketPage => ({
    id: "p",
    at: new Date(now - hoursAgo * 3_600_000).toISOString(),
    craftId: "c",
    buildId: "b",
    weightsId: "w",
    league: "L",
    listings: results.listings,
    ...over,
  });
  const seen = (pages: MarketPage[]) =>
    rivals(pages, { weightsId: "w", league: "L", rates, own: [mine], now });

  it("is every recent listing once, never the user's own", () => {
    expect(seen([page(1), page(3)])).toHaveLength(15);
    expect(seen([page(25)])).toEqual([]);
    expect(seen([page(1, { weightsId: "old" }), page(1, { league: "Other" })])).toEqual([]);
    // Listed 2 hours before the page was read, 3 hours ago.
    expect(seen([page(3)]).find((r) => r.listing.name === "Glyph Grip")?.hours).toBe(5);
  });

  it("beats an item when it scores as well for less", () => {
    const all = seen([page(1)]);
    const better = betterForLess(all, 255, 60);
    expect(better.length).toBeGreaterThan(3);
    expect(better.every((r) => r.score >= 255 && r.divine < 60)).toBe(true);
  });

  it("reads how long ago in the site's words", () => {
    const read = ["44 minutes ago", "an hour ago", "a day ago", "3 weeks ago", "yesterday", "?"];
    expect(read.map(listedHours)).toEqual([44 / 60, 1, 24, 504, 24, undefined]);
  });
});

describe("the page script's data", () => {
  it("is taken field by field, and nothing else is trusted", () => {
    const text = JSON.stringify({
      profitForge: "trade-page",
      total: "many",
      listings: [
        null,
        { base: "No name" },
        { name: "A", price: { amount: -1, currency: "Divine Orb" }, modifiers: [{ text: 3 }, 4] },
        { name: "B", sum: 250, modifiers: [{ text: "x", kind: "<b>", tier: "P2" }] },
      ],
    });
    expect(looksLikeTradeResults(text)).toBe(true);
    const { total, listings } = parseTradeResults(text);
    expect(total).toBeUndefined();
    expect(listings.map((l) => [l.name, l.price, l.modifiers])).toEqual([
      ["A", undefined, []],
      ["B", undefined, [{ text: "x", kind: "unknown", tier: "P2" }]],
    ]);
    expect(parseTradeResults(`${text}}`).listings).toEqual([]);
  });
});
