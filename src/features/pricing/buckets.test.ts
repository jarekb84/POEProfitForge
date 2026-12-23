import { describe, expect, it } from "vitest";
import { bucketsOf, roundStep } from "./buckets";
import type { Offer } from "./offers";

const offer = (score: number, divine: number) =>
  ({ score, divine, page: { at: "2026-12-23" } }) as Offer;

describe("score bands", () => {
  it("are round numbers that follow the data", () => {
    expect([roundStep(100, 5), roundStep(95, 5), roundStep(500, 5), roundStep(480, 10)]).toEqual([
      20, 20, 100, 50,
    ]);
    expect([roundStep(3, 5), roundStep(110, 5)]).toEqual([1, 25]);
  });

  it("price a band by the third-cheapest at least as good, never over a better one", () => {
    const offers = [offer(110, 1), offer(120, 2), offer(130, 9), offer(210, 4), offer(290, 6)];
    const [top, , low] = bucketsOf(offers, [{ score: 115, divine: 3 }], 2);
    // Two listings can't say what a 200 goes for.
    expect(top).toMatchObject({ from: 200, count: 2, asks: undefined });
    expect(low).toBeUndefined();
    expect(bucketsOf(offers, [{ score: 115, divine: 3 }], 2)[1]).toMatchObject({
      from: 100,
      count: 3,
      asks: 4,
      sold: 1,
      soldFor: 3,
    });
  });
});
