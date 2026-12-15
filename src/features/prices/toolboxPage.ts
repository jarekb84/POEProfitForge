/**
 * What the open page adds to the price toolbox: its own sections (a batch's
 * variant and one-offs, a craft's materials) and the rates to read them at.
 * The toolbox itself lives in the app shell, on every page; a page that has
 * nothing to add registers nothing and the toolbox shows anchors and
 * favorites. A tiny external store, like the league lens.
 */
import { useEffect, useSyncExternalStore } from "react";
import type { CurrencyName } from "@/domain/money";
import type { ConversionSection } from "./conversion";

export interface ToolboxPage {
  sections: ConversionSection[];
  /** Price at this snapshot (a batch's craft-time rates) instead of the newest. */
  snapshotId?: string;
  /** Whose newest prices, when not the selected league's (a batch's own league). */
  league?: string;
  /** The plan's quantity per material (`planQuantities`), where rows can start. */
  quantities?: Map<CurrencyName, number>;
}

let current: ToolboxPage | undefined;
const listeners = new Set<() => void>();

function set(page: ToolboxPage | undefined): void {
  current = page;
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const read = () => current;

/** Registers the page's toolbox content while it is mounted. Pass a memoized value. */
export function useToolboxPage(page: ToolboxPage | undefined): void {
  useEffect(() => {
    set(page);
    return () => set(undefined);
  }, [page]);
}

export function useCurrentToolboxPage(): ToolboxPage | undefined {
  return useSyncExternalStore(subscribe, read, read);
}
