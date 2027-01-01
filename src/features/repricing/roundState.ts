/**
 * The round in hand, per league. Once one starts (asked for, or by its first
 * cut when its time has come) its times stay put: every price in it lasts
 * until the same next round, and what is left doesn't change while one works
 * through it. And how many rounds were asked for until bed. In memory only:
 * a round takes minutes. A tiny external store, like the league lens.
 */
import { useSyncExternalStore } from "react";

/** A round left lying this long is over. */
const OVER_MS = 45 * 60_000;

interface RoundState {
  /** When each round is, the one in hand first, the morning's last. */
  times?: readonly number[];
  /** Rounds asked for, for the evening that ends at `bed`. */
  asked?: { count: number; bed: number };
}

const NONE: RoundState = {};
let states: ReadonlyMap<string, RoundState> = new Map();
const listeners = new Set<() => void>();

function set(league: string, state: RoundState): void {
  states = new Map(states).set(league, state);
  for (const l of listeners) l();
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useRoundState = (league: string): RoundState =>
  useSyncExternalStore(subscribe, () => states.get(league) ?? NONE);

export const startRound = (league: string, times: readonly number[]) => set(league, { times });
export const endRound = (league: string) => set(league, {});
export const askRounds = (league: string, count: number, bed: number) =>
  set(league, { ...states.get(league), asked: { count, bed } });

export const isOver = (times: readonly number[], now: number) => now - (times[0] ?? 0) > OVER_MS;
