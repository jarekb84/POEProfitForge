import { describe, expect, it } from "vitest";
import type { Craft, Item } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import { costComposition, gradeBuckets, saleVsTier } from "./analytics";

const parsed = parseItemText(
  "Item Class: Rings\nRarity: Rare\nX\nTopaz Ring\n--------\nItem Level: 80\n--------\n+1 to maximum Life\n",
);
const grade = (score: number, label: string, suggestedTierId?: string) => ({
  score,
  label,
  counts: { premium: 0, good: 1, okay: 0, filler: 0, trash: 0 },
  relevantCount: 1,
  premiumSynergy: 1,
  relevantMultiplier: 0.8,
  matches: [],
  missed: [],
  tierCounts: {},
  extraCount: 0,
  suggestedTierId,
  rulesVersion: "v",
  gradedAt: "",
});
const item = (o: Partial<Item>): Item => ({
  id: Math.random().toString(),
  batchId: "b",
  variantId: "v",
  craftId: "c",
  status: "crafted",
  base: parsed,
  result: parsed,
  acquiredAt: "",
  applications: [],
  createdAt: "",
  updatedAt: "",
  ...o,
});
const sale = (divine: number) => ({
  price: { amount: divine, currency: "Divine Orb", divine, snapshotId: "s" },
  soldAt: "",
});

describe("gradeBuckets", () => {
  it("groups sold results by grade label with average realized price", () => {
    const b = gradeBuckets([
      item({ grade: grade(3, "P1 G2"), sale: sale(10) }),
      item({ grade: grade(3.5, "P1 G2"), sale: sale(6) }),
      item({ grade: grade(1, "G1"), sale: sale(1) }),
      item({ grade: grade(1, "G1") }),
      item({ grade: undefined }),
    ]);
    expect(b.map((x) => x.label)).toEqual(["P1 G2", "G1", "ungraded"]);
    expect(b[0]).toMatchObject({ items: 2, sold: 2, avgSaleDivine: 8 });
    expect(b[1]).toMatchObject({ items: 2, sold: 1, avgSaleDivine: 1 });
    expect(b[2]?.avgSaleDivine).toBeUndefined();
  });
});

describe("saleVsTier", () => {
  const craft = {
    outcomeTiers: [
      {
        id: "t",
        name: "t",
        observed: {
          price: { amount: 4, currency: "Divine Orb", divine: 4, snapshotId: "s" },
          at: "",
        },
      },
    ],
  } as unknown as Craft;
  it("is the sale as a ratio of the suggested tier's observed price", () => {
    expect(saleVsTier(item({ grade: grade(2, "2 good", "t"), sale: sale(6) }), craft)).toBeCloseTo(
      1.5,
    );
    expect(saleVsTier(item({ grade: grade(2, "2 good"), sale: sale(6) }), craft)).toBeUndefined();
    expect(saleVsTier(item({ grade: grade(2, "2 good", "t") }), craft)).toBeUndefined();
  });
});

describe("costComposition", () => {
  it("splits cost between bases and materials", () => {
    const c = costComposition([
      item({
        basePrice: { amount: 1, currency: "Divine Orb", divine: 1, snapshotId: "s" },
        applications: [
          {
            id: "a",
            currency: "Exalted Orb",
            qty: 3,
            divineEach: 1,
            snapshotId: "s",
            appliedAt: "",
          },
        ],
      }),
    ]);
    expect(c).toEqual({ base: 1, materials: 3, baseShare: 0.25 });
  });
});
