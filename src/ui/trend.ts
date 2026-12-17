// What a daily series did lately: the change over the last day, the last week and the last month (or as many days as there are).

export interface Trend {
  /** Last reading against the one a day before it. */
  day?: number;
  /** Last reading against the one `span` days before it. */
  week?: number;
  /** Days the `week` figure covers: 7, or fewer early in a league. */
  span: number;
  /** Last reading against the one `monthSpan` days before it, once there is more than a week. */
  month?: number;
  /** Days the `month` figure covers: 30, or fewer (but more than 7). */
  monthSpan: number;
}

const WEEK = 7;
const MONTH = 30;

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
  const monthSpan = Math.min(MONTH, n - 1);
  return {
    day: n >= 2 ? change(rates[n - 2]) : undefined,
    week: span >= 2 ? change(rates[n - 1 - span]) : undefined,
    span: Math.max(0, span),
    month: monthSpan > WEEK ? change(rates[n - 1 - monthSpan]) : undefined,
    monthSpan: monthSpan > WEEK ? monthSpan : 0,
  };
}

/** The last week's readings (eight points span seven days): what the line draws. */
export function lastWeek<T>(points: T[]): T[] {
  return points.slice(-(WEEK + 1));
}
