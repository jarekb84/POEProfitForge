import { describe, expect, it } from "vitest";
import type { LadderRung } from "@/domain/craft";
import { checkScore, readLadder } from "./ladder";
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
  score,
  price: div(price),
  ...over,
});
const suggest = (ladder: LadderRung[], score = 255) =>
  suggestPrice(readLadder(ladder, { weightsId: "w", league: "L", now: NOW, score }), rates);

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
    });
    expect(stale?.price.divine).toBe(10);
  });

  it("leaves out a 1.14 reading that asked for skill levels too: a narrower market", () => {
    expect(suggest([rung(250, 20, { step: 2 })])).toBeUndefined();
    expect(suggest([rung(250, 20, { step: 0 })])).toBeDefined();
  });

  it("rests on a reading for items as well protected", () => {
    const at = (defences: LadderRung["defences"]) =>
      readLadder([rung(250, 20, { defences })], {
        weightsId: "w",
        league: "L",
        now: NOW,
        score: 255,
        defences: { ev: 150 },
      }).at;
    expect(at({ ev: 150 })).toBeDefined();
    expect(at(undefined)).toBeUndefined();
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
