import { describe, expect, it } from "vitest";
import type { Variant } from "@/domain/entities";
import { projectVariantCost } from "./projectedCost";

const variant: Variant = {
  id: "v",
  craftId: "c",
  name: "v",
  baseLinks: [],
  standard: [
    { currency: "Perfect Regal Orb", qty: 1 },
    { currency: "Greater Exalted Orb", qty: 3 },
  ],
  situational: [{ currency: "Omen of Whittling", qty: 1 }],
  baseEstimate: { amount: 40, currency: "Exalted Orb" },
  createdAt: "",
  updatedAt: "",
  archived: false,
};

describe("projectVariantCost", () => {
  it("prices the plan at current rates and reports each material's share", () => {
    const p = projectVariantCost(variant, {
      "Perfect Regal Orb": 0.1,
      "Greater Exalted Orb": 0.02,
      "Exalted Orb": 1 / 400,
    });
    expect(p.materialsDivine).toBeCloseTo(0.16);
    expect(p.baseDivine).toBeCloseTo(0.1);
    expect(p.totalDivine).toBeCloseTo(0.26);
    expect(p.materials[0]?.share).toBeCloseTo(0.1 / 0.26);
    expect(p.missing).toEqual([]);
  });

  it("names materials it cannot price instead of pricing them at zero silently", () => {
    const p = projectVariantCost(variant, { "Exalted Orb": 1 / 400 });
    expect(p.missing).toEqual(["Perfect Regal Orb", "Greater Exalted Orb"]);
    expect(p.materials[0]?.divine).toBeUndefined();
  });
});
