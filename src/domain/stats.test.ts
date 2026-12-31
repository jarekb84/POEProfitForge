// The middle of a list, and what one in ten passes.
import { describe, expect, it } from "vitest";
import { median, quantile } from "./stats";

describe("quantile", () => {
  it("is the middle value, or halfway between the two middle ones", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 10])).toBe(2.5);
    expect(median([])).toBeUndefined();
  });

  it("reads between two values when the share falls there", () => {
    expect(quantile([0, 10, 20, 30, 40, 50], 0.9)).toBeCloseTo(45);
    expect(quantile([7], 0.9)).toBe(7);
  });
});
