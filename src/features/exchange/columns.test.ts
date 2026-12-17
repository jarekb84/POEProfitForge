import { describe, expect, it } from "vitest";
import { CHAOS, DIVINE, EXALTED } from "@/domain/money";
import { payColumns } from "./columns";
import { PAYERS } from "./exchangeState";

const GEO = "Greater Exalted Orb";
// 1 div = 200 ex = 30 c; the orb at 0.06 div.
const rates = { [DIVINE]: 1, [EXALTED]: 1 / 200, [CHAOS]: 1 / 30, [GEO]: 0.06 };

describe("each paying column of the item being bought", () => {
  it("reads the market's order until one is typed, and never pays an item with itself", () => {
    const cols = payColumns({ item: CHAOS, payers: PAYERS, typed: undefined, pairs: [], rates });
    expect(cols.map((c) => c.payer)).toEqual([EXALTED, DIVINE]);
    expect(cols[0]).toMatchObject({ typed: false, placeholder: { want: "1", have: "6.67" } });
  });

  it("prefers the exchange's own pair to a conversion through divines", () => {
    const pairs = [{ currency: CHAOS, rate: 1.93, history: [] }];
    const [, chaos] = payColumns({ item: GEO, payers: PAYERS, typed: undefined, pairs, rates });
    expect(chaos?.marketEach).toBe(1.93);
    expect(chaos?.each).toBe(1.93);
  });

  it("takes one typed side as against one of the other", () => {
    const cols = payColumns({
      item: GEO,
      payers: PAYERS,
      typed: { [CHAOS]: { want: "", have: "2.25" }, [DIVINE]: { want: "14", have: "" } },
      pairs: [],
      rates,
    });
    const by = new Map(cols.map((c) => [c.payer, c]));
    expect(by.get(CHAOS)).toMatchObject({ typed: true, each: 2.25, lot: { items: 4, pay: 9 } });
    expect(by.get(DIVINE)).toMatchObject({ typed: true, lot: { items: 14, pay: 1 } });
    expect(by.get(EXALTED)).toMatchObject({ typed: false, each: 12 });
  });

  it("has no order without a typed one or a market price", () => {
    const [ex] = payColumns({
      item: "Unpriced",
      payers: PAYERS,
      typed: undefined,
      pairs: [],
      rates,
    });
    expect(ex?.order).toBeUndefined();
    expect(ex?.each).toBeUndefined();
  });
});
