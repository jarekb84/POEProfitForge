import { describe, expect, it } from "vitest";
import type { MaterialApplication } from "@/domain/entities";
import { materialSlots } from "./materialSlots";

const variant = {
  standard: [
    { currency: "Regal Orb", qty: 1 },
    { currency: "Exalted Orb", qty: 3 },
  ],
  situational: [
    { currency: "Armourer's Scrap", qty: 5 },
    { currency: "Omen of Whittling", qty: 1 },
  ],
};
let n = 0;
const app = (currency: string, qty: number, divineEach = 0.01): MaterialApplication => ({
  id: String(n++),
  currency,
  qty,
  divineEach,
  snapshotId: "s",
  appliedAt: "",
});

describe("materialSlots", () => {
  it("keeps every slot where it is as materials are applied", () => {
    const order = (apps: MaterialApplication[]) =>
      materialSlots(variant, apps).map((s) => s.currency);
    const before = order([]);
    expect(before).toEqual(["Regal Orb", "Exalted Orb", "Armourer's Scrap", "Omen of Whittling"]);
    // Applying the last one first does not move it to the front.
    expect(order([app("Omen of Whittling", 1), app("Regal Orb", 1)])).toEqual(before);
  });

  it("totals what was applied per material and clicks each by its planned qty", () => {
    const slots = materialSlots(variant, [
      app("Armourer's Scrap", 5, 0.001),
      app("Armourer's Scrap", 4, 0.002),
      app("Exalted Orb", 3),
    ]);
    const scrap = slots.find((s) => s.currency === "Armourer's Scrap");
    expect(scrap).toMatchObject({ step: 5, qty: 9, kind: "situational" });
    expect(scrap?.divine).toBeCloseTo(0.013);
    expect(slots.find((s) => s.currency === "Regal Orb")).toMatchObject({ step: 1, qty: 0 });
    // A standard material clicks by its plan qty too, the same as "apply plan" gives each item.
    expect(slots.find((s) => s.currency === "Exalted Orb")).toMatchObject({ step: 3, qty: 3 });
  });

  it("lists a material applied outside the plan after the plan's own", () => {
    const slots = materialSlots(variant, [app("Chaos Orb", 2)]);
    expect(slots.at(-1)).toMatchObject({ currency: "Chaos Orb", qty: 2, kind: "other" });
  });
});
