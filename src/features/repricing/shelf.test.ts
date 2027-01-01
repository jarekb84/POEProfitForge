// The shelf's layout: cheap to dear, names in order, about five items to a column, and what doesn't fit beside goes under.
import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/batch";
import { CHAOS, DIVINE, EXALTED, type Money } from "@/domain/money";
import { type Column, perLine, roomFor, shelfColumns, shelfRows } from "./shelf";

const prices = new Map<string, Money>();
let n = 0;
function item(amount: number, currency = DIVINE, name = `N${String(n++).padStart(3, "0")}`): Item {
  prices.set(name, { amount, currency });
  const parsed = { name, itemClass: "Rings", baseType: "Gold Ring" };
  return { id: name, base: parsed, result: parsed } as unknown as Item;
}
const columns = (items: Item[], room?: number) =>
  shelfColumns(items, (i) => prices.get(i.id) ?? { amount: 0, currency: DIVINE }, room);
const said = (c: Column) => `${c.label} ${c.currency === CHAOS ? "c" : "d"}: ${c.items.length}`;
const at = (...amounts: number[]) => amounts.map((a) => item(a));

describe("shelfColumns", () => {
  it("files a few items by price, chaos before divines, names in order", () => {
    const items = [item(12, DIVINE, "Zeal"), item(29, DIVINE, "Ash"), item(15, CHAOS), item(120)];
    const shelf = columns(items);
    expect(shelf.map(said)).toEqual(["10–20 c: 1", "10–30 d: 2", "100 up d: 1"]);
    expect(shelf[1]?.items.map((i) => i.id)).toEqual(["Ash", "Zeal"]);
  });

  it("holds five to a column, more only at one price", () => {
    // The rings for sale on 2027-01-01 after the first pass, when 50–100 held ten.
    const rings = [
      ...[item(1, EXALTED), item(4, CHAOS), item(8, CHAOS), item(50, CHAOS)],
      ...at(6, 7, 27, 29, 27, 27, 45, 45, 45, 45, 45, 45, 45, 35),
      ...at(65, 50, 80, 70, 60, 50, 70, 55, 60, 70, 125, 250, 200),
    ];
    expect(columns(rings).map(said)).toEqual([
      "any d: 1",
      "under 10 c: 2",
      "50 up c: 1",
      "under 10 d: 2",
      "10–30 d: 4",
      "30–45 d: 1",
      "45 d: 7",
      "50–65 d: 5",
      "65–100 d: 5",
      "100 up d: 3",
    ]);
  });

  it("lets columns grow once the shelf would be wider than a merchant tab", () => {
    const many = Array.from({ length: 90 }, (_, i) => item(1 + ((i * 37) % 240)));
    const shelf = columns(many);
    expect(shelf.length).toBeLessThanOrEqual(12);
    expect(shelf.length).toBeGreaterThan(8);
    expect(shelf.flatMap((c) => c.items)).toHaveLength(90);
  });

  it("joins the smallest neighbours first where there is less room, then lets columns grow", () => {
    const items = at(5, 12, 13, 35, 36, 45, 52, 53, 54, 61, 62, 63, 64, 65, 120);
    expect(columns(items).map(said)).toEqual([
      "under 10 d: 1",
      "10–30 d: 2",
      "30–50 d: 3",
      "50–62 d: 4",
      "62–100 d: 4",
      "100 up d: 1",
    ]);
    expect(columns(items, 5).map(said)[0]).toBe("under 30 d: 3");
    const three = columns(items, 3);
    expect(three).toHaveLength(3);
    expect(three.flatMap((c) => c.items)).toHaveLength(items.length);
    // Chaos and divines never share a column, however little room there is.
    expect(columns([item(5, CHAOS), item(5)], 1)).toHaveLength(2);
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
    expect(shelf.map(said)).toEqual(["50 · As–Fe d: 6", "50 · Ga–Kn d: 5"]);
  });
});

describe("shelfRows", () => {
  it("breaks into lines of one length, not a full one and a stray", () => {
    expect([perLine(12, 12), perLine(9, 8), perLine(10, 4), perLine(3, 8)]).toEqual([12, 5, 4, 3]);
    expect([14, 9, 8, 5].map(roomFor)).toEqual([12, 9, 8, 10]);
  });

  it("lays the columns side by side as far as they fit, then under, still cheap to dear", () => {
    const shelf = columns([item(5), item(15), item(16), item(35)]);
    const rows = shelfRows(shelf, 2).map((r) =>
      r.kind === "heads" ? r.heads.map((h) => h.label) : r.tiles.map((t) => t !== undefined),
    );
    expect(rows).toEqual([["under 10", "10–30"], [true, true], [false, true], ["30–50"], [true]]);
  });
});
