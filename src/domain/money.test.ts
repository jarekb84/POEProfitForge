import { describe, expect, it } from "vitest";
import {
  anchorsOf,
  CHAOS,
  CHAOS_BAND_DIVINE,
  columnAmountText,
  DIVINE,
  denominationFor,
  EXALTED,
  formatDivine,
  freeze,
  MissingRateError,
  perDivineEntry,
  type Rates,
  ratio,
  resolveRateEntries,
  toDivine,
  unitsPerDivine,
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
});

describe("denominationFor", () => {
  // League start: 1 div = 80 ex = 8 chaos.
  const START: Rates = { [EXALTED]: 1 / 80, [CHAOS]: 1 / 8 };
  const ex = (n: number, r: Rates) => n * (r[EXALTED] as number);

  it("states divines from one divine up, chaos in the middle band, exalts below", () => {
    expect(denominationFor(1, RATES)).toBe(DIVINE);
    expect(denominationFor(0.99, RATES)).toBe(CHAOS);
    expect(denominationFor(CHAOS_BAND_DIVINE, RATES)).toBe(CHAOS);
    expect(denominationFor(CHAOS_BAND_DIVINE - 1e-9, RATES)).toBe(EXALTED);
    expect(denominationFor(-0.5, RATES)).toBe(CHAOS);
  });

  it("uses ratios of a divine, so the bands hold at league-start rates too", () => {
    expect(denominationFor(ex(12, START), START)).toBe(EXALTED);
    expect(denominationFor(ex(30, START), START)).toBe(CHAOS);
  });

  it("shows zero in exalts", () => {
    expect(denominationFor(0, RATES)).toBe(EXALTED);
    expect(formatDivine(0, RATES)).toMatchObject({ text: "0", currency: EXALTED });
  });

  it("falls through when a band's currency has no rate", () => {
    const noChaos: Rates = { [EXALTED]: 1 / 400 };
    expect(denominationFor(0.5, noChaos)).toBe(EXALTED);
    const noEx: Rates = { [CHAOS]: 1 / 12 };
    expect(denominationFor(0.01, noEx)).toBe(CHAOS);
    expect(denominationFor(0.5, undefined)).toBe(DIVINE);
    expect(denominationFor(0, undefined)).toBe(DIVINE);
  });

  it("lets a caller force the sub-divine unit", () => {
    expect(denominationFor(0.5, RATES, EXALTED)).toBe(EXALTED);
    expect(denominationFor(0.01, RATES, CHAOS)).toBe(CHAOS);
    expect(denominationFor(2, RATES, CHAOS)).toBe(DIVINE);
  });
});

describe("formatDivine", () => {
  it("shows divines at or above one divine, whole numbers without decimals", () => {
    expect(formatDivine(12.345, RATES)).toMatchObject({ text: "12.3", currency: DIVINE });
    expect(formatDivine(1.005, RATES)).toMatchObject({ text: "1.01", currency: DIVINE });
    expect(formatDivine(250.4, RATES)).toMatchObject({ text: "250", currency: DIVINE });
    expect(formatDivine(2, RATES)).toMatchObject({ text: "2", currency: DIVINE });
  });

  it("uses chaos in the middle band and exalts below it, so 0.01 div never appears", () => {
    expect(formatDivine(0.01, RATES)).toMatchObject({ text: "4", currency: EXALTED });
    expect(formatDivine(0.5, RATES)).toMatchObject({ text: "6", currency: CHAOS });
    expect(formatDivine(0.00125, RATES)).toMatchObject({ text: "0.5", currency: EXALTED });
  });

  it("keeps sign, and shows divines when no small-unit rate is known", () => {
    expect(formatDivine(-0.5, RATES)).toMatchObject({
      text: "-6",
      currency: CHAOS,
      negative: true,
    });
    expect(formatDivine(0.5, undefined)).toMatchObject({ text: "0.5", currency: DIVINE });
    expect(formatDivine(2, RATES, { signed: true }).text).toBe("+2");
  });

  it("rounds to fewer decimals when asked, and never shows a minus on zero", () => {
    expect(formatDivine(48.42, RATES, { maxDecimals: 0 }).text).toBe("48");
    expect(formatDivine(1.35, RATES, { maxDecimals: 1 }).text).toBe("1.4");
    expect(formatDivine(-0.4, RATES, { currency: DIVINE, maxDecimals: 0 }).text).toBe("0");
  });

  it("honours an explicit small unit or a forced currency", () => {
    expect(formatDivine(0.5, RATES, { smallUnit: EXALTED })).toMatchObject({
      text: "200",
      currency: EXALTED,
    });
    expect(formatDivine(0.01, RATES, { currency: CHAOS })).toMatchObject({
      text: "0.1",
      currency: CHAOS,
    });
  });

  it("round-trips a price through the display path without drift", () => {
    // A material priced at 2.1 c reads as 2.1 c again from its divine rate.
    const rates: Rates = { [CHAOS]: 1 / 8, "Perfect Essence of the Mind": 2.1 * (1 / 8) };
    expect(formatDivine(rates["Perfect Essence of the Mind"] as number, rates)).toMatchObject({
      text: "2.1",
      currency: CHAOS,
    });
    // 3 × 79 ex reads as exalts, not "0.5 div".
    expect(formatDivine(3 * 79 * (1 / 400), { [EXALTED]: 1 / 400 })).toMatchObject({
      text: "237",
      currency: EXALTED,
    });
  });
});

describe("anchors", () => {
  it("derives exalts per chaos from the two per-divine rates", () => {
    expect(anchorsOf(RATES)).toEqual({ exPerDiv: 400, chaosPerDiv: 12, exPerChaos: 400 / 12 });
  });

  it("is absent when either rate is missing", () => {
    expect(anchorsOf({ [EXALTED]: 1 / 400 })).toEqual({
      exPerDiv: 400,
      chaosPerDiv: undefined,
      exPerChaos: undefined,
    });
    expect(anchorsOf(undefined).exPerChaos).toBeUndefined();
  });

  it("maps '1 div = 480 ex' to ex = 1/480 and prices materials through it", () => {
    const { rates } = resolveRateEntries(
      [
        perDivineEntry(EXALTED, 480),
        { currency: "Perfect Regal Orb", value: { amount: 22, currency: EXALTED } },
      ],
      RATES,
    );
    expect(rates[EXALTED]).toBeCloseTo(1 / 480);
    expect(rates["Perfect Regal Orb"]).toBeCloseTo(22 / 480);
    expect(rates[CHAOS]).toBeUndefined(); // untouched rows do not commit
    expect(unitsPerDivine(rates, EXALTED)).toBeCloseTo(480);
  });

  it("treats a blank or zero anchor as not typed", () => {
    const { rates } = resolveRateEntries([perDivineEntry(EXALTED, 0)], RATES);
    expect(rates).toEqual({});
  });
});

describe("ratio", () => {
  it("is a multiple of cost, undefined when cost is zero", () => {
    expect(ratio(3, 1)).toBe(3);
    expect(ratio(1, 0)).toBeUndefined();
  });
});

describe("resolveRateEntries", () => {
  it("reads '0.1 div' as 0.1 div each — never as 'units per divine'", () => {
    const { rates, missing } = resolveRateEntries(
      [{ currency: "Omen of Whittling", value: { amount: 0.1, currency: DIVINE } }],
      RATES,
    );
    expect(rates["Omen of Whittling"]).toBeCloseTo(0.1);
    expect(missing).toEqual([]);
  });

  it("resolves amounts in other currencies through the rates, preferring ones typed alongside", () => {
    const { rates } = resolveRateEntries(
      [
        { currency: EXALTED, value: { amount: 0.01, currency: DIVINE } },
        { currency: "Omen of Whittling", value: { amount: 6, currency: EXALTED } },
        { currency: "Perfect Regal Orb", value: { amount: 2, currency: CHAOS } },
      ],
      RATES,
    );
    expect(rates[EXALTED]).toBe(0.01);
    expect(rates["Omen of Whittling"]).toBeCloseTo(0.06); // 6 × the *new* exalt rate
    expect(rates["Perfect Regal Orb"]).toBeCloseTo(2 / 12);
  });

  it("skips blanks and self-references and reports unknown reference currencies", () => {
    const { rates, missing } = resolveRateEntries(
      [
        { currency: CHAOS, value: { amount: 0, currency: DIVINE } },
        { currency: EXALTED, value: { amount: 3, currency: EXALTED } },
        { currency: "Omen of Whittling", value: { amount: 3, currency: "Mirror of Kalandra" } },
      ],
      RATES,
    );
    expect(rates).toEqual({});
    expect(missing).toEqual([EXALTED, "Omen of Whittling"]);
  });
});

describe("columnAmountText", () => {
  it("keeps at most two decimals, fewer as the number grows", () => {
    expect(columnAmountText(0.0733)).toBe("0.07");
    expect(columnAmountText(0.158)).toBe("0.16");
    expect(columnAmountText(4)).toBe("4");
    expect(columnAmountText(0.2)).toBe("0.2");
    expect(columnAmountText(12.345)).toBe("12.3");
    expect(columnAmountText(156.25)).toBe("156");
    expect(columnAmountText(1234)).toBe("1,234");
  });

  it("never shows something worth anything as nothing", () => {
    // An exalt in divines at 1 div = 165 ex.
    expect(columnAmountText(0.00607)).toBe("0.01");
    expect(columnAmountText(0.0004)).toBe("0.01");
    expect(columnAmountText(0)).toBe("0");
    expect(columnAmountText(-0.003)).toBe("-0.01");
  });
});
