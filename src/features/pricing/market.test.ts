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
import { defencesOf, leastDefences, speaksFor } from "./defences";
import { betterForLess, competing, listedHours, offersOf } from "./offers";
import { type PageQuery, readPage } from "./readPage";
import { weightGroup } from "./score";

const link = readFileSync("src/test/fixtures/weighted-link.txt", "utf8").trim();
const results = parseTradeResults(readFileSync("src/test/fixtures/trade-results.txt", "utf8"));
const rates = { "Divine Orb": 1, "Chaos Orb": 0.02 };
const mine = {
  name: "Fate Talons",
  baseType: "Polished Bracers",
  implicits: [] as ParsedItem["implicits"],
  modifiers: [] as ParsedItem["modifiers"],
} as ParsedItem;

let weights: BuildWeights;
/** The link's search from `min` up. */
const from = (min: number, over: Partial<TradeQuery> = {}): TradeQuery => ({
  ...weights.query,
  stats: weights.query.stats.map((g) =>
    g.type.startsWith("weight") ? { ...g, value: { min } } : g,
  ),
  ...over,
});
beforeAll(async () => {
  await knowledge.load();
  weights = { id: "w", at: "", url: link, query: (await decodeTradeLink(link)) as TradeQuery };
});

const read = (page: TradeResults, over: Partial<PageQuery> = {}) => {
  const r = readPage(page, {
    rates,
    league: "L",
    item: mine,
    check: from(240),
    own: [mine],
    ...over,
  });
  if ("problem" in r) throw new Error(r.problem);
  return r;
};

describe("a copied results page", () => {
  it("is kept whole, its prices frozen, the user's own told apart", () => {
    const { page, own } = read(results);
    expect(page).toMatchObject({ asked: 240, total: 16, cheapest: true });
    expect(weightGroup(page.query as TradeQuery)?.value).toEqual({ min: 240 });
    expect(page.listings).toHaveLength(16);
    expect(page.listings.every((l) => (l.divine ?? 0) > 0)).toBe(true);
    expect(own[0]?.sum).toBe(255);
  });

  it("counts as the cheapest only when it is, by the site's order of currencies", () => {
    expect(read({ ...results, total: 40 }).page.cheapest).toBe(false);
    expect(read({ ...results, total: 40, byPrice: true }).page.cheapest).toBe(true);
    // The site puts 48 chaos before 0.9 div; by our rates it is a little dearer. Still in order.
    const [first, second] = results.listings;
    const listings = [
      { ...first, price: { amount: 48, currency: "Chaos Orb" } },
      { ...second, price: { amount: 0.9, currency: "Divine Orb" } },
    ] as typeof results.listings;
    expect(read({ total: 40, listings }).page.cheapest).toBe(true);
  });

  it("says what its search asked for when it carries it", () => {
    const query = from(310, {
      filters: {
        equipment_filters: { filters: { ev: { min: 120 } } },
        trade_filters: { filters: { price: { max: 30, option: "divine" } } },
      },
    });
    const { page } = read(results, { query });
    expect(page).toMatchObject({ query, asked: 310, defences: { ev: 120 }, capped: true });
  });

  it("refuses another league's page and another kind of item; another search's sums aren't trusted", () => {
    const [l] = results.listings;
    const line = { text: "+2 to Level of all Projectile Skills", kind: "explicit" as const };
    const page = (sum: number | undefined, league = "L", base = "Grand Bracers"): TradeResults => ({
      league,
      listings: l ? [{ ...l, base, sum, modifiers: [line] }] : [],
    });
    expect(read(page(210)).page.query).toBeDefined();
    expect(read(page(340)).page.query).toBeUndefined();
    expect(() => read(page(210, "Standard"))).toThrow("Standard");
    expect(() => read(page(210, "L", "Topaz Ring"))).toThrow("Ring");
    expect(() => read({ listings: l ? [{ ...l, sum: undefined }] : [] })).toThrow("no sums");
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
    competing(offersOf(pages, { weights }, { league: "L", rates, now }), { own: [mine] });

  it("is every recent listing once, never the user's own", () => {
    expect(seen([page(1), page(3)])).toHaveLength(15);
    expect(seen([page(1, { weightsId: "old" }), page(1, { league: "Other" })])).toEqual([]);
    // Listed 2 hours before the page was read, 3 hours ago.
    expect(seen([page(3)]).find((r) => r.listing.name === "Glyph Grip")?.hours).toBe(5);
  });

  it("is a rival when it only shares a name with an item of the user's", () => {
    const own = (lines: string) =>
      parseItemText(
        `Item Class: Gloves\nRarity: Rare\nFate Talons\nPolished Bracers\n--------\nItem Level: 81\n--------\n${lines}`,
      );
    const all = offersOf([page(1)], { weights }, { league: "L", rates, now });
    const listed = all.find((o) => o.listing.name === "Fate Talons");
    const lines = listed?.listing.modifiers.map((m) => m.text).join("\n") ?? "";
    const left = (item: ParsedItem) => competing(all, { own: [item] }).length;
    expect(left(own(lines))).toBe(15);
    expect(left(own("+31 to Strength\n+40 to maximum Mana"))).toBe(16);
  });

  it("beats an item when it scores as well for less", () => {
    const all = seen([page(1)]);
    const better = betterForLess(all, { score: 255, needs: [] }, 60);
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
