// What recent crafting used: the windows, the biggest batch, a crafting day, and groups.
import { describe, expect, it } from "vitest";
import type { Item, MaterialApplication } from "@/domain/entities";
import { materialUse } from "./usage";

const NOW = Date.UTC(2026, 11, 17, 12);
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

let n = 0;
function apply(
  currency: string,
  qty: number,
  hours: number,
  divineEach = 0.01,
): MaterialApplication {
  n++;
  return { id: `a${n}`, currency, qty, divineEach, snapshotId: "s", appliedAt: hoursAgo(hours) };
}
function item(batchId: string, applications: MaterialApplication[], craftId = "c"): Item {
  n++;
  return {
    id: `i${n}`,
    batchId,
    variantId: `v-${craftId}`,
    craftId,
    status: "crafted",
    base: {} as Item["base"],
    acquiredAt: hoursAgo(200),
    applications,
    createdAt: hoursAgo(200),
    updatedAt: hoursAgo(0),
  };
}

const GREATER = "Greater Exalted Orb";
const REGAL = "Perfect Regal Orb";

describe("materialUse", () => {
  it("counts each window from each application's own time, the week the longest", () => {
    const items = [
      item("b1", [apply(GREATER, 2, 2), apply(GREATER, 3, 30)]),
      item("b1", [apply(GREATER, 4, 100), apply(GREATER, 9, 200)]), // 200h: past the week
    ];
    const [all] = materialUse(items, "all", NOW);
    expect(all?.uses[0]?.qty).toEqual({ 1: 2, 3: 5, 7: 9 });
    // Ever: the old 9 counts, but only toward the all-time figure.
    expect(all?.uses[0]?.total).toBe(18);
  });

  it("knows the biggest batch and a crafting day's worth", () => {
    const items = [
      // Batch 1, today: 40 in all over two items. Batch 2, three days ago: 25.
      item("b1", [apply(GREATER, 20, 1)]),
      item("b1", [apply(GREATER, 20, 2)]),
      item("b2", [apply(GREATER, 25, 72)]),
    ];
    const use = materialUse(items, "all", NOW)[0]?.uses[0];
    expect(use?.batch).toBe(40);
    expect(use?.days).toBe(2);
    expect(use?.day).toBe(32.5);
  });

  it("splits by craft, most recently active first, the most used over three days first", () => {
    const items = [
      // Regal: 1 in three days but 6 in the week; greater: 2 in three days.
      item("b1", [apply(GREATER, 2, 50), apply(REGAL, 1, 50), apply(REGAL, 5, 120)], "rings"),
      item("b2", [apply(GREATER, 10, 1)], "staves"),
    ];
    const groups = materialUse(items, "craft", NOW);
    expect(groups.map((g) => g.key)).toEqual(["staves", "rings"]);
    expect(groups[1]?.uses.map((u) => u.currency)).toEqual([GREATER, REGAL]);
  });

  it("leaves out groups, and materials, with nothing this week", () => {
    expect(materialUse([item("old", [apply(GREATER, 5, 400)])], "batch", NOW)).toEqual([]);
    const mixed = item("b", [apply(GREATER, 1, 2), apply(REGAL, 3, 400)]);
    expect(materialUse([mixed], "all", NOW)[0]?.uses.map((u) => u.currency)).toEqual([GREATER]);
  });
});
