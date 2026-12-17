/**
 * What materials recent crafting used, over the last day, three days and
 * week, across everything or per craft, variant or batch: what to have on
 * hand before the next session. Counted from each application's own time,
 * rolling back from now; the all-time count rides along as background. Only
 * what the week used is listed. Pure.
 */
import type { Item } from "@/domain/entities";
import type { CurrencyName } from "@/domain/money";
import { dayKey } from "@/features/summary/profit";

/** The windows, in days: what is in hand now, what was paused a day or two, what may be fading. */
export const USE_WINDOWS = [1, 3, 7] as const;
type UseWindow = (typeof USE_WINDOWS)[number];
const LONGEST: UseWindow = 7;
const DAY_MS = 86_400_000;

export type UseGrouping = "all" | "craft" | "variant" | "batch";

export interface MaterialUse {
  currency: CurrencyName;
  /** Units applied within each window. */
  qty: Record<UseWindow, number>;
  /** Units applied ever, in this group. */
  total: number;
  /** What the week's units cost when used, in divines. */
  spent: number;
  /** The most one batch used this week: enough for the next batch. */
  batch: number;
  /** The week's units over the days it was used on: a crafting day's worth. */
  day: number;
  /** Days it was used on this week. */
  days: number;
  lastAt: string;
}

export interface UseGroup {
  /** "all", or the craft, variant or batch id. */
  key: string;
  /** Most used over three days first, then over the week, then most spent. */
  uses: MaterialUse[];
  /** The group's most recent application: groups in use now come first. */
  lastAt: string;
}

interface Tally {
  qty: Record<UseWindow, number>;
  total: number;
  spent: number;
  byBatch: Map<string, number>;
  dayKeys: Set<string>;
  lastAt: string;
}

function keyOf(grouping: UseGrouping, it: Item): string {
  switch (grouping) {
    case "all":
      return "all";
    case "craft":
      return it.craftId;
    case "variant":
      return it.variantId;
    case "batch":
      return it.batchId;
  }
}

/** Every group with an application in the last week; most recently active first. */
export function materialUse(
  items: Iterable<Item>,
  grouping: UseGrouping,
  now = Date.now(),
): UseGroup[] {
  const since = now - LONGEST * DAY_MS;
  const groups = new Map<string, Map<CurrencyName, Tally>>();
  for (const it of items) {
    for (const a of it.applications) {
      const t = new Date(a.appliedAt).getTime();
      if (t > now || a.qty <= 0) continue;
      const key = keyOf(grouping, it);
      let byCurrency = groups.get(key);
      if (!byCurrency) {
        byCurrency = new Map();
        groups.set(key, byCurrency);
      }
      let tally = byCurrency.get(a.currency);
      if (!tally) {
        tally = {
          qty: { 1: 0, 3: 0, 7: 0 },
          total: 0,
          spent: 0,
          byBatch: new Map(),
          dayKeys: new Set(),
          lastAt: "",
        };
        byCurrency.set(a.currency, tally);
      }
      tally.total += a.qty;
      if (t < since) continue;
      for (const w of USE_WINDOWS) if (t >= now - w * DAY_MS) tally.qty[w] += a.qty;
      tally.spent += a.qty * a.divineEach;
      tally.byBatch.set(it.batchId, (tally.byBatch.get(it.batchId) ?? 0) + a.qty);
      tally.dayKeys.add(dayKey(a.appliedAt));
      if (a.appliedAt > tally.lastAt) tally.lastAt = a.appliedAt;
    }
  }
  const out: UseGroup[] = [];
  for (const [key, byCurrency] of groups) {
    const uses = [...byCurrency]
      .filter(([, t]) => t.qty[LONGEST] > 0)
      .map(
        ([currency, t]): MaterialUse => ({
          currency,
          qty: t.qty,
          total: t.total,
          spent: t.spent,
          batch: Math.max(...t.byBatch.values()),
          day: t.qty[LONGEST] / t.dayKeys.size,
          days: t.dayKeys.size,
          lastAt: t.lastAt,
        }),
      );
    if (uses.length === 0) continue;
    uses.sort(
      (a, b) => b.qty[3] - a.qty[3] || b.qty[LONGEST] - a.qty[LONGEST] || b.spent - a.spent,
    );
    // ISO times: the latest sorts last.
    const lastAt =
      uses
        .map((u) => u.lastAt)
        .sort()
        .at(-1) ?? "";
    out.push({ key, uses, lastAt });
  }
  return out.sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}
