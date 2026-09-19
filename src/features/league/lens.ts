/**
 * The league lens: what the screens are *looking at*, as opposed to the
 * league setting, which is where new batches go and what prices are fetched
 * for. They are usually the same. The lens is in-memory only — it follows
 * the user across pages but a reload comes back to the selected league, so
 * looking at history never becomes the accidental default. (sessionStorage
 * would survive a reload, which is exactly what must not happen.)
 */
import { useMemo, useSyncExternalStore } from "react";
import type { Batch, Item } from "@/domain/entities";
import { useAllBatches } from "@/features/batches/batch.repo";
import { useAllItems } from "@/features/items/item.repo";
import { useLeague } from "@/features/settings/settings.repo";
import { ALL_LEAGUES, batchesInLeague, itemsInBatches } from "./league";

let lens: string | undefined;
const listeners = new Set<() => void>();

/** `undefined` follows the selected league; a league name or ALL_LEAGUES overrides it. */
export function setLens(value: string | undefined): void {
  if (value === lens) return;
  lens = value;
  for (const l of listeners) l();
}

function read(): string | undefined {
  return lens;
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export interface LeagueView {
  /** The league setting: where new batches go and what prices are for. */
  selected: string | undefined;
  /** The league being looked at (or ALL_LEAGUES); undefined until the setting is read. */
  viewing: string | undefined;
  all: boolean;
  /** The lens points somewhere other than the selected league. */
  differs: boolean;
}

export function useLeagueView(): LeagueView {
  const selected = useLeague();
  const current = useSyncExternalStore(subscribe, read, read);
  return useMemo(() => {
    const viewing = current ?? selected;
    const differs = current !== undefined && current !== selected;
    return { selected, viewing, all: viewing === ALL_LEAGUES, differs };
  }, [selected, current]);
}

/**
 * Batches and items under the lens. Filtering is client-side over the whole
 * tables: a single user's data is small, and Dexie's live queries keep both
 * lists current. `batches` and `items` are undefined while loading or before
 * the league is known.
 */
export function useViewedData(): LeagueView & {
  batches: Batch[] | undefined;
  items: Item[] | undefined;
} {
  const view = useLeagueView();
  const allBatches = useAllBatches();
  const allItems = useAllItems();
  const batches = useMemo(
    () => (allBatches && view.viewing ? batchesInLeague(allBatches, view.viewing) : undefined),
    [allBatches, view.viewing],
  );
  const items = useMemo(
    () => (allItems && batches ? itemsInBatches(allItems, batches) : undefined),
    [allItems, batches],
  );
  return { ...view, batches, items };
}
