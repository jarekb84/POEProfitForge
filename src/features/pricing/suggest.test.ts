import { describe, expect, it } from "vitest";
import type { Defences, MarketPage } from "@/domain/market";
import { checkScore, type ViewQuery, viewMarket } from "./marketView";
import { offersOf } from "./offers";
import type { Scale } from "./score";
import { repriceCut, roundPrice, suggestPrice } from "./suggest";

const NOW = Date.parse("2026-12-22T12:00:00Z");
const ago = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();
const rates = { "Divine Orb": 1, "Chaos Orb": 0.02, "Exalted Orb": 0.004 };
const div = (n: number) => ({ amount: n, currency: "Divine Orb", divine: n, snapshotId: "s" });

/** A page that asked for `asked` or more and showed these, cheapest first, of `total`. */
const page = (
  asked: number,
  seen: Array<[score: number, price: number]>,
  over: Partial<MarketPage> = {},
): MarketPage => ({
  id: `${asked}`,
  at: ago(1),
  craftId: "c",
  buildId: "b",
  weightsId: "w",
  league: "L",
  asked,
  cheapest: true,
  total: 500,
  listings: seen.map(([sum, amount]) => ({
    name: `Pair ${sum}`,
    modifiers: [],
    price: { amount, currency: "Divine Orb" },
    sum,
    corrupted: false,
    listed: "2 hours ago",
  })),
  ...over,
});
const scale: Scale = { weights: { id: "w", at: "", url: "", query: { stats: [] } } };
const view = (pages: MarketPage[], q: Partial<ViewQuery> = {}) =>
  viewMarket(pages, offersOf(pages, scale, { league: "L", rates, now: NOW }), {
    weightsId: "w",
    score: 255,
    site: 255,
    own: [],
    now: NOW,
    ...q,
  });
const suggest = (pages: MarketPage[], q?: Partial<ViewQuery>) =>
  suggestPrice(view(pages, q), rates);
const TEN: Array<[number, number]> = [
  [260, 5],
  [300, 8],
  [251, 10],
  [280, 14],
];

describe("the suggested price", () => {
  it("undercuts by a tenth the third-cheapest that is as good", () => {
    expect(suggest([page(250, TEN)])?.price).toEqual({ amount: 9, currency: "Divine Orb" });
  });

  it("goes by our own score, not the site's sum", () => {
    // The user's own weights put the item at 285: only two of these are as good.
    const { at, over } = view([page(250, TEN)], { score: 285 });
    expect(at).toBeUndefined();
    expect(over).toEqual({ divine: 14, found: 2 });
  });

  it("prices the next item from pages already read, whichever they were read for", () => {
    const pages = [
      page(250, TEN),
      page(200, [
        [205, 1],
        [210, 2],
        [230, 3],
        [270, 4],
        [240, 6],
      ]),
    ];
    expect(suggest(pages, { score: 232, site: 232 })?.divine).toBe(4.5); // 3, 4 and 5
    expect(suggest(pages)?.price.amount).toBe(7); // 4, 5 and 8
    expect(suggest([page(250, TEN)], { score: 200, site: 200 })).toBeUndefined();
  });

  it("never rests on an old page, another league's or other weights'", () => {
    const dear = TEN.map(([s, p]): [number, number] => [s, p * 5]);
    expect(suggest([page(250, TEN, { at: ago(13) })])).toBeUndefined();
    expect(suggest([page(250, dear, { at: ago(3) })])).toBeUndefined(); // dear: two hours
    expect(suggest([page(250, TEN, { at: ago(3) })])).toBeDefined();
    expect(suggest([page(250, TEN, { league: "Other" })])).toBeUndefined();
    expect(suggest([page(250, TEN, { weightsId: "old" })])).toBeUndefined();
    expect(view([page(250, TEN, { at: ago(13) })]).stale?.divine).toBe(10);
  });

  it("needs the cheapest there are, or all of them", () => {
    expect(suggest([page(250, TEN, { cheapest: false })])).toBeUndefined();
    expect(suggest([page(250, TEN.slice(0, 2), { total: 2 })])?.price.amount).toBe(7);
    // All of them under a price cap: nothing is known above it.
    expect(suggest([page(250, TEN.slice(0, 2), { total: 2, capped: true })])).toBeUndefined();
  });

  it("rests on pages for items as well protected", () => {
    const at = (defences?: Defences) =>
      view([page(250, TEN, { defences })], { defences: { ev: 150 } }).at;
    expect(at({ ev: 150 })).toBeDefined();
    expect(at(undefined)).toBeUndefined();
  });

  it("forgets a listing that a newer page of the same search no longer shows", () => {
    const before = page(250, TEN, { id: "a", at: ago(3), search: "s" });
    const after = page(250, TEN.slice(1), { id: "b", search: "s" });
    expect(suggest([before, after])?.divine).toBe(13); // 8, 10, 14: the 5 has sold
    expect(suggest([before, { ...after, search: "another" }])?.divine).toBe(9);
  });

  it("rounds to a number people type", () => {
    expect(roundPrice(33.3, rates)).toEqual({ amount: 35, currency: "Divine Orb" });
    expect(roundPrice(17.1, rates).amount).toBe(17);
    expect(roundPrice(0.5, rates)).toEqual({ amount: 25, currency: "Chaos Orb" });
  });

  it("checks at a round score so items alike share the page", () => {
    expect([255, 276, 88, 612, 0].map(checkScore)).toEqual([250, 270, 88, 600, 0]);
  });
});

describe("cutting an unsold price", () => {
  const asked = (hours: number, price = 60) => ({ price: div(price), at: ago(hours) });
  it("waits half a day, then a tenth, then a fifth", () => {
    expect(repriceCut(asked(10), NOW, rates)).toBeUndefined();
    expect(repriceCut(asked(13), NOW, rates)).toMatchObject({ pct: 10, price: { amount: 55 } });
    expect(repriceCut(asked(30), NOW, rates)).toMatchObject({ pct: 20, price: { amount: 50 } });
  });
});
