// The repricing rounds of one league as the screens show them: the one in hand, those to come, and the ways to start or end one.
import type { Batch, Item } from "@/domain/batch";
import { itemActive } from "@/domain/item";
import { kept } from "@/domain/kept";
import type { Rates } from "@/domain/money";
import { useAllBatches } from "@/features/batches/batch.repo";
import { useAllItems } from "@/features/items/item.repo";
import { batchesInLeague, itemsInBatches } from "@/features/league/league";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { SETTING_KEYS, setSetting, useSetting } from "@/features/settings/settings.repo";
import { useNow } from "@/ui/useNow";
import { type Day, nightAhead, toDay } from "./day";
import { askRounds, endRound, isOver, startRound, useRoundState } from "./roundState";
import { type Round, roundCounts, roundsAt, roundTimes, stockOf } from "./rounds";
import type { Slide } from "./slide";
import { useSlide } from "./useSlide";

const NO_ITEMS: Item[] = [];
const NO_BATCHES: Batch[] = [];
/** A round this close has come: there is no use waiting for the minute. */
const ABOUT_NOW_MS = 10 * 60_000;

const dayOf = kept(toDay);
export const useDay = (): Day => dayOf(useSetting<unknown>(SETTING_KEYS.repricingDay, undefined));
export const setDay = (day: Day) => setSetting(SETTING_KEYS.repricingDay, toDay(day));

/** What is for sale in a league and has a price. */
const stockIn = kept(
  (items: Item[], batches: Batch[], league: string, slide: Slide, rates: Rates | undefined) =>
    rates
      ? stockOf(
          itemsInBatches(items, batchesInLeague(batches, league)).filter(
            (i) => i.result && itemActive(i),
          ),
          slide,
          rates,
        )
      : [],
);
const sharedTimes = kept(roundTimes);
const sharedRounds = kept(
  (stock: ReturnType<typeof stockOf>, times: readonly number[], rates: Rates | undefined) =>
    rates ? roundsAt(stock, times, rates) : [],
);

export interface Rounds {
  /** To be gone through now. */
  now: Round | undefined;
  /** It was started, so it can be ended; else its time came. */
  started: boolean;
  /** After it, those with anything to cut; the last may be the morning's. */
  next: Round[];
  bed: number;
  /** Rounds until bed: as planned, and the most there is room for. */
  count: number;
  most: number;
  ask: (count: number) => void;
  /** Starts one now. How many prices it has to cut. */
  start: () => number;
  /** To call with every price set or kept: a round whose time came starts with the first. */
  touch: () => void;
  end: () => void;
}

export function useRounds(league: string): Rounds {
  const items = useAllItems() ?? NO_ITEMS;
  const batches = useAllBatches() ?? NO_BATCHES;
  const rates = useLatestSnapshot(league)?.rates;
  const now = useNow();
  const day = useDay();
  const state = useRoundState(league);
  const stock = stockIn(items, batches, league, useSlide(), rates);

  const { bed } = nightAhead(now, day);
  const { usual, most } = roundCounts(now, day);
  const count = Math.min(most, state.asked?.bed === bed ? state.asked.count : usual);
  const planned = rates ? sharedTimes(stock, rates, now, day, count, false) : [];

  // A started round holds its times until nothing in it is left to cut.
  const held = state.times && !isOver(state.times, now) ? state.times : undefined;
  const inHand = held && sharedRounds(stock, held, rates);
  const started = (inHand?.[0]?.cuts.length ?? 0) > 0;
  const all = started && inHand ? inHand : sharedRounds(stock, planned, rates);
  const first = all[0];
  const come = first && first.cuts.length > 0 && first.at <= now + ABOUT_NOW_MS ? first : undefined;
  const current = started ? first : come;

  return {
    now: current,
    started,
    next: all.filter((r) => r !== current && r.cuts.length > 0),
    bed,
    count,
    most,
    ask: (n) => askRounds(league, n, bed),
    start: () => {
      if (!rates) return 0;
      const times = roundTimes(stock, rates, now, day, count, true);
      const cuts = roundsAt(stock, times, rates)[0]?.cuts.length ?? 0;
      if (cuts > 0) startRound(league, times);
      return cuts;
    },
    touch: () => {
      if (come && !started) startRound(league, planned);
    },
    end: () => endRound(league),
  };
}
