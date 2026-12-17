// What a daily series did lately: the change over the last day and over the last week (or as many days as there are).

export interface Trend {
  /** Last reading against the one a day before it. */
  day?: number;
  /** Last reading against the one `span` days before it. */
  week?: number;
  /** Days the `week` figure covers: 7, or fewer early in a league. */
  span: number;
}

const WEEK = 7;

/**
 * Days oldest first, one reading each (the last is today, still forming).
 * A change since the league began says little; the last day and week do.
 */
export function trendOf(rates: number[]): Trend {
  const n = rates.length;
  const last = rates[n - 1];
  const change = (from: number | undefined) =>
    last !== undefined && from !== undefined && from > 0 ? last / from - 1 : undefined;
  const span = Math.min(WEEK, n - 1);
  return {
    day: n >= 2 ? change(rates[n - 2]) : undefined,
    week: span >= 2 ? change(rates[n - 1 - span]) : undefined,
    span: Math.max(0, span),
  };
}

/** The last week's readings (eight points span seven days): what the line draws. */
export function lastWeek<T>(points: T[]): T[] {
  return points.slice(-(WEEK + 1));
}
