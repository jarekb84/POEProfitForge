// The shelf's layout: cheap to dear, names in order, no column past ten items, and what doesn't fit beside goes under.
import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/batch";
import { CHAOS, DIVINE, type Money } from "@/domain/money";
import { type Column, shelfColumns, shelfRows } from "./shelf";

const prices = new Map<string, Money>();
let n = 0;
function item(amount: number, currency = DIVINE, name = `N${String(n++).padStart(3, "0")}`): Item {
  prices.set(name, { amount, currency });
  const parsed = { name, itemClass: "Rings", baseType: "Gold Ring" };
  return { id: name, base: parsed, result: parsed } as unknown as Item;
}
const columns = (items: Item[]) =>
  shelfColumns(items, (i) => prices.get(i.id) ?? { amount: 0, currency: DIVINE });
const said = (c: Column) => `${c.label} ${c.currency === CHAOS ? "c" : "d"}: ${c.items.length}`;
const at = (...amounts: number[]) => amounts.map((a) => item(a));

describe("shelfColumns", () => {
  it("files a few items by price, chaos before divines, names in order", () => {
    const items = [item(12, DIVINE, "Zeal"), item(29, DIVINE, "Ash"), item(15, CHAOS), item(120)];
    const shelf = columns(items);
    expect(shelf.map(said)).toEqual(["10–20 c: 1", "10–30 d: 2", "100 up d: 1"]);
    expect(shelf[1]?.items.map((i) => i.id)).toEqual(["Ash", "Zeal"]);
  });

  it("cuts a crowded range about in half, at a round price", () => {
    // The rings for sale on 2027-01-01, when one column held nineteen.
    const rings = [
      ...[item(40, CHAOS), item(50, CHAOS)],
      ...at(4, 30, 30, 30, 35, 45, 50, 50, 50, 50, 50, 50, 50, 55, 55, 60, 60, 65, 70, 70, 70),
      ...at(80, 85, 90, 90, 125, 225, 250),
    ];
    expect(columns(rings).map(said)).toEqual([
      "20–50 c: 1",
      "50 up c: 1",
      "under 10 d: 1",
      "30–50 d: 5",
      "50–60 d: 9",
      "60–100 d: 10",
      "100 up d: 3",
    ]);
  });

  it("never puts more than ten in a column, whatever they ask", () => {
    const many = Array.from({ length: 90 }, (_, i) => item(1 + ((i * 37) % 240)));
    const shelf = columns(many);
    expect(Math.max(...shelf.map((c) => c.items.length))).toBeLessThanOrEqual(10);
    expect(shelf.flatMap((c) => c.items)).toHaveLength(90);
  });

  it("goes by name where more than ten ask the same", () => {
    const same = [
      "Ash",
      "Bane",
      "Core",
      "Dawn",
      "Edge",
      "Fell",
      "Gale",
      "Hate",
      "Ire",
      "Jade",
      "Knot",
    ];
    const shelf = columns(same.map((name) => item(50, DIVINE, name)));
    expect(shelf.map(said)).toEqual(["50–100 · As–Fe d: 6", "50–100 · Ga–Kn d: 5"]);
  });

  it("spreads a bunched shelf out to six columns, but doesn't pick a few items apart", () => {
    const bunched = at(31, 32, 33, 34, 35, 36, 37, 51, 52, 53, 54, 55, 56, 57, 58, 11, 12, 13);
    expect(columns(bunched).length).toBe(5);
    expect(Math.max(...columns(bunched).map((c) => c.items.length))).toBeLessThanOrEqual(5);
    expect(columns(at(31, 33, 35, 37, 39)).map(said)).toEqual(["30–50 d: 5"]);
  });
});

describe("shelfRows", () => {
  it("lays the columns side by side as far as they fit, then under, still cheap to dear", () => {
    const shelf = columns([item(5), item(15), item(16), item(35)]);
    const rows = shelfRows(shelf, 2).map((r) =>
      r.kind === "heads" ? r.heads.map((h) => h.label) : r.tiles.map((t) => t !== undefined),
    );
    expect(rows).toEqual([["under 10", "10–30"], [true, true], [false, true], ["30–50"], [true]]);
  });
});
