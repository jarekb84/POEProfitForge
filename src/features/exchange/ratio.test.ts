import { describe, expect, it } from "vitest";
import { CHAOS, DIVINE, EXALTED } from "@/domain/money";
import {
  compareCosts,
  convert,
  costEach,
  easierRatios,
  gameRatio,
  lotOf,
  type Order,
  orderFor,
  parseAmount,
  wholeOrders,
} from "./ratio";

const order = (want: string, have: string): Order => {
  const w = parseAmount(want);
  const h = parseAmount(have);
  if (!w || !h) throw new Error("bad order");
  return { want: w, have: h };
};

describe("typed amounts", () => {
  it("are read exactly, decimal comma included", () => {
    expect(parseAmount("2.25")).toEqual({ n: 9, d: 4 });
    expect(parseAmount("17")).toEqual({ n: 17, d: 1 });
    expect(parseAmount(".5")).toEqual({ n: 1, d: 2 });
    expect(parseAmount("1,5")).toEqual({ n: 3, d: 2 });
  });
  it("are nothing unless a positive number", () => {
    for (const t of ["", " ", "0", "0.00", "-2", "abc", "1.2.3", "."]) {
      expect(parseAmount(t), t).toBeUndefined();
    }
  });
});

// The user's sheet: 1 div = 201 ex = 30 c; Greater Exalted Orb at
// 1 for 17 ex, 1 for 2.25 c, 14 for 1 div.
const spot = { exPerDiv: 201, chaosPerDiv: 30, exPerChaos: 6.7 };

describe("what one costs, and in which currency it is cheapest", () => {
  it("reads each order's cost of one in its own currency", () => {
    expect(costEach(order("1", "17"))).toBe(17);
    expect(costEach(order("1", "2.25"))).toBe(2.25);
    expect(costEach(order("14", "1"))).toBeCloseTo(0.0714, 4);
  });

  it("normalizes through the spot rates, as the sheet's bottom row does", () => {
    expect(convert(17, EXALTED, DIVINE, spot)).toBeCloseTo(0.0846, 4);
    expect(convert(2.25, CHAOS, DIVINE, spot)).toBeCloseTo(0.075, 4);
    expect(convert(2.25, CHAOS, EXALTED, spot)).toBeCloseTo(15.075, 4);
    expect(convert(15.075, EXALTED, CHAOS, spot)).toBeCloseTo(2.25, 4);
    expect(convert(1, DIVINE, CHAOS, spot)).toBe(30);
    expect(convert(1, "Orb of Alchemy", DIVINE, spot)).toBeUndefined();
  });

  it("names the cheapest whatever the unit, and how much dearer the others are", () => {
    const costs = [
      { currency: EXALTED, each: 17 },
      { currency: CHAOS, each: 2.25 },
      { currency: DIVINE, each: 1 / 14 },
      { currency: "Orb of Alchemy", each: 3 },
    ];
    for (const unit of [DIVINE, EXALTED, CHAOS]) {
      const c = compareCosts(costs, unit, spot);
      expect(c.get(DIVINE)?.cheapest, unit).toBe(true);
      expect(c.get(CHAOS)?.cheapest).toBe(false);
      expect(c.get(CHAOS)?.dearerBy).toBeCloseTo(0.075 / (1 / 14) - 1, 6);
      expect(c.has("Orb of Alchemy")).toBe(false);
    }
    expect(compareCosts(costs, CHAOS, spot).get(EXALTED)?.inUnit).toBeCloseTo(2.537, 3);
  });

  it("reads exalts against chaos on their own market, not through divines", () => {
    // 1 div = 205 ex = 27 c would imply 7.59 ex a chaos; the pair trades at 7.38.
    const own = { exPerDiv: 205, chaosPerDiv: 27, exPerChaos: 7.38 };
    expect(convert(1, CHAOS, EXALTED, own)).toBe(7.38);
    expect(convert(7.38, EXALTED, CHAOS, own)).toBeCloseTo(1, 9);
    expect(convert(1, DIVINE, EXALTED, own)).toBe(205);
  });

  it("leaves a column without an order out of the race", () => {
    const c = compareCosts(
      [
        { currency: EXALTED, each: undefined },
        { currency: CHAOS, each: 2.25 },
      ],
      DIVINE,
      spot,
    );
    expect([...c.keys()]).toEqual([CHAOS]);
    expect(c.get(CHAOS)?.cheapest).toBe(true);
  });
});

describe("orders that fill in whole orbs", () => {
  it("finds the smallest whole trade at the ratio", () => {
    expect(lotOf(order("1", "2.25"))).toEqual({ items: 4, pay: 9 });
    expect(lotOf(order("1", "17"))).toEqual({ items: 1, pay: 17 });
    expect(lotOf(order("14", "1"))).toEqual({ items: 14, pay: 1 });
    expect(lotOf(order("1", "1.57"))).toEqual({ items: 100, pay: 157 });
    expect(lotOf(order("4", "9"))).toEqual({ items: 4, pay: 9 });
    expect(lotOf(order("2.5", "1.5"))).toEqual({ items: 5, pay: 3 });
  });

  it("lists the sheet's green cells: every whole number of lots", () => {
    const all = wholeOrders({ items: 4, pay: 9 }, 200);
    expect(all).toHaveLength(50);
    expect(all[0]).toEqual({ items: 4, pay: 9 });
    expect(all.at(-1)).toEqual({ items: 200, pay: 450 });
    expect(all).toContainEqual({ items: 48, pay: 108 });
  });
});

describe("easier ratios nearby", () => {
  const lots = (list: Array<{ items: number; pay: number }>) =>
    list.map((r) => `${r.items}:${r.pay}`);

  it("answers 1.57 (100 for 157) with ratios that fill a few at a time, either side", () => {
    const { cheaper, dearer } = easierRatios(1.57, { items: 100, pay: 157 });
    expect(lots(cheaper)).toEqual(["2:3", "9:14", "23:36"]);
    expect(lots(dearer)).toEqual(["5:8", "7:11"]);
    expect(dearer[1]?.diff).toBeCloseTo(11 / 7 / 1.57 - 1, 9);
  });

  it("works the same for something bought many to the divine", () => {
    const { cheaper, dearer } = easierRatios(1 / 14.3, { items: 143, pay: 10 });
    expect(lots(cheaper)).toEqual(["15:1", "29:2", "43:3"]);
    expect(lots(dearer)).toEqual(["14:1", "57:4", "100:7"]);
  });

  it("spreads from simple to close instead of listing near-identical steps", () => {
    // poe.ninja's 1.93 c for a Greater Exalted Orb fills 100 at a time.
    const { cheaper, dearer } = easierRatios(1.93, { items: 100, pay: 193 });
    expect(lots(cheaper)).toEqual(["7:13", "10:19", "12:23"]);
    expect(lots(dearer)[0]).toBe("1:2");
  });

  it("has nothing to offer when the lot is already one", () => {
    expect(easierRatios(17, { items: 1, pay: 17 })).toEqual({ cheaper: [], dearer: [] });
  });
});

describe("the ratio as the exchange prints it", () => {
  it("puts 1 on the item side when paying more than one each, else on the payment", () => {
    expect(gameRatio({ items: 7, pay: 8 })).toBe("1 : 1.14");
    expect(gameRatio({ items: 10, pay: 21 })).toBe("1 : 2.10");
    expect(gameRatio({ items: 39, pay: 10 })).toBe("3.90 : 1");
    expect(gameRatio({ items: 30, pay: 1 })).toBe("30 : 1");
    expect(gameRatio({ items: 1, pay: 2 })).toBe("1 : 2");
    expect(gameRatio({ items: 1, pay: 1 })).toBe("1 : 1");
  });
});

describe("market prices as an order to type", () => {
  it("reads whole from ten up, and wants many of what costs less than one", () => {
    expect(orderFor(16.03)).toEqual({ want: "1", have: "16" });
    expect(orderFor(2.364)).toEqual({ want: "1", have: "2.36" });
    expect(orderFor(1 / 14.08)).toEqual({ want: "14", have: "1" });
  });
});
