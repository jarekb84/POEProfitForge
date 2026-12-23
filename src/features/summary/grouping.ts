// How the summary groups sold and scrapped items (day, week, batch, craft, variant) and labels each group.
import type { Batch, Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { dayKey, itemWhen, weekKey } from "./profit";

export type Grouping = "day" | "batch" | "craft" | "variant" | "week";

export const GROUPING_NAME: Record<Grouping, string> = {
  day: "Day",
  batch: "Batch",
  craft: "Craft",
  variant: "Variant",
  week: "Week",
};

export function groupKey(grouping: Grouping, i: Item): string {
  switch (grouping) {
    case "day":
      return dayKey(itemWhen(i));
    case "batch":
      return i.batchId;
    case "craft":
      return i.craftId;
    case "variant":
      return i.variantId;
    case "week":
      return weekKey(itemWhen(i));
  }
}

export function labelFor(
  grouping: Grouping,
  key: string,
  crafts: Map<string, Craft>,
  variants: Map<string, Variant>,
  batches: Map<string, Batch>,
): string {
  switch (grouping) {
    case "batch": {
      const b = batches.get(key);
      const v = b ? variants.get(b.variantId) : undefined;
      const c = b ? crafts.get(b.craftId) : undefined;
      return b
        ? `Batch #${b.number}${b.label ? ` — ${b.label}` : ""} · ${c?.name ?? "?"} · ${v?.name ?? "?"}`
        : "?";
    }
    case "craft":
      return crafts.get(key)?.name ?? "?";
    case "variant": {
      const v = variants.get(key);
      return v ? `${crafts.get(v.craftId)?.name ?? "?"} · ${v.name}` : "?";
    }
    case "week":
      return key;
    case "day":
      return dayLabel(key);
  }
}

const dayFmt = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  month: "short",
  day: "numeric",
});
const dayYearFmt = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});
const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: "short" });

function dayDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 0, (m ?? 1) - 1, d ?? 1);
}

/** "Wed, Sep 23" — the year only when it is not this one. */
function dayLabel(key: string): string {
  const date = dayDate(key);
  return (date.getFullYear() === new Date().getFullYear() ? dayFmt : dayYearFmt).format(date);
}

/** "Wed" — the chart's axis; the tooltip carries the full date. */
export function weekday(key: string): string {
  return weekdayFmt.format(dayDate(key));
}
