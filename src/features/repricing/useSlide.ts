// The price schedule at work on the stock, shared by every reader: each item's price now, and the low end it is counted at.
import type { Batch, Item } from "@/domain/batch";
import { kept } from "@/domain/kept";
import { useAllBatches } from "@/features/batches/batch.repo";
import { useAllItems } from "@/features/items/item.repo";
import { SETTING_KEYS, setSetting, useSetting } from "@/features/settings/settings.repo";
import { useProjectionFloor } from "@/features/summary/projectionFloor";
import { useNow } from "@/ui/useNow";
import { type PriceSchedule, toSchedule } from "./schedule";
import { type PriceNow, priceNowOf, type Slide, slideOf } from "./slide";

const NO_ITEMS: Item[] = [];
const NO_BATCHES: Batch[] = [];

const scheduleOf = kept(toSchedule);
const sharedSlide = kept(slideOf);
const sharedPriceNow = kept(priceNowOf);
const sharedLowEnd = kept((priceNow: PriceNow, floor: number): PriceNow => {
  return (item) => {
    const now = priceNow(item);
    return now === undefined ? undefined : now * floor;
  };
});

export const usePriceSchedule = (): PriceSchedule =>
  scheduleOf(useSetting<unknown>(SETTING_KEYS.priceSchedule, undefined));

/** `undefined` goes back to the built-in schedule. */
export const setPriceSchedule = (schedule: PriceSchedule | undefined) =>
  setSetting(SETTING_KEYS.priceSchedule, schedule && toSchedule(schedule));

export function useSlide(): Slide {
  return sharedSlide(useAllItems() ?? NO_ITEMS, useAllBatches() ?? NO_BATCHES, usePriceSchedule());
}

/** What each unsold item would go for now: its asking price, slid by how long it has waited. */
export function usePriceNow(): PriceNow {
  return sharedPriceNow(useSlide(), useNow());
}

/** What stock counts for where one figure is needed: the low end (Settings → Projections) of its price now. */
export function useLowEnd(): PriceNow {
  return sharedLowEnd(usePriceNow(), useProjectionFloor());
}
