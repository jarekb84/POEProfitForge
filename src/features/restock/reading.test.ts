// What a material's prices say about restocking, and how many to keep on hand.
import { describe, expect, it } from "vitest";
import { keepOnHand, readPrice, weekdayPattern } from "./reading";
import type { MaterialUse } from "./usage";

/** Daily readings from Sunday 2026-11-01 (UTC), oldest first. */
const daily = (rates: number[]) =>
  rates.map((rate, i) => ({ at: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(), rate }));

const use: MaterialUse = {
  currency: "Greater Exalted Orb",
  qty: { 1: 40, 3: 60, 7: 100 },
  total: 300,
  spent: 1,
  batch: 40,
  day: 25,
  days: 4,
  lastAt: "2026-11-08T00:00:00.000Z",
};

describe("readPrice", () => {
  it("reads a fall over the week as falling, even when today is the week's low", () => {
    const r = readPrice(daily([100, 98, 95, 93, 90, 88, 86, 85]));
    expect(r?.signal).toBe("falling");
    expect(keepOnHand(use, r).qty).toBe(40); // the next batch only
  });

  it("reads today at the low of a week that went up and down as a dip worth stocking", () => {
    const r = readPrice(daily([100, 104, 99, 106, 101, 103, 105, 97]));
    expect(r?.signal).toBe("dip");
    expect(keepOnHand(use, r).qty).toBe(75); // three crafting days
  });

  it("reads a long slide as falling though the last week barely moved", () => {
    const month = [
      ...Array.from({ length: 23 }, (_, i) => 200 - i * 4),
      110,
      109,
      109,
      108,
      108,
      108,
      107,
      107,
    ];
    expect(readPrice(daily(month))?.signal).toBe("falling");
  });

  it("keeps a crafting day's worth when steady, never under the biggest batch", () => {
    const r = readPrice(daily([100, 101, 100, 102, 101, 100, 101, 101]));
    expect(r?.signal).toBe("steady");
    expect(keepOnHand(use, r).qty).toBe(40);
    expect(keepOnHand({ ...use, day: 55 }, r).qty).toBe(55);
    expect(keepOnHand(use, undefined).why).toMatch(/^No price history/);
  });
});

describe("weekdayPattern", () => {
  // Saturdays 6% dear, Wednesdays 4% cheap, on top of a steady slide.
  const cycle = (days: number) =>
    daily(
      Array.from({ length: days }, (_, i) => {
        const weekday = i % 7; // day 0 is a Sunday
        const bump = weekday === 6 ? 1.06 : weekday === 3 ? 0.96 : 1;
        return (300 - i * 3) * bump;
      }),
    );

  it("needs every weekday twice (about three weeks)", () => {
    expect(weekdayPattern(cycle(14))).toBeUndefined();
    expect(readPrice(cycle(14))?.weekday).toBeUndefined();
  });

  it("finds the cheap and dear weekdays against the week around each, not the slide", () => {
    const p = weekdayPattern(cycle(24));
    expect(p?.cheapest).toBe(3);
    expect(p?.dearest).toBe(6);
    expect(p?.flat).toBe(false);
  });

  it("calls a flat week flat", () => {
    expect(weekdayPattern(daily(Array(24).fill(50)))?.flat).toBe(true);
  });
});
