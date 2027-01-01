// The time, to five minutes, for figures that move on while a page stays open. One timer for everyone.
import { useSyncExternalStore } from "react";

const STEP_MS = 5 * 60_000;

/** Whole steps, so every reader within one gets the same value and nothing is worked out twice. */
const read = () => Math.floor(Date.now() / STEP_MS) * STEP_MS;

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  timer ??= setInterval(() => {
    for (const l of listeners) l();
  }, 60_000);
  return () => {
    listeners.delete(onChange);
    if (listeners.size > 0) return;
    clearInterval(timer);
    timer = undefined;
  };
}

/** Milliseconds, up to five minutes behind. */
export const useNow = (): number => useSyncExternalStore(subscribe, read, read);
