// A price typed in the wrong currency: chaos where the item's peers ask divines.
import { describe, expect, it } from "vitest";
import { CHAOS, type CurrencyName, DIVINE, EXALTED } from "@/domain/money";
import { type PricePoint, priceSlip } from "./priceCheck";

// 1 div = 400 ex = 20 c.
const PER_DIVINE: Record<string, number> = { [DIVINE]: 1, [EXALTED]: 400, [CHAOS]: 20 };
let n = 0;
function point(
  score: number,
  amount: number,
  currency: CurrencyName,
  craftId = "rings",
): PricePoint {
  n++;
  return {
    id: `p${n}`,
    craftId,
    score,
    money: { amount, currency, divine: amount / (PER_DIVINE[currency] ?? 1), snapshotId: "s" },
    at: "2026-12-17T12:00:00.000Z",
    sold: false,
  };
}
// The craft's best: graded 1050–1200, asking 3 to 20 div.
const PEERS = [
  point(1100, 3, DIVINE),
  point(1150, 8, DIVINE),
  point(1050, 12, DIVINE),
  point(1200, 20, DIVINE),
];

describe("priceSlip", () => {
  it("flags a few chaos on an item graded like ones asking several divines", () => {
    const slip = priceSlip(point(1177, 5, CHAOS), PEERS);
    expect(slip?.peers).toMatchObject({ count: 4, low: 3, high: 20, median: 10 });
    expect(slip?.scores).toEqual({ low: 1050, high: 1200 });
    expect(priceSlip(point(1177, 15, EXALTED), PEERS)).toBeDefined();
  });

  it("lets a big number of chaos be: as divines it would be past every peer", () => {
    expect(priceSlip(point(1177, 50, CHAOS), PEERS)).toBeUndefined();
  });

  it("lets divines be, and chaos that is near what the peers ask", () => {
    expect(priceSlip(point(1177, 5, DIVINE), PEERS)).toBeUndefined();
    // 80 c = 4 div: low, but not a quarter of the median.
    const cheaper = [point(1100, 4, DIVINE), point(1150, 5, DIVINE), point(1050, 6, DIVINE)];
    expect(priceSlip(point(1177, 80, CHAOS), cheaper)).toBeUndefined();
  });

  it("needs peers graded like it, of its craft, and enough of them", () => {
    const low = [point(400, 3, DIVINE), point(420, 8, DIVINE), point(450, 12, DIVINE)];
    expect(priceSlip(point(1177, 5, CHAOS), low)).toBeUndefined();
    const other = PEERS.map((p) => ({ ...p, craftId: "staves" }));
    expect(priceSlip(point(1177, 5, CHAOS), other)).toBeUndefined();
    expect(priceSlip(point(1177, 5, CHAOS), PEERS.slice(0, 2))).toBeUndefined();
  });

  it("does nothing where the peers ask little anyway", () => {
    const cheap = [point(1100, 0.5, DIVINE), point(1150, 1, DIVINE), point(1050, 1.5, DIVINE)];
    expect(priceSlip(point(1177, 1, CHAOS), cheap)).toBeUndefined();
  });
});
