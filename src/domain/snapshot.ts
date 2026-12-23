/** The persisted shape of a price snapshot and of a settings row. */
import type { Id, Timestamp } from "./common";
import type { Rates } from "./money";

export type SnapshotSource = "market" | "manual" | "mixed";

export interface PriceSnapshot {
  id: Id;
  takenAt: Timestamp;
  /** Effective rates: `market` with `overrides` on top. What everything freezes against. */
  rates: Rates;
  /** Rates as fetched, before any manual override. Absent for purely manual snapshots. */
  market?: Rates;
  /** Manually entered rates by currency. Carried forward across market refreshes. */
  overrides?: Rates;
  source: SnapshotSource;
  /** Divine ratios differ per league; a snapshot only ever prices its own. */
  league: string;
  /** When the market figures underlying this snapshot were fetched. */
  marketFetchedAt?: Timestamp;
}

export interface Setting<T = unknown> {
  key: string;
  value: T;
}
