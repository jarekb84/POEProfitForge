/**
 * Both vendored datasets are megabytes of JSON that every screen eventually
 * wants, so they load once in the background at startup rather than on the
 * first screen that happens to need them. This is the one place that
 * bookkeeping lives: `ensure*` starts the load, `use*` re-renders the caller
 * when it lands. Until then callers get `false` and show their own resting
 * state — nothing here blocks a render.
 */
import { useEffect, useState } from "react";
import { knowledge } from "./index";
import { modPool } from "./modpool";

interface Loadable {
  load(): Promise<void>;
  readonly isLoaded: boolean;
}

export interface ReadyGate {
  /** Starts the load if it has not started. Safe to call from anywhere, often. */
  ensure(): void;
  isReady(): boolean;
  /** Calls back once when the data lands; returns an unsubscribe. */
  subscribe(onReady: () => void): () => void;
}

function readyGate(data: Loadable): ReadyGate {
  let ready = data.isLoaded;
  const listeners = new Set<() => void>();
  const ensure = () => {
    if (ready) return;
    data.load().then(() => {
      ready = true;
      for (const l of listeners) l();
    });
  };
  return {
    ensure,
    isReady: () => ready,
    subscribe(onReady) {
      listeners.add(onReady);
      ensure();
      return () => {
        listeners.delete(onReady);
      };
    },
  };
}

/** Item/modifier/currency knowledge (EE2). */
const knowledgeGate = readyGate(knowledge);
/** What can roll on a base (RePoE): mod pools, tiers, weights. */
const modPoolGate = readyGate(modPool);

export const ensureKnowledge = knowledgeGate.ensure;
export const ensureModPool = modPoolGate.ensure;

function useGate(gate: ReadyGate): boolean {
  const [, bump] = useState(0);
  useEffect(() => gate.subscribe(() => bump((n) => n + 1)), [gate]);
  return gate.isReady();
}

/** True once the vendored item/modifier data is available; triggers the load. */
export function useKnowledge(): boolean {
  return useGate(knowledgeGate);
}

/** True once the vendored mod-pool data is available; triggers the load. */
export function useModPool(): boolean {
  return useGate(modPoolGate);
}
