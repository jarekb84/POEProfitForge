// The shelf's layout: cheap to dear, names in order, a full column going on beside itself, and what doesn't fit under it.
import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/batch";
import { CHAOS, DIVINE, type Money } from "@/domain/money";
import { type ShelfRow, shelfRows } from "./shelf";

const prices = new Map<string, Money>();
function item(name: string, amount: number, currency = DIVINE, itemClass = "Rings"): Item {
  prices.set(name, { amount, currency });
  const parsed = { name, itemClass, baseType: "Gold Ring" };
  return { id: name, base: parsed, result: parsed } as unknown as Item;
}
const rows = (items: Item[], tracks: number) =>
  shelfRows(items, tracks, (i) => prices.get(i.id) ?? { amount: 0, currency: DIVINE }).map(said);
const said = (r: ShelfRow) =>
  r.kind === "section"
    ? `# ${r.name}`
    : r.kind === "heads"
      ? r.heads.map((h) => `${h.label} ${h.currency === CHAOS ? "c" : "d"}/${h.span}`).join(" | ")
      : r.tiles.map((t) => t?.id ?? "·").join(" ");

describe("shelfRows", () => {
  it("lays a kind out cheap to dear, names in order, the fuller kind first", () => {
    const items = [
      item("Zeal", 12),
      item("Ash", 29),
      item("Dust", 15, CHAOS),
      item("Crown", 120),
      item("Fist", 12, DIVINE, "Gloves"),
    ];
    expect(rows(items, 5)).toEqual([
      "# Rings",
      "10–20 c/1 | 10–30 d/1 | 100 up d/1",
      "Dust Ash Crown",
      "· Zeal ·",
      "# Gloves",
      "10–30 d/1",
      "Fist",
    ]);
  });

  it("runs a full column on beside itself, read downwards", () => {
    const items = Array.from({ length: 12 }, (_, i) => item(String.fromCharCode(65 + i), 40));
    expect(rows(items, 4)).toEqual([
      "# Rings",
      "30–50 d/2",
      "A G",
      "B H",
      "C I",
      "D J",
      "E K",
      "F L",
    ]);
    // One column is all there is room for: longer, not lost.
    expect(rows(items, 1)).toHaveLength(14);
  });

  it("goes on under the line once the columns are used up, still cheap to dear", () => {
    const items = [item("A", 5), item("B", 15), item("C", 35), item("D", 60)];
    expect(rows(items, 3)).toEqual([
      "# Rings",
      "under 10 d/1 | 10–30 d/1 | 30–50 d/1",
      "A B C",
      "50–100 d/1",
      "D",
    ]);
  });
});
