import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import { costComposition, scoreBuckets } from "./analytics";

const parsed = parseItemText(
  "Item Class: Rings\nRarity: Rare\nX\nTopaz Ring\n--------\nItem Level: 80\n--------\n+1 to maximum Life\n",
);
const grade = (score: number, label: string) => ({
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

describe("scoreBuckets", () => {
  it("groups results by score in buckets of 100, best first, ungraded last", () => {
    const b = scoreBuckets([
      item({ grade: grade(812, "P1 G2"), sale: sale(10) }),
      item({ grade: grade(899, "G3 F1"), sale: sale(6) }),
      item({ grade: grade(1040, "P2 G2"), sale: sale(1) }),
      item({ grade: grade(1000, "P2") }),
      item({ grade: undefined }),
      item({ grade: grade(500, "F1"), result: undefined }), // base only: not a result
    ]);
    expect(b.map((x) => x.label)).toEqual(["1000–1099", "800–899", "ungraded"]);
    expect(b[0]).toMatchObject({ items: 2, sold: 1, avgSaleDivine: 1 });
    expect(b[1]).toMatchObject({ items: 2, sold: 2, avgSaleDivine: 8 });
    expect(b[2]?.avgSaleDivine).toBeUndefined();
  });

  it("puts a negative score in the bucket below zero", () => {
    expect(scoreBuckets([item({ grade: grade(-20, "T1") })])[0]?.label).toBe("-100–-1");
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
