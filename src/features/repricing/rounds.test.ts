// When to go over the prices: a round takes what is due about then, the last before bed what the night would bring, and roundings don't add up.
import { describe, expect, it } from "vitest";
import type { ExpectedPrice, Item } from "@/domain/batch";
import { CHAOS, DIVINE, EXALTED, type Money, type Rates, toDivine } from "@/domain/money";
import { type Day, nightAhead, toDay } from "./day";
import { LEAVE_MS, type Round, roundCounts, roundsAt, roundTimes, stockOf } from "./rounds";
import { DEFAULT_SCHEDULE, shareAt } from "./schedule";
import { slideOf } from "./slide";

const HOUR = 3_600_000;
const RATES: Rates = { [CHAOS]: 1 / 20, [EXALTED]: 1 / 400 };
const DAY: Day = { bed: 23 * 60, up: 9 * 60 };
/** Local time on 1 January 2027; 25 is one in the morning after. */
const clock = (hour: number) => new Date(2027, 0, 1).getTime() + hour * HOUR;
const hourOf = (t: number) => (t - clock(0)) / HOUR;

let n = 0;
/** First asked `first`, at hour `listed`; cut once since, if so. */
function item(first: number, listed: number, cut?: [number, number], o: Partial<Item> = {}): Item {
  const at = (amount: number, hour: number): ExpectedPrice => ({
    price: { amount, currency: DIVINE, divine: amount, snapshotId: "s" },
    at: new Date(clock(hour)).toISOString(),
  });
  return {
    id: `i${n++}`,
    batchId: "b",
    result: {},
    applications: [],
    expected: [at(first, listed), ...(cut ? [at(...cut)] : [])],
    ...o,
  } as unknown as Item;
}
const stock = (items: Item[]) => stockOf(items, slideOf(items, [], DEFAULT_SCHEDULE), RATES);
const times = (items: Item[], now: number, count = roundCounts(now, DAY).usual, start = false) =>
  roundTimes(stock(items), RATES, now, DAY, count, start);
const cutIn = (r: Round | undefined, i: Item) => r?.cuts.find((c) => c.item === i)?.to;

describe("the day", () => {
  it("knows the coming bedtime and morning, on either side of midnight", () => {
    const at = (now: number, day = DAY) => {
      const { bed, morning } = nightAhead(clock(now), day);
      return [hourOf(bed), hourOf(morning)];
    };
    expect(at(16)).toEqual([23, 33]);
    // Still up past bedtime: this is the last round there is.
    expect(at(24.5)).toEqual([24.5, 33]);
    // To bed at half past midnight.
    expect(at(16, { bed: 30, up: 9 * 60 })).toEqual([24.5, 33]);
  });

  it("reads a stored one whatever it holds", () => {
    expect(toDay({ bed: "x", up: 480 })).toEqual({ bed: 23 * 60, up: 480 });
    expect(toDay({ bed: 540, up: 540 })).toEqual(DAY);
  });
});

describe("when to reprice", () => {
  // As the shelf stood at 4:25 in the afternoon of 1 January: cut within the hour, or listed about noon.
  const golds = Array.from({ length: 6 }, () => item(50, 2.4, [45, 16]));
  const rings = [45, 65, 80, 70, 60, 50, 70, 55, 60, 70].map((d) => item(d, 12.2));
  const shelf = [...golds, ...rings];
  const NOW = clock(16 + 25 / 60);

  it("says about eight and before bed for an afternoon's stock, and takes most of it each time", () => {
    const at = times(shelf, NOW);
    expect(at).toHaveLength(3);
    expect(hourOf(at[0] ?? 0)).toBeGreaterThanOrEqual(18.5);
    expect(hourOf(at[0] ?? 0)).toBeLessThanOrEqual(21);
    expect(at.slice(1).map(hourOf)).toEqual([23, 33]);
    const [evening] = roundsAt(stock(shelf), at, RATES);
    expect(evening?.cuts.length).toBeGreaterThan(shelf.length / 2);
  });

  it("keeps to the time it said while nothing changes", () => {
    const [said] = times(shelf, NOW);
    for (let t = NOW; t < (said ?? 0); t += HOUR / 2) expect(times(shelf, t, 2)[0]).toBe(said);
  });

  it("takes along before bed what would be due in the small hours, and leaves the morning's", () => {
    // 50 asked 4 hours before bed first rounds to 45 at eight hours: three in the morning.
    const small = item(50, 19);
    const fresh = item(50, 22.5);
    const [bed] = roundsAt(stock([small, fresh]), [clock(23), clock(33)], RATES);
    expect(cutIn(bed, small)).toEqual({ amount: 45, currency: DIVINE });
    expect(cutIn(bed, fresh)).toBeUndefined();
  });

  it("leaves a price alone for two hours after it was set or kept", () => {
    const keptAt = (hour: number) =>
      item(50, -10, undefined, { priceKeptAt: new Date(clock(hour)).toISOString() });
    const [late, early] = [keptAt(14.5), keptAt(13.5)];
    const [round] = roundsAt(stock([late, early]), [clock(16), clock(20)], RATES);
    expect(cutIn(round, late)).toBeUndefined();
    expect(cutIn(round, early)).toBeDefined();
  });

  it("doesn't plan a round for a price or two, however many are asked for", () => {
    for (const r of roundsAt(stock(shelf), times(shelf, NOW, 4), RATES))
      expect(r.cuts.length).toBeGreaterThan(2);
  });

  it("starts now when asked to, with the others after it", () => {
    const at = times(shelf, NOW, 2, true);
    expect(at[0]).toBe(NOW);
    expect(at.slice(-2).map(hourOf)).toEqual([23, 33]);
    for (const [i, t] of at.slice(1).entries())
      expect(t - (at[i] ?? 0)).toBeGreaterThanOrEqual(LEAVE_MS);
    // Near bedtime, now is the last one.
    expect(times(shelf, clock(22), 1, true).map(hourOf)).toEqual([22, 33]);
  });

  it("offers as many as the day has room for", () => {
    expect(roundCounts(clock(9), DAY)).toEqual({ usual: 4, most: 4 });
    expect(roundCounts(NOW, DAY)).toEqual({ usual: 2, most: 4 });
    expect(roundCounts(clock(22), DAY)).toEqual({ usual: 1, most: 1 });
    expect(roundCounts(clock(25), DAY)).toEqual({ usual: 1, most: 1 });
  });
});

it("follows the schedule over three days of rounds: what is rounded off once isn't again", () => {
  for (const first of [225, 90, 50, 30, 15, 8]) {
    const it0 = item(first, 0);
    for (let hour = 4; hour <= 72; hour += 4) {
      const [round] = roundsAt(stock([it0]), [clock(hour), clock(hour + 4)], RATES);
      const cut = round?.cuts[0];
      if (!cut) continue;
      const price = (m: Money) => ({ ...m, divine: toDivine(m, RATES), snapshotId: "s" });
      it0.expected?.push({
        price: price(cut.to),
        at: new Date(clock(hour)).toISOString(),
        slid: { divine: cut.slid.divine, at: new Date(cut.slid.at).toISOString() },
      });
    }
    const pace = first >= 20 ? "slow" : "usual";
    const schedule = first * shareAt(DEFAULT_SCHEDULE.shares[pace], 74);
    const listed = it0.expected?.at(-1)?.price.divine ?? 0;
    expect(Math.abs(listed / schedule - 1)).toBeLessThan(0.1);
  }
});
