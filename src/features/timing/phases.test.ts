// Time per phase from what was recorded: gaps over the idle line are breaks, groups read the median batch.
import { describe, expect, it } from "vitest";
import type { Batch, Item, MaterialApplication } from "@/domain/batch";
import { batchTime, IDLE_MS, timeOverall, timeRows, timeRowsByDay } from "./phases";

const T0 = Date.UTC(2026, 11, 17, 10);
const min = (m: number) => new Date(T0 + m * 60_000).toISOString();

const batch = (id: string, variantId = "v", over: Partial<Batch> = {}): Batch => ({
  id,
  craftId: "c",
  variantId,
  league: "L",
  number: 1,
  stage: "crafting",
  createdAt: min(0),
  ...over,
});
const apply = (at: string): MaterialApplication => ({
  id: at,
  currency: "Chaos Orb",
  qty: 1,
  divineEach: 0.01,
  snapshotId: "s",
  appliedAt: at,
});
function item(over: Partial<Item>): Item {
  return {
    id: Math.random().toString(),
    batchId: "b",
    variantId: "v",
    craftId: "c",
    status: "crafted",
    base: {} as Item["base"],
    acquiredAt: min(0),
    applications: [],
    createdAt: min(0),
    updatedAt: min(0),
    ...over,
  } as Item;
}
const price = (at: string) => ({
  price: { amount: 1, currency: "Divine Orb", divine: 1, snapshotId: "s" },
  at,
});

describe("batchTime", () => {
  // Bought at 2 and 5, crafting started at 6, crafted 8–12, priced at 15 and 18.
  const b = batch("b", "v", { craftingStartedAt: min(6) });
  const items = [
    item({ acquiredAt: min(2), applications: [apply(min(8))], resultCapturedAt: min(10) }),
    item({
      acquiredAt: min(5),
      applications: [apply(min(11))],
      resultCapturedAt: min(12),
      expected: [price(min(15))],
    }),
    item({ acquiredAt: min(5), expected: [price(min(18)), price(min(2000))] }),
  ];

  it("gives the time before each event to that event's phase", () => {
    const [row] = timeRows([batchTime(b, items)], (x) => x.id);
    expect(row?.typical).toEqual({
      acquire: 6 * 60_000,
      craft: 6 * 60_000,
      price: 6 * 60_000,
      total: 18 * 60_000,
    });
    // A reprice much later is selling, not the batch's pricing.
    expect(row?.total).toBe(18 * 60_000);
    expect(row?.perItem).toBe(6 * 60_000);
  });

  it("counts a gap over the idle line as a break: a reopen days later adds only its own minutes", () => {
    const later = 3 * 24 * 60;
    const more = [
      ...items,
      item({ acquiredAt: min(5), applications: [apply(min(later)), apply(min(later + 4))] }),
    ];
    const [row] = timeRows([batchTime(b, more)], (x) => x.id);
    expect(row?.typical.craft).toBe(10 * 60_000);
    expect(IDLE_MS).toBeLessThan(later * 60_000);
  });

  it("ends the crafting when pricing starts, so the first price counts from there", () => {
    const priced = batch("b", "v", { craftingStartedAt: min(6), pricingStartedAt: min(13) });
    const [row] = timeRows([batchTime(priced, items)], (x) => x.id);
    expect(row?.typical).toMatchObject({ craft: 7 * 60_000, price: 5 * 60_000 });
  });

  it("ignores a crafting start that came after crafting began (a reopen)", () => {
    const reopened = batch("b", "v", { craftingStartedAt: min(13) });
    const [row] = timeRows([batchTime(reopened, items)], (x) => x.id);
    // 12 → 13 would be buying; it is not counted at all.
    expect(row?.typical.acquire).toBe(5 * 60_000);
  });
});

describe("groups", () => {
  // Three batches of one variant: 10, 12 and 90 minutes of crafting.
  const one = (id: string, minutes: number) =>
    batchTime(batch(id), [
      item({ batchId: id, acquiredAt: min(0), applications: [apply(min(0))] }),
      ...Array.from({ length: minutes / 2 }, (_, i) =>
        item({ batchId: id, acquiredAt: min(0), applications: [apply(min(2 * (i + 1)))] }),
      ),
    ]);
  const times = [one("a", 10), one("b", 12), one("c", 90)];

  it("reads a typical batch as the median, so one odd batch doesn't move it", () => {
    const row = timeOverall(times);
    expect(row?.batches).toBe(3);
    expect(row?.typical.craft).toBe(12 * 60_000);
    expect(row?.total).toBe(112 * 60_000);
  });

  it("splits by the day the time was spent", () => {
    const rows = timeRowsByDay(times, (iso) => iso.slice(0, 10));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.batches).toBe(3);
  });
});
