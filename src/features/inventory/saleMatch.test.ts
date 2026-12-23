// Which item a sale on the trade site was: certain ones are applied unasked, so a wrong certainty would corrupt data.
import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/batch";
import { parseItemText } from "@/domain/item-text/parse";
import type { TradeSale } from "@/domain/item-text/trade-history";
import { CHAOS, DIVINE } from "@/domain/money";
import { planSales } from "./saleMatch";

/** Hours after the first of the month. */
const at = (h: number) => new Date(Date.UTC(2026, 11, 1) + h * 3_600_000).toISOString();
const frozen = (amount: number, currency = DIVINE) => ({
  amount,
  currency,
  divine: amount,
  snapshotId: "s",
});
const RARE =
  "Item Class: Rings\nRarity: Rare\nDire Whorl\nSapphire Ring\n--------\nItem Level: 82\n";

const ring = (id: string, over: Partial<Item> = {}): Item => ({
  id,
  batchId: "b",
  variantId: "v",
  craftId: "c",
  status: "crafted",
  base: parseItemText(RARE),
  acquiredAt: at(0),
  applications: [],
  createdAt: at(0),
  updatedAt: at(0),
  ...over,
});
const sold = (id: string, h: number, amount = 10, over: { exact?: true } = {}) =>
  ring(id, { sale: { price: frozen(amount), soldAt: at(h), ...over } });
const asking = (id: string, amount: number) =>
  ring(id, { expected: [{ price: frozen(amount), at: at(1) }] });
const sale = (h: number, amount = 10, currency = DIVINE): TradeSale => ({
  item: "Dire Whorl Sapphire Ring",
  price: { amount, currency },
  soldAt: at(h),
});

/** The plan by item id: "h" is the sale's hour. */
function plan(sales: TradeSale[], items: Item[]) {
  const p = planSales(sales, items);
  return {
    record: p.record.map((m) => m.item.id),
    retime: p.retime.map((m) => m.item.id),
    settled: p.settled,
    check: p.check.map((c) => c.options.map((o) => o.id)),
    untracked: p.untracked.length,
  };
}
const NONE = { record: [], retime: [], settled: 0, check: [], untracked: 0 };

describe("planSales", () => {
  it("records an unsold rare, and leaves what isn't tracked alone", () => {
    const other = { ...sale(5), item: "Pain Order Waystone (Tier 15)" };
    expect(plan([sale(5), other], [ring("a")])).toEqual({ ...NONE, record: ["a"], untracked: 1 });
  });

  it("corrects the time of the same sale within 12 hours, and asks past that", () => {
    expect(plan([sale(5)], [sold("a", 13)])).toEqual({ ...NONE, retime: ["a"] });
    expect(plan([sale(5)], [sold("a", 25)])).toEqual({ ...NONE, check: [["a"]] });
  });

  it("asks when the price differs: chaos typed for divines, or another item", () => {
    expect(plan([sale(5, 10, CHAOS)], [sold("a", 6)])).toEqual({ ...NONE, check: [["a"]] });
  });

  it("does nothing the second time the same page is pasted", () => {
    expect(plan([sale(5)], [sold("a", 5, 10, { exact: true })])).toEqual({ ...NONE, settled: 1 });
  });

  it("never moves a sale whose time is known: a later one of that name is another item", () => {
    const known = sold("a", 5, 10, { exact: true });
    expect(plan([sale(8)], [known])).toEqual({ ...NONE, untracked: 1 });
    expect(plan([sale(8)], [known, ring("b")])).toEqual({ ...NONE, record: ["b"] });
  });

  it("takes a name shared with an older sale for the one still unsold", () => {
    expect(plan([sale(100)], [sold("old", 5), ring("b")])).toEqual({ ...NONE, record: ["b"] });
  });

  it("pairs two sales of one name with the nearest recorded, each once", () => {
    const p = planSales([sale(5), sale(9)], [sold("late", 9.2), sold("early", 5.1)]);
    expect(p.retime.map((m) => [m.item.id, m.sale.soldAt])).toEqual([
      ["early", at(5)],
      ["late", at(9)],
    ]);
  });

  it("of two unsold with one name, takes the only one asking that price, else asks", () => {
    expect(plan([sale(5)], [asking("a", 3), asking("b", 10)])).toEqual({ ...NONE, record: ["b"] });
    expect(plan([sale(5)], [asking("a", 3), asking("b", 4)])).toEqual({
      ...NONE,
      check: [["a", "b"]],
    });
    // One of that name logged the next day at this price may be the sale itself: not certain.
    expect(plan([sale(5)], [asking("a", 10), sold("b", 25)]).record).toEqual([]);
  });

  it("asks about names many items share, scrapped ones, and ones added after the sale", () => {
    const magic = ring("m", {
      base: parseItemText(
        "Item Class: Belts\nRarity: Normal\nHeavy Belt\n--------\nItem Level: 80\n",
      ),
    });
    const belt = { ...sale(5), item: "Heavy Belt" };
    expect(plan([belt], [magic])).toEqual({ ...NONE, check: [["m"]] });
    expect(plan([sale(5)], [ring("a", { scrapped: { at: at(6) } })]).check).toEqual([["a"]]);
    expect(plan([sale(5)], [ring("a", { acquiredAt: at(7) })]).check).toEqual([["a"]]);
  });
});
