// Ages and dates as the screens show them: "3h ago", "Sep 27", and how stale a reading is.

/** "5m ago", "3h ago", "2d ago": how old a reading or a paste is. */
export function relativeTime(iso: string | undefined, now = Date.now()): string {
  if (!iso) return "never";
  const ms = now - new Date(iso).getTime();
  const m = Math.round(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

/** Age in whole days; used to decide whether an observation is stale. */
export function ageDays(iso: string | undefined, now = Date.now()): number | undefined {
  if (!iso) return undefined;
  return (now - new Date(iso).getTime()) / 86400000;
}

/** The class that tints an observation by age: fresh, stale, or old enough to show as a loss. */
export function stalenessClass(iso: string | undefined, staleAfterDays = 3): string {
  const d = ageDays(iso);
  if (d === undefined) return "dim";
  if (d > staleAfterDays * 2) return "loss";
  if (d > staleAfterDays) return "stale";
  return "fresh";
}

// One formatter: `toLocaleDateString` with options builds a new one per call,
// and dates render once per row.
const SHORT_DATE = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

/** "Sep 27": a day, for "prices Sep 27" beside a figure. */
export function shortDate(iso: string | undefined): string {
  if (!iso) return "—";
  return SHORT_DATE.format(new Date(iso));
}
