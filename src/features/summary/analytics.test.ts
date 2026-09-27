import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import { costComposition, scoreBuckets } from "./analytics";
import { profitByScore, scoreHistogram } from "./distribution";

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
    expect(b[0]).toMatchObject({ items: 2, share: 0.4, sold: 1, avgSaleDivine: 1 });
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

describe("scoreHistogram", () => {
  it("counts every bucket from lowest to highest, empty ones too, split by outcome", () => {
    const bins = scoreHistogram([
      item({ grade: grade(120, "F1"), scrapped: { at: "" } }),
      item({ grade: grade(420, "G2"), sale: sale(3) }), // costless: 3 div profit
      item({ grade: grade(480, "G2") }),
      item({ grade: undefined }),
    ]);
    expect(bins.map((b) => b.floor)).toEqual([100, 200, 300, 400]);
    expect(bins.map((b) => b.items)).toEqual([1, 0, 0, 2]);
    expect(bins[0]?.byOutcome).toEqual({ profit: 0, loss: 1, unsold: 0 });
    expect(bins[3]?.byOutcome).toEqual({ profit: 1, loss: 0, unsold: 1 });
  });

  it("plots only results whose profit is settled", () => {
    const pts = profitByScore([
      item({ grade: grade(700, "G3"), sale: sale(2) }),
      item({ grade: grade(300, "F1") }),
    ]);
    expect(pts.map((p) => [p.score, p.profitDivine])).toEqual([[700, 2]]);
  });
});
