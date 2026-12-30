// Pricing one opened item: the build in view, its searches, what to do next, and the price once chosen.
import { useMemo, useState } from "react";
import type { Item, PriceBasis } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import type { ParsedItem } from "@/domain/item-text/types";
import { type Money, toDivine } from "@/domain/money";
import { currentExpected } from "@/features/items/expected";
import { setExpectedPrice, setMustHaves } from "@/features/items/item.repo";
import { useGuarded } from "@/ui/toast";
import { useMarketPage } from "./market.repo";
import { offersOf } from "./offers";
import { type SearchRow, searchKey, searchRows } from "./searches";
import {
  type BuildGuide,
  basisOf,
  guideWith,
  inView,
  leadOf,
  type PriceGuide,
  usePriceGuide,
} from "./usePriceGuide";

/** The one button that comes next, in gold. */
type NextStep = "check" | "paste" | "ask";

export interface ItemPricing {
  guide?: PriceGuide;
  /** The build in view: its weights and must-haves are on the result. */
  shown?: BuildGuide;
  show: (buildId: string) => void;
  rows: SearchRow[];
  /** The one that would pay the most of those in force: what the price field starts from. */
  lead?: BuildGuide;
  next?: NextStep;
  /** Its search was opened, and its page isn't in yet. */
  opened: boolean;
  onOpened: () => void;
  /** A page was just kept, for this build: the price is next. */
  onRead: (pageId: string, buildId: string) => void;
  /** The page just read gives a price: the cursor goes there. */
  justRead: boolean;
  clearRead: () => void;
  /** Nothing to suggest on arriving: the check has the focus. */
  checkFirst: boolean;
  /** Compare by an earlier search again: its build, its must-haves. */
  pick: (row: SearchRow) => void;
  /** Ask this price, as `of` suggests it. */
  ask: (price: Money, of?: BuildGuide) => void;
  /** Why a price typed by hand is what it is. */
  basisFor: (divine: number) => PriceBasis | undefined;
}

export function useItemPricing({
  item,
  craft,
  own,
  arriving,
  onPriced,
}: {
  item: Item;
  craft: Craft | undefined;
  /** The user's own items for sale. */
  own: readonly ParsedItem[];
  /** Just opened to be priced. */
  arriving: boolean;
  onPriced?: () => void;
}): ItemPricing {
  const guide = usePriceGuide(item, craft, own);
  const guarded = useGuarded();
  const [picked, setPicked] = useState<string>();
  const [pickedRow, setPickedRow] = useState<string>();
  const [readId, setReadId] = useState<string>();
  const [openedKey, setOpenedKey] = useState<string>();
  const asked = currentExpected(item);
  const basis = asked?.basis;
  const shown = guide && inView(guide.builds, picked, basis);
  const shownId = shown?.build.id ?? "";
  const kept = useMarketPage(
    item.checked?.[shownId] ?? (basis?.buildId === shownId ? basis?.rungs[0] : undefined),
  );
  const parsed = item.result;
  const rows = useMemo(() => {
    if (!guide || !shown || !parsed) return [];
    const { builds, snapshot } = guide;
    const by = { item: parsed, own, rates: snapshot.rates, now: Date.now() };
    return searchRows({
      item,
      parsed,
      builds,
      shown,
      kept,
      // A page just read is the search in force, until another is chosen.
      picked: pickedRow ?? basis?.rungs[0],
      withNeeds: (g, needs, only) => {
        const { league } = guide;
        const market = only
          ? { pages: [only], offers: offersOf([only], g.build, { league, ...by }) }
          : g;
        return guideWith(g.build, needs, market, by, only?.query);
      },
    });
  }, [guide, shown, parsed, item, kept, own, pickedRow, basis]);
  const lit = rows.find((r) => r.on);
  // The search in force: the row's, a property added on the site included.
  const current = lit?.guide ?? shown;

  // Only builds with a row: a price nobody can see the reason of isn't offered.
  const lead =
    guide &&
    leadOf(
      guide.builds.flatMap((b) =>
        b === shown ? (current ?? []) : rows.some((r) => r.guide === b) ? b : [],
      ),
    );
  const key = shown && searchKey(shownId, shown.needs);
  const opened = key !== undefined && openedKey === key;
  const next = (): NextStep | undefined => {
    if (!shown || asked) return undefined;
    if (opened) return "paste";
    if (lead?.suggestion) return "ask";
    return shown.score > 0 ? "check" : undefined;
  };
  return {
    guide,
    shown: current,
    show: setPicked,
    rows,
    lead,
    next: next(),
    opened,
    onOpened: () => setOpenedKey(key),
    onRead: (pageId, buildId) => {
      setReadId(pageId);
      setPicked(buildId);
      setPickedRow(pageId);
      setOpenedKey(undefined);
    },
    justRead: rows.some((r) => r.page?.id === readId && r.guide.suggestion !== undefined),
    clearRead: () => setReadId(undefined),
    checkFirst: arriving && lead !== undefined && lead.score > 0 && !lead.suggestion && !asked,
    pick: ({ guide: g, on, key: row }) => {
      setPicked(g.build.id);
      setPickedRow(row);
      if (on || !guide) return;
      const ids = guide.builds.map((b) => b.build.id);
      const needs = g.needs.map(({ id, min }) => ({ id, min }));
      void guarded(() => setMustHaves(item.id, ids, needs));
    },
    ask: (price, of) => {
      if (!guide) return;
      const why = basisOf(of ?? lead, toDivine(price, guide.snapshot.rates));
      void guarded(() => setExpectedPrice(item.id, price, guide.snapshot, why));
      onPriced?.();
    },
    basisFor: (divine) => basisOf(lead, divine),
  };
}
