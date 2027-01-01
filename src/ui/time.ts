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

/** "35m", "11h", "3.2d", "14d": a span given in days, as the lists show it. */
export function durationText(days: number): string {
  const minutes = Math.round(days * 1440);
  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  const hours = Math.round(days * 24);
  if (hours < 24) return `${hours}h`;
  return days < 10 ? `${days.toFixed(1)}d` : `${Math.round(days)}d`;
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
  if (!iso) return "";
  return SHORT_DATE.format(new Date(iso));
}

const CLOCK = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

/** "8 PM", "8:30 PM": a time of day, the minutes only when there are any. */
export const clockTime = (at: number): string => CLOCK.format(at).replace(/:00(?=\D|$)/, "");

const SHORT_MOMENT = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** "Dec 23, 02:27 PM": a moment to the minute, or nothing when it isn't one. */
export function shortMoment(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : SHORT_MOMENT.format(d);
}

/** "45s", "12m", "1h 05m": time spent working, to the minute once it is one. */
export function clockText(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.round(ms / 60_000);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}
