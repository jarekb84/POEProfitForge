// Settings rows by key: read live, written one at a time.
import { sharedLiveQueryFamily, useSharedQuery } from "@/db/live";
import { db, SETTING_LEAGUE_KEY } from "@/db/schema";

export const SETTING_KEYS = {
  league: SETTING_LEAGUE_KEY,
  smallUnit: "smallUnit",
  lastView: "lastView",
  /** The last league list from the price source (`features/league/catalogue.repo.ts`). */
  leagueCatalogue: "leagueCatalogue",
  /**
   * Whether the price toolbox was open, from before it was kept per page:
   * the default for a page it hasn't been opened or closed on yet.
   */
  priceToolbox: "priceToolbox",
  /** The price toolbox open or folded, per page (`features/prices/PriceToolbox.tsx`). */
  toolboxOpen: "toolboxOpen",
  /** Which tab it is on, per page. */
  toolboxPane: "toolboxPane",
  /** The toolbox's favorite materials, in the order they were added. */
  toolboxFavorites: "toolboxFavorites",
  /** Titles of the toolbox sections folded away (while a page adds its own). */
  toolboxFolded: "toolboxFolded",
  /** The toolbox's display: names shown or not and their size, the converter row. */
  toolboxDisplay: "toolboxDisplay",
  /** The low end of projected ranges, a percent of the price now (`features/summary/projectionFloor.ts`). */
  projectionFloor: "projectionFloor",
  /** How asking prices slide while stock waits (`features/repricing/schedule.ts`). */
  priceSchedule: "priceSchedule",
  /** When the last repricing before bed is, and the first of the morning (`features/repricing/day.ts`). */
  repricingDay: "repricingDay",
  /** The Variants tab lists the most-used variants first (`features/variants/VariantsTab.tsx`). */
  variantsByBatches: "variantsByBatches",
  /** Who a modifier helps, where the guess was corrected (`features/worth/uses.ts`). */
  modifierUses: "modifierUses",
  /** The pricing step lists the highest score first, not the order of the batch (`features/pricing/panels/PricingStage.tsx`). */
  pricingBestFirst: "pricingBestFirst",
  /** How many score buckets a build is split into (`features/pricing/panels/ScoreBuckets.tsx`). */
  scoreBuckets: "scoreBuckets",
  /** The currency exchange page's inputs, per league (`features/exchange/exchangeState.ts`). */
  exchange: "exchange",
} as const;

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key);
  return row === undefined ? fallback : (row.value as T);
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  await db.settings.put({ key, value });
}

/** Live-updating setting value; `fallback` until the row exists. */
const settingRow = sharedLiveQueryFamily((key) => db.settings.get(key));

export function useSetting<T>(key: string, fallback: T): T {
  const row = useSharedQuery(settingRow(key));
  return row === undefined ? fallback : (row.value as T);
}

/**
 * The selected league, or `undefined` while the setting is still being read
 * or before one has been chosen. Never a placeholder: anything that fetches
 * or freezes prices must wait for the real value rather than act on a
 * league the user did not pick.
 */
export function useLeague(): string | undefined {
  return useSetting<string | undefined>(SETTING_KEYS.league, undefined);
}
