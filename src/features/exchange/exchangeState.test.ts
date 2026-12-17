import { describe, expect, it } from "vitest";
import { CHAOS, DIVINE, EXALTED } from "@/domain/money";
import { saneExchange, withItem } from "./exchangeState";

describe("the exchange's stored state", () => {
  it("reads anything a backup carries as a well-formed state", () => {
    for (const raw of [
      undefined,
      null,
      3,
      "x",
      [],
      { orders: [1], recent: "no", unit: "Mirror" },
    ]) {
      const s = saneExchange(raw);
      expect(s.unit).toBe(DIVINE);
      expect(s.recent).toEqual([]);
      expect(s.orders).toEqual({});
      expect(s.exPerDiv).toBe("");
    }
  });

  it("keeps orders only for the three payers, and only as text", () => {
    const s = saneExchange({
      orders: {
        "Greater Exalted Orb": {
          [CHAOS]: { want: "1", have: "2.25" },
          [EXALTED]: { want: 4, have: null },
          Mirror: { want: "1", have: "1" },
        },
      },
      unit: CHAOS,
    });
    expect(s.orders["Greater Exalted Orb"]).toEqual({
      [CHAOS]: { want: "1", have: "2.25" },
      [EXALTED]: { want: "", have: "" },
    });
    expect(s.unit).toBe(CHAOS);
  });

  it("puts a picked item first among the recent ones, once", () => {
    const s = withItem({ ...saneExchange({}), recent: ["A", "B", "C"], payWith: CHAOS }, "B");
    expect(s.item).toBe("B");
    expect(s.recent).toEqual(["B", "A", "C"]);
    expect(s.payWith).toBeUndefined();
  });
});
