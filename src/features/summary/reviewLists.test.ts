// What the second look opens on: the last day's, and what is still true now.
import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/entities";
import type { PriceSlip } from "@/features/items/priceCheck";
import { reviewLists } from "./reviewLists";
import type { SpeedFlag } from "./saleSpeed";

const NOW = Date.UTC(2026, 11, 17, 12);
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();
const item = (id: string) => ({ id }) as Item;
const slip = (at: string, sold: boolean) => ({ point: { at, sold } }) as PriceSlip;
const flag = (kind: SpeedFlag["kind"], at: string, days = 0) =>
  ({ kind, at, days, sales: 0 }) as SpeedFlag;

describe("reviewLists", () => {
  it("keeps a price that still looks wrong among the recent, however old; a sold one for a day", () => {
    const items = ["asking", "soldToday", "soldLastWeek"].map(item);
    const slips = new Map([
      ["asking", slip(hoursAgo(100), false)],
      ["soldToday", slip(hoursAgo(3), true)],
      ["soldLastWeek", slip(hoursAgo(150), true)],
    ]);
    const { priced } = reviewLists(items, new Map(), slips, NOW);
    expect(priced.all.map((i) => i.id)).toEqual(["soldToday", "asking", "soldLastWeek"]);
    expect(priced.recent.map((i) => i.id)).toEqual(["soldToday", "asking"]);
    expect(priced.latest).toBe(hoursAgo(3));
  });

  it("lists an item under every kind it is flagged for", () => {
    const speed = new Map([["x", flag("quick", hoursAgo(1))]]);
    const slips = new Map([["x", slip(hoursAgo(1), true)]]);
    const lists = reviewLists([item("x")], speed, slips, NOW);
    expect(lists.quick.all).toHaveLength(1);
    expect(lists.priced.all).toHaveLength(1);
  });

  it("puts the longest-waiting stale stock first, all of it recent", () => {
    const speed = new Map([
      ["a", flag("stale", hoursAgo(200), 2)],
      ["b", flag("stale", hoursAgo(300), 5)],
    ]);
    const { stale } = reviewLists([item("a"), item("b")], speed, new Map(), NOW);
    expect(stale.recent.map((i) => i.id)).toEqual(["b", "a"]);
  });
});
