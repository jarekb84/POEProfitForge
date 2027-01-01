/**
 * The player's day: when the last repricing before bed is, and when the
 * first of the morning can be. Local time, whatever side of midnight bed is
 * on. One settings row. Pure.
 */
import { fields, num } from "@/domain/json-fields";

/** Minutes after midnight. */
export interface Day {
  bed: number;
  up: number;
}
const DEFAULT_DAY: Day = { bed: 23 * 60, up: 9 * 60 };

/** A stored value (a backup can carry anything) as a day. */
export function toDay(value: unknown): Day {
  const v = fields(value);
  const minutes = (x: unknown, fallback: number) => {
    const n = num(x);
    return n !== undefined && n >= 0 && n < 24 * 60 ? Math.round(n) : fallback;
  };
  const day = { bed: minutes(v.bed, DEFAULT_DAY.bed), up: minutes(v.up, DEFAULT_DAY.up) };
  return day.bed === day.up ? DEFAULT_DAY : day;
}

/** The first moment at or after `now` when the clock says `minutes`. */
function nextAt(now: number, minutes: number): number {
  const d = new Date(now);
  d.setHours(0, minutes, 0, 0);
  if (d.getTime() < now) d.setDate(d.getDate() + 1);
  return d.getTime();
}

/** The coming bedtime and the morning after it. Past bedtime, still up: bed is now. */
export function nightAhead(now: number, day: Day): { bed: number; morning: number } {
  const bed = nextAt(now, day.bed);
  const up = nextAt(now + 1, day.up);
  return up < bed ? { bed: now, morning: up } : { bed, morning: nextAt(bed, day.up) };
}
