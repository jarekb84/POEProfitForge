import { beforeAll, describe, expect, it } from "vitest";
import type { Defences, MarketPage } from "@/domain/market";
import type { TradeQuery } from "@/domain/trade-query";
import { knowledge } from "@/knowledge";
import type { StatLine } from "./itemStats";
import { type ViewQuery, viewMarket } from "./marketView";
import type { Need } from "./mustHaves";
import { offersOf } from "./offers";
import type { Scale } from "./score";
import { repriceCut, roundPrice, suggestPrice } from "./suggest";

const NOW = Date.parse("2026-12-22T12:00:00Z");
const ago = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();
const rates = { "Divine Orb": 1, "Chaos Orb": 0.02, "Exalted Orb": 0.004 };
const div = (n: number) => ({ amount: n, currency: "Divine Orb", divine: n, snapshotId: "s" });

// One point for each point of life; mana counts nothing, so a listing can have it or not at the same score.
const LIFE = "explicit.stat_3299347043";
const MANA = "explicit.stat_1050105434";
beforeAll(() => knowledge.load());

const search = (min: number, asks: TradeQuery["stats"] = [], weight = 1): TradeQuery => ({
  stats: [{ type: "weight", filters: [{ id: LIFE, value: { weight } }], value: { min } }, ...asks],
});
const withMana = (min: number): TradeQuery["stats"] => [
  { type: "and", filters: [{ id: MANA, value: { min } }] },
];

/** A page that asked for `asked` or more and showed these, cheapest first, of `total`. */
const page = (
  asked: number,
  seen: Array<[score: number, price: number, mana?: number]>,
  over: Partial<MarketPage> = {},
): MarketPage => ({
  id: `${asked}`,
  at: ago(1),
  craftId: "c",
  buildId: "b",
  query: search(asked),
  league: "L",
  asked,
  cheapest: true,
  total: 500,
  listings: seen.map(([sum, amount, mana]) => ({
    name: `Pair ${sum}`,
    modifiers: [
      { text: `+${sum} to maximum Life`, kind: "explicit" },
      ...(mana ? [{ text: `+${mana} to maximum Mana`, kind: "explicit" as const }] : []),
    ],
    price: { amount, currency: "Divine Orb" },
    sum,
    corrupted: false,
    listed: "2 hours ago",
  })),
  ...over,
});
const scale: Scale = { weights: { id: "w", at: "", url: "", query: search(0) } };
const life = (value: number): StatLine => ({
  ref: "# to maximum Life",
  text: "",
  kind: "explicit",
  value,
});
const view = (pages: MarketPage[], { score = 255, ...q }: Partial<ViewQuery> = {}, by = scale) =>
  viewMarket(pages, offersOf(pages, by, { league: "L", rates, now: NOW }), {
    score,
    lines: [life(score)],
    needs: [],
    search: search(score),
    weights: by.weights,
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

  it("of only a few, goes by the cheap end: the third-cheapest of four is a dear one", () => {
    const few: Array<[number, number]> = [
      [260, 8],
      [255, 15],
      [270, 22],
      [290, 36],
    ];
    expect(suggest([page(250, few, { total: 4 })])?.price.amount).toBe(7);
    // The same four with more to load: the rest are no cheaper, so the third still speaks.
    expect(suggest([page(250, few)])?.price.amount).toBe(20);
  });

  it("goes by our own score, not the site's sum", () => {
    // The user's own weights put the item at 285: only two of these are as good.
    const { at, over } = view([page(250, TEN)], { score: 285, lines: [life(255)] });
    expect(at).toBeUndefined();
    expect(over).toEqual({ divine: 14, found: 2 });
  });

  it("prices the next item from pages already read, whichever they were read for", () => {
    const pages = [
      page(250, TEN, { at: ago(2) }),
      page(200, [
        [205, 1],
        [210, 2],
        [230, 3],
        [270, 4],
        [260, 5],
        [240, 6],
      ]),
    ];
    expect(suggest(pages, { score: 232 })?.divine).toBe(4.5); // 3, 4 and 5
    expect(suggest(pages)?.price.amount).toBe(7); // 4, 5 and 8
    expect(suggest([page(250, TEN)], { score: 200 })).toBeUndefined();
  });

  it("never rests on an old page, another league's or another search's", () => {
    const dear = TEN.map(([s, p]): [number, number] => [s, p * 5]);
    expect(suggest([page(250, TEN, { at: ago(13) })])).toBeUndefined();
    expect(suggest([page(250, dear, { at: ago(3) })])).toBeUndefined(); // dear: two hours
    expect(suggest([page(250, TEN, { at: ago(3) })])).toBeDefined();
    expect(suggest([page(250, TEN, { league: "Other" })])).toBeUndefined();
    expect(suggest([page(250, TEN, { query: undefined })])).toBeUndefined();
    expect(view([page(250, TEN, { at: ago(13) })]).stale?.divine).toBe(10);
  });

  it("needs the cheapest there are, or all of them", () => {
    expect(suggest([page(250, TEN, { cheapest: false })])).toBeUndefined();
    expect(suggest([page(250, TEN.slice(0, 2), { total: 2 })])?.price.amount).toBe(4.5);
    // All of them under a price cap: nothing is known above it.
    expect(suggest([page(250, TEN.slice(0, 2), { total: 2, capped: true })])).toBeUndefined();
  });

  it("rests on pages for items as well protected", () => {
    const at = (defences?: Defences) =>
      view([page(250, TEN, { defences })], { defences: { ev: 150 } }).at;
    expect(at({ ev: 150 })).toBeDefined();
    expect(at(undefined)).toBeUndefined();
  });

  it("forgets a listing that a newer page should show and doesn't", () => {
    const before = page(250, TEN, { id: "a", at: ago(3) });
    const after = page(250, TEN.slice(1), { id: "b" });
    expect(suggest([before, after])?.divine).toBe(13); // 8, 10, 14: the 5 has sold
    // It had no mana, so a page that asked for mana says nothing about it.
    const other = page(250, TEN.slice(1), { id: "b", query: search(250, withMana(50)) });
    expect(suggest([before, other])?.divine).toBe(9);
  });

  it("outlives a change of weights: a page answers by its own search", () => {
    const twice: Scale = { weights: { id: "new", at: "", url: "", query: search(0, [], 2) } };
    const q = { score: 510, lines: [life(255)], search: search(510, [], 2) };
    expect(view([page(250, TEN)], q, twice).at?.divine).toBe(10);
    // One listing on a page from before and one from after is still one listing.
    const after = page(500, TEN, { id: "b", query: search(500, [], 2) });
    const both = [page(250, TEN, { at: ago(2) }), after];
    expect(offersOf(both, twice, { league: "L", rates, now: NOW })).toHaveLength(TEN.length);
  });

  it("reads a page from before 1.18 by the weights it was made with", () => {
    const old = {
      query: undefined,
      weightsId: "w",
      search: '["and",null,[["explicit.stat_1050105434",{"min":50}]]]',
    };
    expect(suggest([page(250, TEN, { ...old, search: undefined })])?.divine).toBe(9);
    expect(view([page(250, TEN, old)]).gap).toEqual({
      why: "narrower",
      asks: [{ ref: "# to maximum Mana", min: 50 }],
    });
  });
});

describe("what a listing must have", () => {
  const needs: Need[] = [{ id: MANA, ref: "# to maximum Mana", value: 100, min: 80 }];
  const q = { needs, lines: [life(255), { ...life(100), ref: "# to maximum Mana" }] };
  const seen: Array<[number, number, number?]> = [
    [260, 1],
    [270, 1, 40],
    [280, 2],
    [262, 5, 80],
    [264, 6, 90],
    [266, 10, 120],
  ];

  it("keeps the cheap ones without it from setting the price", () => {
    expect(view([page(250, seen)]).at?.divine).toBe(2);
    expect(view([page(250, seen)], { ...q, search: search(250, withMana(80)) }).at?.divine).toBe(
      10,
    );
  });

  it("must be all a page asked for: else its rivals may be missing there", () => {
    const asking = (min: number) => page(250, seen.slice(3), { query: search(250, withMana(min)) });
    const compared = { ...q, search: search(250, withMana(80)) };
    expect(view([asking(80)], compared).at?.divine).toBe(10);
    expect(view([asking(95)], compared).at?.divine).toBe(10); // it has 100 itself
    expect(view([asking(110)], compared).at).toBeUndefined();
    // Not compared by mana: the page left out those without, and what it shows is only the most it could be.
    expect(view([asking(80)]).at).toBeUndefined();
    expect(view([asking(80)])).toMatchObject({
      gap: { why: "narrower", asks: [{ ref: "# to maximum Mana", min: 80 }] },
      atMost: { divine: 10, found: 3 },
    });
  });

  it("says when the page started above the item", () => {
    expect(view([page(300, [[300, 8]])]).gap).toEqual({ why: "above", asked: 300, sum: 255 });
  });
});

describe("a suggested price", () => {
  it("rounds to a number people type", () => {
    expect(roundPrice(33.3, rates)).toEqual({ amount: 35, currency: "Divine Orb" });
    expect(roundPrice(17.1, rates).amount).toBe(17);
    expect(roundPrice(0.5, rates)).toEqual({ amount: 25, currency: "Chaos Orb" });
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
