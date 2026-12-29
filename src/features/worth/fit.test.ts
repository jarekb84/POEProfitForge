import { describe, expect, it } from "vitest";
import { type FitSale, fitWeights, ordered, worsens } from "./fit";
import { weightHints } from "./suggestions";

const TRUE = new Map([
  ["mana", 20],
  ["regen", 0.8],
  ["cast", 5],
  ["dex", 0],
]);

/** Repeatable: no test hangs on a lucky draw. */
function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Rings from `batches` batches of 15, priced by `TRUE`: a price doubles every 60 points, give or take `noise`. */
function sold(batches: number, noise = 0.3, seed = 7): FitSale[] {
  const roll = dice(seed);
  return Array.from({ length: batches * 15 }, (_, i) => {
    const has = new Map([["mana", 4 + Math.floor(roll() * 7)]]);
    if (roll() < 0.4) has.set("regen", 40 + Math.floor(roll() * 25));
    if (roll() < 0.4) has.set("cast", 12 + Math.floor(roll() * 8));
    if (roll() < 0.4) has.set("dex", 15 + Math.floor(roll() * 15));
    const points = [...has].reduce((n, [ref, v]) => n + v * (TRUE.get(ref) ?? 0), 0);
    const batch = Math.floor(i / 15);
    // Each batch met another market: only its own rings compare.
    return {
      batchId: `b${batch}`,
      has,
      divine: 2 ** (points / 60 + batch + (roll() - 0.5) * noise),
    };
  });
}

const query = (sales: FitSale[], weights: Map<string, number>) => ({
  sales,
  elsewhere: [],
  weights,
  times: new Map([["mana", 1]]),
});

describe("weights fitted to own sales", () => {
  const off = new Map([...TRUE, ["regen", 0], ["dex", 3]]);

  it("finds the modifier nobody weighed and the one weighed for nothing", () => {
    const fit = fitWeights(query(sold(6), off));
    if (fit.is !== "better") throw new Error(fit.is);
    const to = new Map(fit.changes.map((c) => [c.ref, c.to]));
    expect(to.get("regen")).toBeGreaterThan(0.4);
    // The right way, not all of it: today's weights keep a say.
    expect(to.get("dex")).toBeLessThan(2.5);
    expect(fit.then).toBeGreaterThan(fit.now);
  });

  it("leaves weights alone that are right, and says nothing from a few sales", () => {
    expect(fitWeights(query(sold(6), TRUE)).is).toBe("fine");
    expect(fitWeights(query(sold(2), off))).toMatchObject({ is: "few", count: 30 });
  });

  it("finds nothing where prices have nothing to do with the modifiers", () => {
    const roll = dice(11);
    const luck = sold(6).map((s) => ({ ...s, divine: 2 ** (roll() * 6) }));
    expect(fitWeights(query(luck, off)).is).toBe("fine");
  });

  it("is refused when another league's sales speak against it", () => {
    const opposite = sold(3, 0.3, 5).map((s) => ({
      ...s,
      divine: 2 ** ((s.has.get("dex") ?? 0) - (s.has.get("regen") ?? 0) / 4),
    }));
    expect(fitWeights({ ...query(sold(6), off), elsewhere: opposite }).is).toBe("fine");
  });

  it("never lowers half of a pair: every sale here has it, so none says what lacking it costs", () => {
    const heavy = new Map([...TRUE, ["mana", 60]]);
    const fit = fitWeights(query(sold(6), heavy));
    expect(fit.is === "better" && fit.changes.some((c) => c.ref === "mana")).toBe(false);
  });
});

describe("a weight tried on own sales", () => {
  it("is turned down when it orders them worse", () => {
    const mine = query(sold(6), TRUE);
    expect(worsens(mine, [{ ref: "cast", from: 5, to: 0 }])).toBe(true);
    expect(worsens(mine, [{ ref: "cast", from: 5, to: 5.2 }])).toBe(false);
  });

  it("compares sales of one batch only", () => {
    const has = new Map<string, number>();
    const sale = (batchId: string, divine: number): FitSale => ({ batchId, divine, has });
    // The dearer batch scores lower: another market, not a wrong order.
    const scores = new Map([
      [1, 1],
      [2, 2],
      [10, 0],
    ]);
    const some = [sale("a", 1), sale("a", 2), sale("b", 10)];
    expect(ordered(some, (s) => scores.get(s.divine) ?? 0)).toBe(1);
  });
});

describe("what listings point to", () => {
  it("is tried on own sales first, and a lower weight needs some to back it", () => {
    const extra = new Map([
      ["cast", -5],
      ["dex", -3],
      ["rare", -1],
      ["new", 4],
    ]);
    const mine = query(sold(6), new Map([...TRUE, ["dex", 3], ["rare", 2], ["new", 0]]));
    const hints = weightHints(
      ([ref]) => ({
        times: 1,
        sigmas: 3,
        sure: true,
        count: 9,
        without: 9,
        extra: extra.get(ref ?? ""),
      }),
      { is: "fine", count: 90 },
      mine,
    );
    expect(hints.get("cast")?.from).toBe("refused");
    expect(hints.get("dex")).toMatchObject({ to: 0, from: "listings" });
    expect(hints.has("rare")).toBe(false); // none sold has it
    expect(hints.get("new")).toMatchObject({ to: 4, from: "listings", sales: 0 });
  });
});
