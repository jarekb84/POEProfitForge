import { describe, expect, it } from "vitest";
import { isOverridden, withMarket, withOverrides, withoutOverride } from "./overrides";

const ESSENCE = "Greater Essence of Opulence";

describe("manual overrides vs market refreshes", () => {
  it("an override survives a market refresh and the market value is kept alongside", () => {
    const market1 = withMarket(undefined, { "Exalted Orb": 0.006, [ESSENCE]: 0.47 });
    expect(market1.source).toBe("market");

    const typed = withOverrides(market1, { [ESSENCE]: 0.176 });
    expect(typed.rates[ESSENCE]).toBe(0.176);
    expect(typed.market?.[ESSENCE]).toBe(0.47);
    expect(typed.source).toBe("mixed");
    expect(isOverridden(typed, ESSENCE)).toBe(true);
    expect(isOverridden(typed, "Exalted Orb")).toBe(false);

    // The bug from the walkthrough: "Start crafting" refreshes the market and
    // must not silently put the essence back to 79 ex.
    const market2 = withMarket(typed, { "Exalted Orb": 0.0059, [ESSENCE]: 0.48 });
    expect(market2.rates[ESSENCE]).toBe(0.176);
    expect(market2.rates["Exalted Orb"]).toBe(0.0059);
    expect(market2.market?.[ESSENCE]).toBe(0.48);
    expect(market2.source).toBe("mixed");
  });

  it("reverting an override restores the latest market value, or removes the rate", () => {
    const snap = withOverrides(withMarket(undefined, { [ESSENCE]: 0.47 }), {
      [ESSENCE]: 0.176,
      "Omen of Whittling": 0.1,
    });
    const back = withoutOverride(snap, ESSENCE);
    expect(back.rates[ESSENCE]).toBe(0.47);
    expect(back.overrides).toEqual({ "Omen of Whittling": 0.1 });
    expect(back.source).toBe("mixed");

    const gone = withoutOverride(back, "Omen of Whittling");
    expect(gone.rates["Omen of Whittling"]).toBeUndefined();
    expect(gone.overrides).toBeUndefined();
    expect(gone.source).toBe("market");
  });

  it("is 'manual' when there was never a market fetch", () => {
    const s = withOverrides(undefined, { "Exalted Orb": 0.01 });
    expect(s).toMatchObject({
      source: "manual",
      market: undefined,
      rates: { "Exalted Orb": 0.01 },
    });
  });
});
