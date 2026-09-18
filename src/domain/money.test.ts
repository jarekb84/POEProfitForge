import { describe, expect, it } from "vitest";
import {
  CHAOS,
  DIVINE,
  EXALTED,
  formatDivine,
  freeze,
  fromDivine,
  MissingRateError,
  type Rates,
  ratio,
  toDivine,
} from "./money";

// One exalt = 1/400 div, one chaos = 1/12 div. Deliberately unlike each other.
const RATES: Rates = { [EXALTED]: 1 / 400, [CHAOS]: 1 / 12, "Perfect Regal Orb": 0.1 };

describe("toDivine / freeze", () => {
  it("converts through the rate map and treats divine as 1", () => {
    expect(toDivine({ amount: 800, currency: EXALTED }, RATES)).toBeCloseTo(2);
    expect(toDivine({ amount: 24, currency: CHAOS }, RATES)).toBeCloseTo(2);
    expect(toDivine({ amount: 3.5, currency: DIVINE }, {})).toBe(3.5);
  });

  it("refuses unknown currencies instead of silently pricing them at zero", () => {
    expect(() => toDivine({ amount: 1, currency: "Mirror of Kalandra" }, RATES)).toThrow(
      MissingRateError,
    );
  });

  it("freezes the divine value with the snapshot that produced it", () => {
    const frozen = freeze({ amount: 400, currency: EXALTED }, RATES, "snap-1");
    expect(frozen).toEqual({ amount: 400, currency: EXALTED, divine: 1, snapshotId: "snap-1" });
    // Later rate changes never touch a frozen figure.
    const later: Rates = { [EXALTED]: 1 / 200 };
    expect(freeze({ amount: 400, currency: EXALTED }, later, "snap-2").divine).toBe(2);
    expect(frozen.divine).toBe(1);
  });

  it("round-trips fromDivine", () => {
    expect(fromDivine(0.5, EXALTED, RATES)).toBeCloseTo(200);
  });
});

describe("formatDivine", () => {
  it("shows divines at or above one divine", () => {
    expect(formatDivine(12.345, RATES)).toMatchObject({ text: "12.3", currency: DIVINE });
    expect(formatDivine(1.005, RATES)).toMatchObject({ text: "1.01", currency: DIVINE });
    expect(formatDivine(250.4, RATES)).toMatchObject({ text: "250", currency: DIVINE });
  });

  it("falls back to exalts below one divine so 0.01 div never appears", () => {
    expect(formatDivine(0.01, RATES)).toMatchObject({ text: "4", currency: EXALTED });
    expect(formatDivine(0.5, RATES)).toMatchObject({ text: "200", currency: EXALTED });
    expect(formatDivine(0.00125, RATES)).toMatchObject({ text: "0.5", currency: EXALTED });
  });

  it("keeps sign, and shows divines when no small-unit rate is known", () => {
    expect(formatDivine(-0.5, RATES)).toMatchObject({
      text: "-200",
      currency: EXALTED,
      negative: true,
    });
    expect(formatDivine(0.5, undefined)).toMatchObject({ text: "0.5", currency: DIVINE });
    expect(formatDivine(2, RATES, { signed: true }).text).toBe("+2");
    expect(formatDivine(0, RATES)).toMatchObject({ text: "0", currency: DIVINE });
  });

  it("honours an explicit small unit", () => {
    expect(formatDivine(0.5, RATES, { smallUnit: CHAOS })).toMatchObject({
      text: "6",
      currency: CHAOS,
    });
  });
});

describe("ratio", () => {
  it("is a multiple of cost, undefined when cost is zero", () => {
    expect(ratio(3, 1)).toBe(3);
    expect(ratio(1, 0)).toBeUndefined();
  });
});
