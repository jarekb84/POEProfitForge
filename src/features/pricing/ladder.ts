/**
 * What the market says about a score, from the readings a build has
 * collected. Among items scoring at least S, the cheapest can only cost more
 * as S rises, so an item sits between the reading at or below its score and
 * any reading for something at least as good. Pure.
 */
import type { LadderRung } from "@/domain/craft";
import type { ItemScore } from "./score";

const HOUR = 3_600_000;
/** A reading is good for this long; asks on dear items move faster. */
const FRESH_MS = 12 * HOUR;
const FRESH_DEAR_MS = 2 * HOUR;
const DEAR_DIVINE = 20;
/** A reading up to this far under an item's score still speaks for it. */
const NEAR = 1.1;

export interface LadderView {
  /** Fresh, at the item's gate step, at or just under its score: the price to undercut. */
  at?: LadderRung;
  /** The cheapest fresh reading for something at least as good: no reason to pay more than this. */
  above?: LadderRung;
  /** Nothing fresh, but this was the last word. Shown as old, never used. */
  stale?: LadderRung;
}

export interface LadderQuery extends Pick<ItemScore, "score" | "step"> {
  weightsId: string;
  league: string;
  now: number;
}

function isFresh(rung: LadderRung, now: number): boolean {
  const limit = rung.price.divine > DEAR_DIVINE ? FRESH_DEAR_MS : FRESH_MS;
  return now - Date.parse(rung.at) <= limit;
}

export function readLadder(ladder: readonly LadderRung[], q: LadderQuery): LadderView {
  const byPlace = new Map<string, LadderRung>();
  for (const r of ladder) {
    // Other weights or another league: a different scale, or a different divine.
    if (r.weightsId !== q.weightsId || r.league !== q.league) continue;
    const key = `${r.step}|${r.score}`;
    const known = byPlace.get(key);
    if (!known || r.at >= known.at) byPlace.set(key, r);
  }
  const latest = [...byPlace.values()];
  // +1 and +2 are different markets: only a reading at the item's own step prices it.
  const near = latest
    .filter((r) => r.step === q.step && r.score <= q.score && q.score <= r.score * NEAR)
    .sort((a, b) => b.score - a.score || b.at.localeCompare(a.at));
  const at = near.find((r) => isFresh(r, q.now));
  const above = latest
    .filter((r) => isFresh(r, q.now) && r.step >= q.step && r.score >= q.score && r !== at)
    .sort((a, b) => a.price.divine - b.price.divine)[0];
  return { at, above, stale: at ? undefined : near.sort((a, b) => b.at.localeCompare(a.at))[0] };
}

/**
 * The score a check asks for: the item's, rounded down about a twentieth to
 * a round number, so the next item like it reuses the reading.
 */
export function checkScore(score: number): number {
  if (score <= 0) return 0;
  const rough = score / 20;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = ([5, 2].find((n) => n * unit <= rough) ?? 1) * unit;
  return Number((Math.floor(score / step) * step).toFixed(6));
}
