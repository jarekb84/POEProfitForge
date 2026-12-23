/**
 * Time spent on a batch, by phase, from what was recorded and when; nothing
 * extra is captured. Buying bases (each purchase, and the click that starts
 * crafting), crafting (each material applied, each result pasted, and the click that
 * starts pricing) and pricing (each item's first asking price: later cuts are selling, not the
 * batch) are events on one timeline. The time between two events is
 * spent on the later one's phase — the minutes before a paste were spent
 * crafting toward it — unless it is longer than `IDLE_MS`: then it was a
 * break, and counts for nothing. So a batch kept open for weeks, or
 * reopened days later for one more craft, adds only the minutes it was
 * worked in. Groups (variant, craft, day) read a typical batch as the
 * median, so one odd batch doesn't move it. Pure.
 */
import type { Batch, Item } from "@/domain/batch";

export type Phase = "acquire" | "craft" | "price";
export const PHASES: readonly Phase[] = ["acquire", "craft", "price"];

/** A gap longer than this between two recorded actions was a break, not work. */
export const IDLE_MS = 20 * 60_000;

/** Time spent ending at `at`, on `phase`. */
interface Span {
  at: string;
  phase: Phase;
  ms: number;
}

export interface BatchTime {
  batch: Batch;
  items: number;
  spans: Span[];
}

interface Event {
  t: number;
  at: string;
  phase: Phase;
}

/** The batch's worked time as spans, from the batch and its items. */
export function batchTime(batch: Batch, items: readonly Item[]): BatchTime {
  const events: Event[] = [];
  const add = (at: string | undefined, phase: Phase) => {
    const t = at ? Date.parse(at) : Number.NaN;
    if (at && Number.isFinite(t)) events.push({ t, at, phase });
  };
  add(batch.createdAt, "acquire");
  for (const it of items) {
    add(it.acquiredAt, "acquire");
    for (const a of it.applications) add(a.appliedAt, "craft");
    for (const c of it.resultHistory ?? []) add(c.capturedAt, "craft");
    add(it.resultCapturedAt, "craft");
    add(it.expected?.[0]?.at, "price");
  }
  // Starting to craft ends the buying, unless it is a reopen after crafting began.
  const firstCraft = Math.min(...events.filter((e) => e.phase === "craft").map((e) => e.t));
  if (batch.craftingStartedAt && Date.parse(batch.craftingStartedAt) <= firstCraft)
    add(batch.craftingStartedAt, "acquire");
  // Starting to price ends the crafting, unless something was priced before it.
  const firstPrice = Math.min(...events.filter((e) => e.phase === "price").map((e) => e.t));
  if (batch.pricingStartedAt && Date.parse(batch.pricingStartedAt) <= firstPrice)
    add(batch.pricingStartedAt, "craft");
  events.sort((a, b) => a.t - b.t);
  const spans: Span[] = [];
  for (let i = 1; i < events.length; i++) {
    const prev = events[i - 1];
    const cur = events[i];
    if (!prev || !cur) continue;
    const ms = cur.t - prev.t;
    if (ms > 0 && ms <= IDLE_MS) spans.push({ at: cur.at, phase: cur.phase, ms });
  }
  return { batch, items: items.length, spans };
}

/** One row of a timing table: a batch, or a group of them. */
export interface TimeRow {
  key: string;
  batches: number;
  items: number;
  /** A typical batch's time in each phase, and in all: the median over the row's batches. */
  typical: Record<Phase | "total", number>;
  /** A typical batch's time per item: the median of each batch's total over its items. */
  perItem: number | undefined;
  /** Every batch's time added up. */
  total: number;
}

/** What one batch, or one batch on one day, contributes to a row. */
interface Unit {
  items: number;
  ms: Record<Phase, number>;
}

function unitOf(items: number, spans: readonly Span[]): Unit {
  const ms: Record<Phase, number> = { acquire: 0, craft: 0, price: 0 };
  for (const s of spans) ms[s.phase] += s.ms;
  return { items, ms };
}

const sum = (u: Unit) => u.ms.acquire + u.ms.craft + u.ms.price;

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
}

function rowOf(key: string, units: Unit[]): TimeRow {
  const perItem = units.filter((u) => u.items > 0).map((u) => sum(u) / u.items);
  return {
    key,
    batches: units.length,
    items: units.reduce((n, u) => n + u.items, 0),
    typical: {
      acquire: median(units.map((u) => u.ms.acquire)),
      craft: median(units.map((u) => u.ms.craft)),
      price: median(units.map((u) => u.ms.price)),
      total: median(units.map(sum)),
    },
    perItem: perItem.length > 0 ? median(perItem) : undefined,
    total: units.reduce((n, u) => n + sum(u), 0),
  };
}

/**
 * Rows by `keyOf` (a batch's variant, craft, or the batch itself). Batches
 * with no worked time are left out: nothing recorded close enough together.
 */
export function timeRows(times: readonly BatchTime[], keyOf: (b: Batch) => string): TimeRow[] {
  const groups = new Map<string, Unit[]>();
  for (const t of times) {
    if (t.spans.length === 0) continue;
    const key = keyOf(t.batch);
    groups.set(key, [...(groups.get(key) ?? []), unitOf(t.items, t.spans)]);
  }
  return [...groups].map(([key, units]) => rowOf(key, units));
}

/** One row for all of `times`: the typical batch across them. */
export function timeOverall(times: readonly BatchTime[]): TimeRow | undefined {
  return timeRows(times, () => "all")[0];
}

/**
 * Rows by the day the time was spent (`dayOf` a span's end): each batch
 * worked that day counts once, with the part of it done that day.
 */
export function timeRowsByDay(
  times: readonly BatchTime[],
  dayOf: (iso: string) => string,
): TimeRow[] {
  const groups = new Map<string, Unit[]>();
  for (const t of times) {
    const byDay = new Map<string, Span[]>();
    for (const s of t.spans) {
      const d = dayOf(s.at);
      byDay.set(d, [...(byDay.get(d) ?? []), s]);
    }
    for (const [d, spans] of byDay)
      groups.set(d, [...(groups.get(d) ?? []), unitOf(t.items, spans)]);
  }
  return [...groups].map(([key, units]) => rowOf(key, units));
}
