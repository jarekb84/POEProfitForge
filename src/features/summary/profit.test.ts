import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/batch";
import { parseItemText } from "@/domain/item-text/parse";
import { atAsking } from "@/features/repricing/slide";
import { dayKey, groupBy, itemWhen, projectedProfit, summarize, weekKey } from "./profit";

const base = parseItemText(
  "Item Class: Rings\nRarity: Normal\nTopaz Ring\n--------\nItem Level: 80\n",
);

function item(
  over: Partial<Item> & { baseDiv?: number; craftDiv?: number; soldDiv?: number },
): Item {
  const { baseDiv, craftDiv, soldDiv, ...rest } = over;
  const it: Item = {
    id: rest.id ?? Math.random().toString(36),
    batchId: rest.batchId ?? "b1",
    variantId: rest.variantId ?? "v1",
    craftId: rest.craftId ?? "c1",
    status: "base",
    base,
    acquiredAt: "2026-09-01T00:00:00Z",
    applications: [],
    createdAt: "2026-09-01T00:00:00Z",
    updatedAt: "2026-09-01T00:00:00Z",
    ...rest,
  };
  if (baseDiv !== undefined) {
    it.basePrice = {
      amount: baseDiv * 400,
      currency: "Exalted Orb",
      divine: baseDiv,
      snapshotId: "s-buy",
    };
  }
  if (craftDiv !== undefined) {
    // Frozen at craft time: 1 ex = 1/400 div. Rates later move to 1/200; must not matter.
    it.applications = [
      {
        id: "a",
        currency: "Exalted Orb",
        qty: craftDiv * 400,
        divineEach: 1 / 400,
        snapshotId: "s-craft",
        appliedAt: "2026-09-02T00:00:00Z",
      },
    ];
    it.resultCapturedAt = "2026-09-02T00:00:00Z";
    it.status = "crafted";
  }
  if (soldDiv !== undefined) {
    // Sale-time snapshot: 1 ex = 1/200 div. Revenue uses *this* ratio.
    it.sale = {
      price: {
        amount: soldDiv * 200,
        currency: "Exalted Orb",
        divine: soldDiv,
        snapshotId: "s-sale",
      },
      soldAt: "2026-09-06T00:00:00Z",
    };
    it.status = "sold";
  }
  return it;
}

describe("summarize — two-snapshot profit", () => {
  it("uses frozen craft-time cost and frozen sale-time revenue", () => {
    const line = summarize([item({ baseDiv: 0.5, craftDiv: 1, soldDiv: 4 })], atAsking);
    expect(line.baseCost).toBeCloseTo(0.5);
    expect(line.craftCost).toBeCloseTo(1);
    expect(line.cost).toBeCloseTo(1.5);
    expect(line.revenue).toBeCloseTo(4);
    expect(line.profit).toBeCloseTo(2.5);
    expect(line.multiple).toBeCloseTo(4 / 1.5);
    expect(line.avgDaysToSell).toBeCloseTo(4);
  });

  it("counts unsold items as cost with no revenue, so losses show up", () => {
    const line = summarize(
      [item({ baseDiv: 1, craftDiv: 1, soldDiv: 1 }), item({ baseDiv: 1, craftDiv: 1 })],
      atAsking,
    );
    expect(line.items).toBe(2);
    expect(line.sold).toBe(1);
    expect(line.unsold).toBe(1);
    expect(line.cost).toBeCloseTo(4);
    expect(line.revenue).toBeCloseTo(1);
    expect(line.profit).toBeCloseTo(-3);
  });

  it("ages only the unsold stock, from result capture", () => {
    const now = new Date("2026-09-12T00:00:00Z").getTime();
    const line = summarize(
      [
        item({ baseDiv: 1, craftDiv: 1, soldDiv: 1 }), // sold: 4 days to sell, not aged
        item({ baseDiv: 1, craftDiv: 1 }), // captured 09-02: 10 days
        item({ baseDiv: 1, acquiredAt: "2026-09-10T00:00:00Z" }), // base only: 2 days
        item({ baseDiv: 1, scrapped: { at: "2026-09-03T00:00:00Z" } }), // gone: not aged
      ],
      atAsking,
      now,
    );
    expect(line.avgUnsoldAgeDays).toBeCloseTo(6);
    expect(line.avgDaysToSell).toBeCloseTo(4);
    expect(summarize([item({ soldDiv: 1 })], atAsking, now).avgUnsoldAgeDays).toBeUndefined();
  });

  it("keeps a scrapped item's cost as a loss and does not count it as waiting to sell", () => {
    const line = summarize(
      [
        item({ baseDiv: 1, craftDiv: 1, soldDiv: 5 }),
        item({ baseDiv: 1, craftDiv: 0.5, scrapped: { at: "2026-09-03T00:00:00Z" } }),
      ],
      atAsking,
    );
    expect(line.scrapped).toBe(1);
    expect(line.scrappedCost).toBeCloseTo(1.5);
    expect(line.unsold).toBe(0);
    expect(line.cost).toBeCloseTo(3.5);
    expect(line.profit).toBeCloseTo(1.5);
  });

  it("has no multiple when nothing cost anything", () => {
    expect(summarize([item({ soldDiv: 2 })], atAsking).multiple).toBeUndefined();
    expect(summarize([], atAsking).profit).toBe(0);
  });
});

describe("groupBy", () => {
  it("groups by any key", () => {
    const g = groupBy(
      [
        item({ variantId: "A", baseDiv: 1, soldDiv: 3 }),
        item({ variantId: "B", baseDiv: 1, soldDiv: 0.5 }),
      ],
      (i) => i.variantId,
      atAsking,
    );
    expect(g.get("A")?.profit).toBeCloseTo(2);
    expect(g.get("B")?.profit).toBeCloseTo(-0.5);
  });
});

describe("weekKey", () => {
  it("produces ISO weeks", () => {
    expect(weekKey("2026-09-17T12:00:00Z")).toBe("2026-W38");
    expect(weekKey("2026-01-01T00:00:00Z")).toBe("2026-W01");
    expect(weekKey("2025-12-29T00:00:00Z")).toBe("2026-W01");
  });
});

describe("itemWhen", () => {
  it("files a scrapped item under the day it was scrapped, like a sale for nothing", () => {
    const scrapped = item({ baseDiv: 1, scrapped: { at: "2026-09-23T12:00:00Z" } });
    expect(itemWhen(scrapped)).toBe("2026-09-23T12:00:00Z");
    expect(itemWhen(item({ baseDiv: 1, soldDiv: 2 }))).toBe("2026-09-06T00:00:00Z");
    expect(itemWhen(item({ baseDiv: 1 }))).toBe("2026-09-01T00:00:00Z");
  });
});

describe("dayKey", () => {
  it("is the local calendar day, so a late-evening sale stays on its evening", () => {
    expect(dayKey(new Date(2026, 8, 23, 23, 30).toISOString())).toBe("2026-09-23");
    expect(dayKey(new Date(2026, 8, 24, 0, 10).toISOString())).toBe("2026-09-24");
  });
});

describe("projectedProfit", () => {
  const asking = (divine: number) => [
    {
      price: { amount: divine, currency: "Divine Orb", divine, snapshotId: "s" },
      at: "2026-09-03T00:00:00Z",
    },
  ];

  it("counts only the priced unsold items: their asking prices less their own cost", () => {
    const line = summarize(
      [
        item({ baseDiv: 1, craftDiv: 1, soldDiv: 3 }), // sold: +1 is history
        item({ baseDiv: 1, craftDiv: 1, expected: asking(5) }), // cost 2, asks 5
        item({ baseDiv: 2, expected: asking(4) }), // cost 2, asks 4
        item({ baseDiv: 1, craftDiv: 1 }), // no price: left out
        item({ baseDiv: 1, soldDiv: 2, expected: asking(9) }), // sold: its asking price is history
        item({ baseDiv: 1, expected: asking(7), scrapped: { at: "2026-09-04T00:00:00Z" } }),
      ],
      atAsking,
    );
    expect(line.priced).toBe(2);
    expect(line.asking).toBe(9);
    expect(line.pricedCost).toBeCloseTo(4);
    expect(line.unpricedCost).toBeCloseTo(2);
    const range = projectedProfit(line, 0.5);
    expect(range?.high).toBeCloseTo(5);
    // Half the asking prices, not half the profit: the cost is spent either way.
    expect(range?.low).toBeCloseTo(0.5);
  });

  it("goes below zero when the asking prices don't cover the items' cost", () => {
    const range = projectedProfit(
      summarize([item({ baseDiv: 6, expected: asking(2) })], atAsking), // cost 6, asks 2
      0.5,
    );
    expect(range?.high).toBeCloseTo(-4);
    expect(range?.low).toBeCloseTo(-5);
  });

  it("counts what the stock would go for now, not what was asked: both ends slide with it", () => {
    const line = summarize([item({ baseDiv: 1, expected: asking(10) })], () => 6);
    expect(line).toMatchObject({ asking: 10, askingNow: 6 });
    expect(projectedProfit(line, 0.5)).toEqual({ low: 2, high: 5 });
  });

  it("is absent while nothing unsold has a price", () => {
    expect(
      projectedProfit(summarize([item({ baseDiv: 1, soldDiv: 2 })], atAsking), 0.5),
    ).toBeUndefined();
  });
});
