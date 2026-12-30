/**
 * What prices say about a score: a line is drawn through (score, price), and
 * a modifier whose items sit above it is worth more than its points, below
 * it less. Prices are compared as multiples. Works on asks and on own sales;
 * compares like with like where the build has a pair, says how sure it is,
 * and never changes a weight by itself. Pure.
 */

export interface Sample {
  score: number;
  divine: number;
  /** What it has of each modifier. */
  has: ReadonlyMap<string, number>;
  /**
   * What every search that found it asked for. The cheapest of the few that
   * have a thing are dearer than the cheapest of all: that says how the
   * search was made, not what the thing is worth, so for these it doesn't count.
   */
  askedFor?: ReadonlySet<string>;
}

export interface Evidence {
  /** 1.2: items with it go for 1.2 times what their score says, next to those without. */
  times: number;
  /** How many standard errors that is from 1: under 2 is noise. */
  sigmas: number;
  /** Too far from 1 to be chance, and not the doing of a single item. */
  sure: boolean;
  /** Items with it, and without. */
  count: number;
  without: number;
  /** The points for each 1 that would explain it, on top of today's. Only when it is sure. */
  extra?: number;
}

/** Fewer than this many on either side say nothing. */
const FEWEST = 6;
const SAMPLES = 20;
/** Standard errors before evidence counts: a table of twenty modifiers has one at 2 by luck. */
const SURE = 2.5;
/** And still this many with its most telling item left out: one 50 div ring is a story, not a rule. */
const SURE_WITHOUT_ONE = 2;
export const isSure = (e: Evidence | undefined): boolean => e?.sure === true;

export type Weigh = ((refs: readonly string[]) => Evidence | undefined) | undefined;

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

const hasAll = (s: Sample, refs: readonly string[]) => refs.every((r) => (s.has.get(r) ?? 0) !== 0);

/** Those with one of the build's pairs; all of them when it has none. */
export const alikeOf = <T extends Sample>(
  samples: readonly T[],
  pairs: ReadonlyArray<readonly string[]>,
): T[] => samples.filter((s) => pairs.length === 0 || pairs.some((p) => hasAll(s, p)));

/**
 * A ring with both manas and one without sell to different people, and no one
 * line runs through both: whatever the cheap kind happened to carry looked
 * worth a fortune. With enough that have one of the build's pairs, a modifier
 * is judged among those; a pair itself still is by all.
 */
export function weighAlike(
  samples: readonly Sample[],
  pairs: ReadonlyArray<readonly string[]>,
): Weigh {
  const all = weighEvidence(samples);
  const alike = pairs.length > 0 ? weighEvidence(alikeOf(samples, pairs)) : undefined;
  return remembered(alike ? (refs) => (refs.length > 1 ? all?.(refs) : alike(refs)) : all);
}

/** The table, its hints and the pairs ask for the same modifiers, each a pass over every sample. */
function remembered(weigh: Weigh): Weigh {
  if (!weigh) return undefined;
  const known = new Map<string, Evidence | undefined>();
  return (refs) => {
    const key = refs.join("|");
    if (!known.has(key)) known.set(key, weigh(refs));
    return known.get(key);
  };
}

/** Undefined when there is too little to draw a line through. */
export function weighEvidence(samples: readonly Sample[]): Weigh {
  const usable = samples.filter((s) => s.divine > 0);
  if (usable.length < SAMPLES) return undefined;
  const x = usable.map((s) => s.score);
  const y = usable.map((s) => Math.log(s.divine));
  const mx = mean(x);
  const my = mean(y);
  const spread = x.reduce((n, v) => n + (v - mx) ** 2, 0);
  if (spread === 0) return undefined;
  const slope = x.reduce((n, v, i) => n + (v - mx) * ((y[i] ?? 0) - my), 0) / spread;
  const off = usable.map((s, i) => (y[i] ?? 0) - my - slope * (s.score - mx));
  const slopeError = Math.sqrt(off.reduce((n, r) => n + r * r, 0) / (off.length - 2) / spread);

  return (refs) => {
    const has = (s: Sample) => hasAll(s, refs);
    const counts = (s: Sample) => !refs.some((r) => s.askedFor?.has(r));
    const withIt = off.filter((_, i) => has(usable[i] as Sample) && counts(usable[i] as Sample));
    const without = off.filter((_, i) => !has(usable[i] as Sample));
    if (withIt.length < FEWEST || without.length < FEWEST) return undefined;
    const a = mean(withIt);
    const b = mean(without);
    const sigmas = sigmasApart(withIt, without);
    const most = a > b ? Math.max(...withIt) : Math.min(...withIt);
    const others = withIt.toSpliced(withIt.indexOf(most), 1);
    const sure =
      Math.abs(sigmas) >= SURE &&
      Math.sign(sigmas) * sigmasApart(others, without) >= SURE_WITHOUT_ONE;
    const [ref] = refs;
    const rolls = usable.flatMap((s) => (ref && has(s) ? [s.has.get(ref) ?? 0] : []));
    // Points only mean something where the score moves the price at all.
    const known = refs.length === 1 && sure && slope > SURE * slopeError;
    return {
      times: Math.exp(a - b),
      sigmas,
      sure,
      count: withIt.length,
      without: without.length,
      extra: known ? (a - b) / slope / mean(rolls) : undefined,
    };
  };
}

/** How many standard errors the means of two groups are apart. */
function sigmasApart(xs: readonly number[], ys: readonly number[]): number {
  const a = mean(xs);
  const b = mean(ys);
  const left = xs.reduce((n, r) => n + (r - a) ** 2, 0) + ys.reduce((n, r) => n + (r - b) ** 2, 0);
  const error = Math.sqrt((left / (xs.length + ys.length - 2)) * (1 / xs.length + 1 / ys.length));
  return error > 0 ? (a - b) / error : 0;
}
