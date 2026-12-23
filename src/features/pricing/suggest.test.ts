import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { LadderRung } from "@/domain/craft";
import { parseTradeResults } from "@/domain/item-text/trade-results";
import type { ParsedItem } from "@/domain/item-text/types";
import { checkScore, readLadder } from "./ladder";
import { readMarket } from "./market";
import { repriceCut, roundPrice, suggestPrice } from "./suggest";

const NOW = Date.parse("2026-12-22T12:00:00Z");
const ago = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();
const rates = { "Divine Orb": 1, "Chaos Orb": 0.02, "Exalted Orb": 0.004 };
const div = (n: number) => ({ amount: n, currency: "Divine Orb", divine: n, snapshotId: "s" });

let n = 0;
const rung = (score: number, price: number, over: Partial<LadderRung> = {}): LadderRung => ({
  id: `r${n++}`,
  at: ago(1),
  weightsId: "w",
  league: "L",
  step: 2,
  score,
  price: div(price),
  ...over,
});
const suggest = (ladder: LadderRung[], score = 255, step = 2) =>
  suggestPrice(readLadder(ladder, { weightsId: "w", league: "L", now: NOW, score, step }), rates);

describe("the suggested price", () => {
  it("undercuts the reading at the item's score by a tenth", () => {
    expect(suggest([rung(250, 20)])?.price).toEqual({ amount: 18, currency: "Divine Orb" });
  });

  it("says how far up it could go when something better costs more", () => {
    const s = suggest([rung(250, 10), rung(300, 16)]);
    expect(s?.price.amount).toBe(9);
    expect(s?.upTo).toBe(16);
  });

  it("goes under something better that costs less", () => {
    expect(suggest([rung(250, 20), rung(300, 10)])?.price.amount).toBe(9);
  });

  it("never rests on an old reading, another league's or other weights'", () => {
    expect(suggest([rung(250, 10, { at: ago(13) })])).toBeUndefined();
    expect(suggest([rung(250, 40, { at: ago(3) })])).toBeUndefined(); // dear: two hours
    expect(suggest([rung(250, 10, { at: ago(3) })])).toBeDefined();
    expect(suggest([rung(250, 10, { league: "Other" })])).toBeUndefined();
    expect(suggest([rung(250, 10, { weightsId: "old" })])).toBeUndefined();
    const { stale } = readLadder([rung(250, 10, { at: ago(13) })], {
      weightsId: "w",
      league: "L",
      now: NOW,
      score: 255,
      step: 2,
    });
    expect(stale?.price.divine).toBe(10);
  });

  it("never prices +1 from a +2 reading, except as the most it could be worth", () => {
    expect(suggest([rung(250, 20, { step: 2 })], 255, 1)).toBeUndefined();
    const s = suggest([rung(250, 60, { step: 1, at: ago(1) }), rung(270, 19)], 255, 1);
    expect(s?.price.amount).toBe(17);
  });

  it("needs a reading near the score, and the newest one there", () => {
    expect(suggest([rung(200, 10)])).toBeUndefined();
    expect(suggest([rung(250, 20, { at: ago(1.5) }), rung(250, 10)])?.price.amount).toBe(9);
  });

  it("rounds to a number people type", () => {
    expect(roundPrice(33.3, rates)).toEqual({ amount: 35, currency: "Divine Orb" });
    expect(roundPrice(17.1, rates).amount).toBe(17);
    expect(roundPrice(0.5, rates)).toEqual({ amount: 25, currency: "Chaos Orb" });
  });

  it("checks at a round score so items alike share the reading", () => {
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

describe("a copied results page as a reading", () => {
  const page = readFileSync("src/test/fixtures/trade-results.txt", "utf8");
  const results = parseTradeResults(page);
  const mine = { name: "Fate Talons", baseType: "Polished Bracers" } as ParsedItem;

  it("takes the third-cheapest, whatever order the page was in, leaving out the user's own", () => {
    const r = readMarket(results, { rates, minScore: 240, own: [mine] });
    if ("problem" in r) throw new Error(r.problem);
    expect(r.price).toEqual({ amount: 19, currency: "Divine Orb" });
    expect(r.listings).toBe(15);
    expect(r.seen.map((s) => s.price.amount)).toEqual([14, 17, 19, 20, 22]);
    expect(r.own[0]?.sum).toBe(255);
  });

  it("refuses part of a page in another order, or one from another check", () => {
    const part = { ...results, total: 40 };
    expect(readMarket(part, { rates, minScore: 240, own: [] })).toHaveProperty("problem");
    expect(readMarket(results, { rates, minScore: 250, own: [] })).toHaveProperty("problem");
    const cheapestFirst = {
      total: 40,
      listings: [...results.listings].sort(
        (a, b) => (a.price?.amount ?? 0) - (b.price?.amount ?? 0),
      ),
    };
    expect(readMarket(cheapestFirst, { rates, minScore: 240, own: [] })).toHaveProperty("price");
    // The site puts 48 chaos before 0.9 div; by our rates it is a little dearer. Still in order.
    const [first, second] = cheapestFirst.listings;
    const mixed = [
      { ...first, price: { amount: 48, currency: "Chaos Orb" } },
      { ...second, price: { amount: 0.9, currency: "Divine Orb" } },
    ] as typeof results.listings;
    expect(
      readMarket({ total: 40, listings: mixed }, { rates, minScore: 240, own: [] }),
    ).toHaveProperty("price");
  });
});
