import { describe, expect, it } from "vitest";
import type { Batch, Item } from "@/domain/entities";
import type { ParsedItem } from "@/domain/item-text/types";
import {
  craftStatsByLeague,
  itemsByLeague,
  itemsInBatches,
  leaguesByRecency,
  shortLeagueName,
} from "./league";

function batch(id: string, league: string, craftId: string, createdAt: string): Batch {
  return { id, craftId, variantId: "v", league, number: 1, stage: "done", createdAt };
}

const base = { name: "x", rarity: "Rare", modifiers: [], warnings: [] } as unknown as ParsedItem;

function item(id: string, batchId: string, craftId: string, cost: number, sale?: number): Item {
  const it: Item = {
    id,
    batchId,
    variantId: "v",
    craftId,
    status: sale === undefined ? "crafted" : "sold",
    base,
    basePrice: { amount: cost, currency: "Divine Orb", divine: cost, snapshotId: "s" },
    acquiredAt: "2026-09-01T00:00:00Z",
    applications: [],
    createdAt: "",
    updatedAt: "",
  };
  if (sale !== undefined) {
    it.sale = {
      price: { amount: sale, currency: "Divine Orb", divine: sale, snapshotId: "s" },
      soldAt: "2026-09-02T00:00:00Z",
    };
  }
  return it;
}

const FR = "Forbidden Rites";
const ROA = "Runes of Aldur";
const batches = [
  batch("old1", ROA, "boots", "2026-06-01T00:00:00Z"),
  batch("new1", FR, "boots", "2026-09-10T00:00:00Z"),
  batch("new2", FR, "rings", "2026-09-12T00:00:00Z"),
];
const items = [
  item("i1", "old1", "boots", 1, 3), // +2 in Runes of Aldur divines
  item("i2", "new1", "boots", 2, 1), // −1 in Forbidden Rites divines
  item("i3", "new2", "rings", 1), // unsold
  item("orphan", "gone", "rings", 5, 50), // batch deleted; never counted anywhere
];

describe("league grouping", () => {
  it("orders leagues by their newest batch", () => {
    expect(leaguesByRecency(batches)).toEqual([FR, ROA]);
    expect(leaguesByRecency([])).toEqual([]);
  });

  it("yields one group per league and never a total across them", () => {
    const groups = itemsByLeague(items, batches);
    expect([...groups.keys()]).toEqual([FR, ROA]);
    expect(groups.get(FR)?.map((i) => i.id)).toEqual(["i2", "i3"]);
    expect(groups.get(ROA)?.map((i) => i.id)).toEqual(["i1"]);
    // Nothing combines the −1 and the +2: the caller only ever sees them apart.
    const all = [...groups.values()].flat();
    expect(all.map((i) => i.id)).not.toContain("orphan");
    expect(
      itemsInBatches(
        items,
        batches.filter((b) => b.league === ROA),
      ),
    ).toHaveLength(1);
  });

  it("gives a craft stats only in leagues where it has a batch — absent, not zero", () => {
    const stats = craftStatsByLeague(batches, items);
    expect(stats.get(FR)?.get("boots")?.profit).toBe(-1);
    expect(stats.get(FR)?.get("rings")).toMatchObject({ items: 1, unsold: 1, profit: -1 });
    expect(stats.get(ROA)?.get("boots")?.profit).toBe(2);
    // Rings were never tried in Runes of Aldur: no line at all.
    expect(stats.get(ROA)?.has("rings")).toBe(false);
    // A batch with no items yet still marks the craft as tried (a zero line, not absence).
    const withEmpty = craftStatsByLeague(
      [...batches, batch("e", ROA, "rings", "2026-06-02")],
      items,
    );
    expect(withEmpty.get(ROA)?.get("rings")).toMatchObject({ items: 0 });
  });

  it("shortens league names for the rail", () => {
    expect(shortLeagueName("Forbidden Rites")).toBe("FR");
    expect(shortLeagueName("Runes of Aldur")).toBe("RA");
    expect(shortLeagueName("Hardcore Forbidden Rites")).toBe("HFR");
    expect(shortLeagueName("Standard")).toBe("Sta");
  });
});
