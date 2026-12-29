/**
 * Weights fitted to the user's own sales: all modifiers at once, moved from
 * today's only as far as the sales insist, and offered only when they order
 * sales the fit hadn't seen better than today's do. One modifier at a time
 * misleads: what sits on cheap items looks bad whatever it is worth. Pure.
 */

/** One sale: what it had of each modifier, and what it went for. */
export interface FitSale {
  divine: number;
  has: ReadonlyMap<string, number>;
  batchId: string;
}

type Weights = ReadonlyMap<string, number>;

export interface Change {
  ref: string;
  from: number;
  to: number;
}

export type Fit =
  /** Too few to say anything. */
  | { is: "few"; count: number; needed: number }
  /** Nothing found that does better on sales it hadn't seen. */
  | { is: "fine"; count: number }
  /** How often the dearer of two sales scores higher, today and with the changes. */
  | { is: "better"; count: number; now: number; then: number; changes: Change[] };

/** Fewer sales, or from fewer batches, and the fit would be reading noise. */
const SALES = 40;
const BATCHES = 3;
/** A modifier on fewer sales, or missing from fewer, isn't judged. */
const FEWEST = 6;
/** Today's weights count for as much as this many sales. */
const TRUST = 40;
/** A smaller move than this isn't worth a click. */
const MOVE = 0.15;
/** Better by this much on unseen sales: under it is luck. */
const BETTER = 0.01;
/** Sales from another league need this many to have a say; there the changes may not do worse than this. */
const ELSEWHERE = 20;
const WORSE = 0.005;

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

const pointsOf = (s: FitSale, weights: Weights, times: Weights): number =>
  sum([...weights].map(([ref, w]) => w * (s.has.get(ref) ?? 0) * (times.get(ref) ?? 1)));

/**
 * Of two sales from one batch, how often the dearer scores higher; 0.5 is a
 * coin toss. Within a batch, so a market that rose or fell since doesn't count.
 */
export function ordered(sales: readonly FitSale[], scoreOf: (s: FitSale) => number): number {
  let right = 0;
  let pairs = 0;
  const scores = sales.map(scoreOf);
  sales.forEach((a, i) => {
    for (let j = i + 1; j < sales.length; j++) {
      const b = sales[j];
      if (!b || a.batchId !== b.batchId || a.divine === b.divine) continue;
      const apart = ((scores[i] ?? 0) - (scores[j] ?? 0)) * (a.divine - b.divine);
      pairs++;
      right += apart > 0 ? 1 : apart === 0 ? 0.5 : 0;
    }
  });
  return pairs > 0 ? right / pairs : 0.5;
}

export interface FitQuery {
  /** In this league, alike: with the build's pair when it has one. */
  sales: readonly FitSale[];
  /** The same from other leagues: a check only. */
  elsewhere: readonly FitSale[];
  /** Today's, 0 for a modifier known but not weighed. */
  weights: Weights;
  /** How many times over a pair's halves count. */
  times: Weights;
}

export function fitWeights({ sales, elsewhere, weights, times }: FitQuery): Fit {
  const count = sales.length;
  const batches = [...new Set(sales.map((s) => s.batchId))];
  if (count < SALES || batches.length < BATCHES) return { is: "few", count, needed: SALES };
  const changes = changesFor(sales, weights, times);
  // Each batch scored by a fit that never saw it.
  const unseen = new Map(
    batches.map((id) => {
      const others = sales.filter((s) => s.batchId !== id);
      return [id, changed(weights, changesFor(others, weights, times))];
    }),
  );
  const now = ordered(sales, (s) => pointsOf(s, weights, times));
  const then = ordered(sales, (s) => pointsOf(s, unseen.get(s.batchId) ?? weights, times));
  const holds = !worsens({ sales: [], elsewhere, weights, times }, changes);
  return changes.length > 0 && then >= now + BETTER && holds
    ? { is: "better", count, now, then, changes }
    : { is: "fine", count };
}

/** Whether `changes` would order the user's own sales worse, in this league or another. */
export function worsens(
  { sales, elsewhere, weights, times }: FitQuery,
  changes: readonly Change[],
): boolean {
  const next = changed(weights, changes);
  return [sales, elsewhere].some(
    (some) =>
      some.length >= ELSEWHERE &&
      ordered(some, (s) => pointsOf(s, next, times)) <
        ordered(some, (s) => pointsOf(s, weights, times)) - WORSE,
  );
}

const changed = (weights: Weights, changes: readonly Change[]): Weights =>
  new Map([...weights, ...changes.map((c) => [c.ref, c.to] as const)]);

function changesFor(sales: readonly FitSale[], weights: Weights, times: Weights): Change[] {
  const refs = [...weights.keys()].filter((ref) => {
    const having = sales.filter((s) => s.has.get(ref)).length;
    return having >= FEWEST && (times.has(ref) || sales.length - having >= FEWEST);
  });
  const price = centred(sales, (s) => Math.log(s.divine));
  const score = centred(sales, (s) => pointsOf(s, weights, times));
  const slope = dot(score, price) / dot(score, score);
  // A score that doesn't move the price at all has no points to share out.
  if (!(slope > 0)) return [];
  const left = price.map((p, i) => p - slope * (score[i] ?? 0));
  const columns = refs.map((ref) => {
    const values = centred(sales, (s) => (s.has.get(ref) ?? 0) * (times.get(ref) ?? 1));
    const spread = Math.sqrt(dot(values, values) / values.length) || 1;
    return { ref, spread, values: values.map((v) => v / spread) };
  });
  const moves = solve(
    columns.map((a, i) => columns.map((b, j) => dot(a.values, b.values) + (i === j ? TRUST : 0))),
    columns.map((c) => dot(c.values, left)),
  );
  return columns.flatMap(({ ref, spread }, i): Change[] => {
    const from = weights.get(ref) ?? 0;
    const fitted = Number(Math.max(0, from + (moves[i] ?? 0) / spread / slope).toPrecision(2));
    // Everything here has both halves of the pair: these can't say what lacking one costs, so a half never drops.
    const to = times.has(ref) ? Math.max(from, fitted) : fitted;
    return Math.abs(to - from) > MOVE * Math.max(from, to) ? [{ ref, from, to }] : [];
  });
}

const dot = (a: readonly number[], b: readonly number[]) => sum(a.map((v, i) => v * (b[i] ?? 0)));

function centred(sales: readonly FitSale[], of: (s: FitSale) => number): number[] {
  const values = sales.map(of);
  const mean = sum(values) / values.length;
  return values.map((v) => v - mean);
}

/** Gauss-Jordan; `rows` is symmetric with `TRUST` on its diagonal, so it always has an answer. */
function solve(rows: number[][], right: number[]): number[] {
  const m = rows.map((r, i) => [...r, right[i] ?? 0]);
  m.forEach((pivot, i) => {
    const lead = pivot[i] ?? 1;
    m.forEach((row, j) => {
      if (j === i) return;
      const share = (row[i] ?? 0) / lead;
      pivot.forEach((v, k) => {
        row[k] = (row[k] ?? 0) - share * v;
      });
    });
  });
  return m.map((r, i) => (r.at(-1) ?? 0) / (r[i] ?? 1));
}
