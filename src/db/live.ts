/**
 * Live queries shared by every component that asks for the same data, and
 * kept warm for a while after the last one unmounts. Switching pages then
 * renders from memory instead of re-reading whole tables from IndexedDB and
 * waiting a render for each query to resolve.
 *
 * Never stale: while the subscription lives it sees every write; once it is
 * torn down the cached value goes with it, and the next reader waits for a
 * fresh read, exactly as a plain `useLiveQuery` would.
 */
import { liveQuery, type Subscription } from "dexie";
import { useSyncExternalStore } from "react";

/** How long a query nobody is reading keeps its subscription (and its value). */
export const KEEP_WARM_MS = 30_000;

export interface SharedQuery<T> {
  subscribe(onChange: () => void): () => void;
  /** The latest result, or undefined before the first read lands. Same reference until it changes. */
  get(): T | undefined;
}

export function sharedLiveQuery<T>(
  query: () => Promise<T>,
  keepWarmMs = KEEP_WARM_MS,
): SharedQuery<T> {
  let value: T | undefined;
  let sub: Subscription | undefined;
  let stopTimer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    subscribe(onChange) {
      listeners.add(onChange);
      clearTimeout(stopTimer);
      sub ??= liveQuery(query).subscribe({
        next: (v) => {
          value = v;
          for (const l of listeners) l();
        },
        error: (e) => console.error("Live query failed", e),
      });
      return () => {
        listeners.delete(onChange);
        if (listeners.size > 0) return;
        stopTimer = setTimeout(() => {
          sub?.unsubscribe();
          sub = undefined;
          value = undefined;
        }, keepWarmMs);
      };
    },
  };
}

/** One shared query per key: a setting by name, a league's latest snapshot. */
export function sharedLiveQueryFamily<T>(
  query: (key: string) => Promise<T>,
): (key: string) => SharedQuery<T> {
  const byKey = new Map<string, SharedQuery<T>>();
  return (key) => {
    let q = byKey.get(key);
    if (!q) {
      q = sharedLiveQuery(() => query(key));
      byKey.set(key, q);
    }
    return q;
  };
}

/** Stands in when there is nothing to query yet (no league chosen, no id). */
export const NO_QUERY: SharedQuery<never> = { subscribe: () => () => {}, get: () => undefined };

export function useSharedQuery<T>(q: SharedQuery<T>): T | undefined {
  return useSyncExternalStore(q.subscribe, q.get, q.get);
}
