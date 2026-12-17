import { describe, expect, it } from "vitest";
import { lastWeek, trendOf } from "./trend";

describe("a daily series' recent trend", () => {
  it("reads the last day and the last seven days, not the whole league", () => {
    const rates = [10, 20, 40, 80, 100, 100, 100, 110, 121, 120];
    const t = trendOf(rates);
    expect(t.day).toBeCloseTo(120 / 121 - 1, 9);
    expect(t.week).toBeCloseTo(120 / 40 - 1, 9); // seven days back is the 40
    expect(t.span).toBe(7);
  });

  it("says how many days it covers early in a league", () => {
    expect(trendOf([10, 12, 15])).toMatchObject({ span: 2 });
    expect(trendOf([10, 12, 15]).week).toBeCloseTo(0.5, 9);
    expect(trendOf([10, 12])).toMatchObject({ week: undefined, span: 1 });
    expect(trendOf([10, 12]).day).toBeCloseTo(0.2, 9);
    expect(trendOf([10])).toEqual({ day: undefined, week: undefined, span: 0 });
  });

  it("draws eight points, seven days", () => {
    expect(lastWeek([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
  });
});
