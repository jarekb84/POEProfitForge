// An amount as paid reads in the other currencies at its own rates, never today's.
import { describe, expect, it } from "vitest";
import { CHAOS, DIVINE, EXALTED, type FrozenMoney } from "@/domain/money";
import { asPaidReadings } from "./readings";

// The day it was bought: 1 div = 40 c = 100 ex.
const THEN = { [CHAOS]: 1 / 40, [EXALTED]: 1 / 100 };

describe("asPaidReadings", () => {
  const paid: FrozenMoney = { amount: 4, currency: CHAOS, divine: 4 / 40, snapshotId: "s" };

  it("states the amount as paid, then the other currencies at the rates it froze at", () => {
    expect(asPaidReadings(paid, THEN, "Dec 11")).toBe(
      "4 c = 10 ex = 0.1 div · at Dec 11: 1 div = 40 c = 100 ex",
    );
  });

  it("falls back to the frozen divines when its snapshot is unknown", () => {
    expect(asPaidReadings(paid, undefined)).toBe("4 c = 0.1000 div (frozen when recorded)");
    const sale: FrozenMoney = { amount: 2, currency: DIVINE, divine: 2, snapshotId: "gone" };
    expect(asPaidReadings(sale, undefined)).toBe("2 div");
  });
});
