// The price toolbox lists each material once and converts at one snapshot's rates.
import { describe, expect, it } from "vitest";
import { CHAOS, DIVINE, EXALTED } from "@/domain/money";
import { amountIn, batchSections, FAVORITES, planQuantities, toolboxSections } from "./conversion";

const plan = (standard: string[], situational: string[] = []) => ({
  standard: standard.map((currency) => ({ currency, qty: 1 })),
  situational: situational.map((currency) => ({ currency, qty: 1 })),
});

describe("toolboxSections", () => {
  it("lists the anchors, the plan, the one-offs, then other variants, each material once", () => {
    const sections = toolboxSections(
      batchSections(
        plan(["Regal Orb", "Exalted Orb"], ["Greater Rune of Leadership"]),
        ["Divine Orb", "Preserved Rib"],
        [plan(["Regal Orb", "Essence of Ice"]), plan([], ["Preserved Rib"])],
      ),
      [],
    );
    expect(sections).toEqual([
      { title: "Currency", currencies: [DIVINE, EXALTED, CHAOS] },
      { title: "This variant", currencies: ["Regal Orb", "Greater Rune of Leadership"] },
      { title: "One-offs here", currencies: ["Preserved Rib"] },
      { title: "Other variants", currencies: ["Essence of Ice"] },
      { title: FAVORITES, currencies: [] },
    ]);
  });

  it("keeps the favorites whole, even what a section above already lists", () => {
    const sections = toolboxSections(batchSections(plan(["Regal Orb"]), [], []), [
      "Regal Orb",
      "Perfect Essence of the Mind",
    ]);
    expect(sections.at(-1)).toEqual({
      title: FAVORITES,
      currencies: ["Regal Orb", "Perfect Essence of the Mind"],
    });
  });
});

describe("amountIn", () => {
  // 1 div = 400 ex = 20 c.
  const rates = { [EXALTED]: 1 / 400, [CHAOS]: 1 / 20 };

  it("states a divine figure in each currency at the given rates", () => {
    expect(amountIn(0.05, EXALTED, rates)).toBeCloseTo(20);
    expect(amountIn(0.05, CHAOS, rates)).toBeCloseTo(1);
    expect(amountIn(0.05, DIVINE, rates)).toBe(0.05);
    expect(amountIn(0.05, "Orb of Nowhere", rates)).toBeUndefined();
  });
});

describe("planQuantities", () => {
  it("takes each material's quantity from the first plan listing it", () => {
    const own = {
      standard: [{ currency: "Regal Orb", qty: 2 }],
      situational: [{ currency: "Greater Exalted Orb", qty: 3 }],
    };
    const other = {
      standard: [
        { currency: "Regal Orb", qty: 5 },
        { currency: "Essence of Ice", qty: 1 },
      ],
      situational: [],
    };
    expect(planQuantities([own, other])).toEqual(
      new Map([
        ["Regal Orb", 2],
        ["Greater Exalted Orb", 3],
        ["Essence of Ice", 1],
      ]),
    );
  });
});
