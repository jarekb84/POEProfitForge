// Which variant opens on the Variants tab, and the order by batches.
import { describe, expect, it } from "vitest";
import type { Batch } from "@/domain/batch";
import type { Variant } from "@/domain/craft";
import { byBatchCount, workingVariantId } from "./activity";

const batch = (variantId: string, day: number, stage: Batch["stage"] = "done"): Batch => ({
  id: `${variantId}-${day}`,
  craftId: "c",
  variantId,
  league: "L",
  number: day,
  stage,
  createdAt: new Date(Date.UTC(2026, 11, day)).toISOString(),
});
const variant = (id: string) => ({ id }) as Variant;

describe("workingVariantId", () => {
  it("is the variant of the newest open batch, however many others have", () => {
    const batches = [
      batch("rares", 1, "crafting"), // kept open for weeks
      batch("rings", 2),
      batch("rings", 3),
      batch("rings", 5, "crafting"),
      batch("cheap", 4),
    ];
    expect(workingVariantId(batches)).toBe("rings");
  });

  it("is nothing while every batch is closed", () => {
    expect(workingVariantId([batch("rings", 2)])).toBeUndefined();
  });
});

describe("byBatchCount", () => {
  it("puts the most batches first, the one used last on a tie, unused ones in place", () => {
    const rows = ["a", "b", "c", "d"].map(variant);
    const batches = [batch("c", 1), batch("c", 2), batch("b", 1), batch("d", 3)];
    expect(byBatchCount(rows, batches).map((v) => v.id)).toEqual(["c", "d", "b", "a"]);
  });
});
