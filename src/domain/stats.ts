// The middle of a list of numbers, and any other share of the way up it. Pure.

/**
 * The value `p` (0–1) of the way up the sorted list, between two of them
 * when it falls there: 0.5 is the median, 0.9 what one in ten passes.
 */
export function quantile(values: readonly number[], p: number): number | undefined {
  if (values.length === 0) return undefined;
  const s = [...values].sort((a, b) => a - b);
  const at = (s.length - 1) * p;
  const below = s[Math.floor(at)] ?? 0;
  const above = s[Math.ceil(at)] ?? below;
  return below + (above - below) * (at - Math.floor(at));
}

/** The middle value; the mean of the two middle ones for an even count. */
export const median = (values: readonly number[]): number | undefined => quantile(values, 0.5);
