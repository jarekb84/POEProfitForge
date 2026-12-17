/**
 * What a material's daily prices say about restocking: falling (keep only
 * the next batch's worth), at a dip in the week (worth a few days' worth),
 * rising, or steady; and, once there are enough weeks, which weekday it is
 * cheapest on. Then how many to keep on hand from that and recent use.
 * Every rule is a constant here and every answer says why. Pure.
 */
import { type Trend, trendOf } from "@/ui/trend";
import type { MaterialUse } from "./usage";

type Signal = "falling" | "dip" | "rising" | "steady";

/** Falling: down this much over the week, or `MONTH_FALL` over the month and still down this week. */
const WEEK_FALL = -0.1;
const MONTH_FALL = -0.2;
const WEEK_RISE = 0.1;
/** A dip: today at the week's low, in a week that moved at least this much low to high. */
const DIP_SPREAD = 0.05;
/** A dip is worth this many crafting days in stock. */
const DIP_DAYS = 3;
/** Each weekday needs this many readings before the pattern means anything (about three weeks). */
const WEEKDAY_SAMPLES = 2;
/** Cheapest to dearest weekday under this is no pattern at all. */
const WEEKDAY_FLAT = 0.04;

export interface WeekdayPattern {
  /** Mean of each weekday's reading against the week around it (0 = Sunday, UTC), −0.03 = 3% under. */
  byDay: number[];
  cheapest: number;
  dearest: number;
  /** Cheapest to dearest under `WEEKDAY_FLAT`: no weekly cycle to buy into. */
  flat: boolean;
}

export interface PriceReading {
  trend: Trend;
  signal: Signal;
  /** The last week's readings' low and high, in the series' unit. */
  low: number;
  high: number;
  /** Undefined until each weekday has `WEEKDAY_SAMPLES` readings; `days` says how many there are. */
  weekday?: WeekdayPattern;
  days: number;
}

interface Point {
  at: string;
  rate: number;
}

/** Days oldest first, the last one today's (still forming). Undefined for fewer than two. */
export function readPrice(points: Point[]): PriceReading | undefined {
  if (points.length < 2) return undefined;
  const rates = points.map((p) => p.rate);
  const trend = trendOf(rates);
  const week = rates.slice(-(trend.span + 1));
  const low = Math.min(...week);
  const high = Math.max(...week);
  const last = rates[rates.length - 1] ?? 0;
  const falling =
    (trend.week !== undefined && trend.week <= WEEK_FALL) ||
    (trend.month !== undefined && trend.month <= MONTH_FALL && (trend.week ?? 0) < 0);
  const signal: Signal = falling
    ? "falling"
    : last <= low && low > 0 && high / low - 1 >= DIP_SPREAD
      ? "dip"
      : trend.week !== undefined && trend.week >= WEEK_RISE
        ? "rising"
        : "steady";
  return { trend, signal, low, high, weekday: weekdayPattern(points), days: points.length };
}

/**
 * Each complete day (today's is still forming) against the seven days
 * centred on it, so a long fall doesn't read as every day being cheap;
 * then averaged per weekday.
 */
export function weekdayPattern(points: Point[]): WeekdayPattern | undefined {
  const done = points.slice(0, -1);
  const sums = Array<number>(7).fill(0);
  const counts = Array<number>(7).fill(0);
  for (let i = 3; i + 3 < done.length; i++) {
    let sum = 0;
    for (let j = i - 3; j <= i + 3; j++) sum += done[j]?.rate ?? 0;
    const p = done[i];
    if (!p || sum <= 0) continue;
    const day = new Date(p.at).getUTCDay();
    sums[day] = (sums[day] ?? 0) + p.rate / (sum / 7) - 1;
    counts[day] = (counts[day] ?? 0) + 1;
  }
  if (counts.some((c) => c < WEEKDAY_SAMPLES)) return undefined;
  const byDay = sums.map((s, d) => s / (counts[d] ?? 1));
  return patternOf(byDay);
}

/** The cheapest and dearest of a weekday profile; also how several materials' profiles are summed up. */
export function patternOf(byDay: number[]): WeekdayPattern {
  let cheapest = 0;
  let dearest = 0;
  byDay.forEach((v, d) => {
    if (v < (byDay[cheapest] ?? 0)) cheapest = d;
    if (v > (byDay[dearest] ?? 0)) dearest = d;
  });
  const flat = (byDay[dearest] ?? 0) - (byDay[cheapest] ?? 0) < WEEKDAY_FLAT;
  return { byDay, cheapest, dearest, flat };
}

export interface Keep {
  qty: number;
  why: string;
}

/**
 * How many to have on hand before the next session. Never less than the
 * biggest batch this week used (running out mid-craft costs a premium and
 * an hour); a crafting day's worth when the price holds; three while it
 * sits at the week's low; only the next batch's while it falls.
 */
export function keepOnHand(use: MaterialUse, reading: PriceReading | undefined): Keep {
  const batch = Math.ceil(use.batch);
  const day = Math.max(batch, Math.ceil(use.day));
  const batchText = `the most one batch used this week (${batch})`;
  switch (reading?.signal) {
    case "falling":
      return { qty: batch, why: `Falling: buy as you go. Enough for ${batchText}.` };
    case "dip":
      return {
        qty: Math.max(batch, Math.ceil(use.day * DIP_DAYS)),
        why: `At its low for the week: worth ${DIP_DAYS} crafting days' worth while it is cheap (${Math.ceil(use.day)} a day).`,
      };
    default:
      return {
        qty: day,
        why: `${reading ? (reading.signal === "rising" ? "Rising" : "Steady") : "No price history"}: a crafting day's worth (${Math.ceil(use.day)} a day over ${use.days} day${use.days === 1 ? "" : "s"} this week), at least ${batchText}.`,
      };
  }
}
