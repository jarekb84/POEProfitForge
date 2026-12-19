// The inventory's filters offer only what the tab holds; scores filter by bucket, several at once.
import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/entities";
import type { GradeResult } from "@/domain/grade";
import { filterChoices, NO_FILTERS, onTab, passes } from "./inventoryFilters";

const grade = (score: number) => ({ score, label: "x" }) as GradeResult;
const sale = {
  price: { amount: 1, currency: "Divine Orb", divine: 1, snapshotId: "s" },
  soldAt: "",
};
const item = (o: Partial<Item>): Item =>
  ({ id: Math.random().toString(), craftId: "c1", variantId: "v1", batchId: "b1", ...o }) as Item;

describe("inventory filters", () => {
  const items = [
    item({ batchId: "b2", grade: grade(850) }),
    item({ batchId: "b2", grade: grade(320), sale }),
    item({ batchId: "b3", grade: grade(410), sale }),
    item({ craftId: "c2", variantId: "v9", batchId: "b9", sale }),
  ];
  const tab = (t: "unsold" | "sold") => items.filter((i) => onTab(t, i));

  it("offers only crafts and batches with an item on the tab", () => {
    const unsold = filterChoices(tab("unsold"), NO_FILTERS);
    expect([...unsold.crafts.keys()]).toEqual(["c1"]);
    expect([...unsold.batches]).toEqual([["b2", 1]]);
    const sold = filterChoices(tab("sold"), NO_FILTERS);
    expect([...sold.crafts.keys()]).toEqual(["c1", "c2"]);
    expect([...sold.batches.keys()]).toEqual(["b2", "b3", "b9"]);
  });

  it("narrows variants, batches and scores to the chosen craft", () => {
    const sold = filterChoices(tab("sold"), { ...NO_FILTERS, craft: "c2" });
    expect([...sold.crafts.keys()]).toEqual(["c1", "c2"]);
    expect([...sold.variants.keys()]).toEqual(["v9"]);
    expect([...sold.batches.keys()]).toEqual(["b9"]);
    expect(sold.scores.map((s) => s.label)).toEqual(["ungraded"]);
  });

  it("buckets scores by 100, best first, ungraded last", () => {
    const all = filterChoices(items, NO_FILTERS);
    expect(all.scores.map((s) => s.label)).toEqual(["800–899", "400–499", "300–399", "ungraded"]);
  });

  it("passes an item in any chosen score bucket", () => {
    const f = { ...NO_FILTERS, scores: ["800", "ungraded"] };
    expect(items.filter((i) => passes(i, f))).toEqual([items[0], items[3]]);
    expect(items.filter((i) => passes(i, NO_FILTERS))).toHaveLength(4);
  });
});
