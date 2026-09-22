import { describe, expect, it } from "vitest";
import {
  DEFAULT_WEIGHTS,
  effectiveClassOf,
  tierFactor,
  tierFactorAt,
  withDefaults,
} from "./weights";

describe("effective class", () => {
  it("walks one step per tier band; filler and trash stay put", () => {
    expect(effectiveClassOf("premium", 1)).toBe("premium");
    expect(effectiveClassOf("premium", 2.5)).toBe("premium"); // bottom-roll T2
    expect(effectiveClassOf("premium", 3)).toBe("good");
    expect(effectiveClassOf("premium", 4.5)).toBe("good");
    expect(effectiveClassOf("premium", 5)).toBe("okay");
    expect(effectiveClassOf("good", 3)).toBe("okay");
    expect(effectiveClassOf("good", 7)).toBe("filler");
    expect(effectiveClassOf("good", undefined)).toBe("okay");
    expect(effectiveClassOf("filler", 1)).toBe("filler");
    expect(effectiveClassOf("trash", 1)).toBe("trash");
  });

  it("fills in defaults for weights stored before a field existed", () => {
    const w = withDefaults({ classPoints: { premium: 200 } as never });
    expect(w.classPoints).toEqual({ premium: 200, good: 30, filler: 10, trash: 0 });
    expect(w.relevantMultiplier).toEqual(DEFAULT_WEIGHTS.relevantMultiplier);
  });
});

describe("tierFactor", () => {
  it("is steep near the top, never reaches zero, and interpolates between tiers", () => {
    expect(tierFactor(1)).toBe(1);
    expect(tierFactor(2)).toBe(0.85);
    expect(tierFactor(3)).toBe(0.55);
    expect(tierFactor(4)).toBe(0.35);
    expect(tierFactor(5)).toBe(0.2);
    expect(tierFactor(9)).toBe(0.2);
    expect(tierFactor(undefined)).toBe(0.7);
    expect(tierFactorAt(2.5)).toBeCloseTo(0.7);
    expect(tierFactorAt(1.5)).toBeCloseTo(0.925);
    expect(tierFactorAt(undefined)).toBe(0.7);
  });
});
