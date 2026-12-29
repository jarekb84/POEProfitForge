// Pricing a finished batch: its items in the order they were crafted (or best first), one open at a time, the suggestion before any search.
import { useCallback, useEffect, useMemo, useState } from "react";
import { href } from "@/app/router";
import type { Batch, Item } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import { itemActive } from "@/domain/item";
import { setBatchStage } from "@/features/batches/batch.repo";
import { currentExpected } from "@/features/items/expected";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { SETTING_KEYS, setSetting, useSetting } from "@/features/settings/settings.repo";
import { useKnowledge } from "@/knowledge/ready";
import { Empty, Panel } from "@/ui/primitives";
import { VirtualList } from "@/ui/VirtualList";
import { PricingRow } from "./PricingRow";
import { useBuildMarkets, useOwnForSale } from "./useBuildMarkets";
import { type BuildGuide, buildGuides } from "./usePriceGuide";

const itemKey = (r: PricedRow) => r.item.id;

interface PricedRow {
  item: Item;
  builds: BuildGuide[];
}

export function PricingStage({
  batch,
  craft,
  items,
}: {
  batch: Batch;
  craft: Craft;
  items: Item[];
}) {
  const ready = useKnowledge();
  const rates = useLatestSnapshot(batch.league)?.rates;
  const markets = useBuildMarkets(craft, batch.league, rates);
  const own = useOwnForSale();
  const weighted = craft.builds?.find((b) => b.weights);
  const bestFirst = useSetting<boolean>(SETTING_KEYS.pricingBestFirst, false);
  const rows = useMemo(() => {
    const now = Date.now();
    const scored = items.filter(itemActive).flatMap((item): PricedRow[] => {
      if (!item.result) return [];
      const builds =
        ready && rates
          ? buildGuides(craft, item.result, markets, own, rates, now, item.mustHaves)
          : [];
      return [{ item, builds }];
    });
    if (!bestFirst) return scored;
    // One build's scale for the order: scores of different builds don't compare.
    const rank = (r: PricedRow) =>
      r.builds.find((b) => b.build.id === weighted?.id)?.score ?? r.item.grade?.score ?? 0;
    return scored.sort((a, b) => rank(b) - rank(a));
  }, [items, craft, markets, own, rates, ready, weighted?.id, bestFirst]);

  const isPriced = (r: PricedRow) => currentExpected(r.item) !== undefined;
  const priced = rows.filter(isPriced).length;
  const waiting = items.filter((i) => itemActive(i) && !i.result).length;

  const [openId, setOpenId] = useState<string>();
  const [focusId, setFocusId] = useState<string>();
  const [reveal, setReveal] = useState<string>();
  // Only its own request: a row just left may report late, and the next one still needs the cursor.
  const clearFocus = (id: string) => setFocusId((now) => (now === id ? undefined : now));
  const open = useCallback((id: string | undefined) => {
    setOpenId(id);
    setFocusId(id);
    setReveal(id);
  }, []);
  // Arriving to price: the first one without a price is open, cursor in place.
  const [started, setStarted] = useState(false);
  const first = rows.find((r) => !isPriced(r))?.item.id;
  useEffect(() => {
    if (started || !ready || rows.length === 0) return;
    setStarted(true);
    open(first);
  }, [started, ready, rows.length, first, open]);

  const next = (id: string) => {
    const at = rows.findIndex((r) => r.item.id === id);
    const after = [...rows.slice(at + 1), ...rows.slice(0, at)];
    open(after.find((r) => !isPriced(r))?.item.id);
  };

  return (
    <Panel
      flourish
      title="Price"
      right={
        <div className="row">
          <span className="subtle">
            {priced} of {rows.length} priced
          </span>
          <button
            type="button"
            className={`btn btn--sm ${bestFirst ? "" : "btn--ghost"}`}
            aria-pressed={bestFirst}
            title={
              bestFirst
                ? "Highest score first. Click for the order you added them, as in crafting."
                : "In the order you added them, as in crafting. Click for the highest score first."
            }
            onClick={() => void setSetting(SETTING_KEYS.pricingBestFirst, !bestFirst)}
          >
            Best first
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setBatchStage(batch.id, "crafting")}
          >
            Back to crafting
          </button>
          <button
            type="button"
            className={`btn ${priced === rows.length ? "btn--primary" : ""}`}
            onClick={() => setBatchStage(batch.id, "done")}
            title="Close the batch; items stay in inventory until sold"
          >
            Close batch
          </button>
        </div>
      }
    >
      {!weighted && (
        <div className="subtle mb" style={{ fontSize: 12.5 }}>
          Give one of this craft’s builds{" "}
          <a href={href({ view: "craft", craftId: craft.id, tab: "builds" })}>weights</a> and each
          item gets a score and a suggested price. Until then: the saved searches it matches, and
          its grade.
        </div>
      )}
      {waiting > 0 && (
        <div className="warn mb" style={{ fontSize: 12 }}>
          {waiting} item{waiting === 1 ? " has" : "s have"} no result yet: paste it in crafting
          first.
        </div>
      )}
      {rows.length === 0 && <Empty title="Nothing left to price" />}
      <VirtualList
        items={rows}
        getKey={itemKey}
        estimateSize={44}
        gap={4}
        reveal={reveal}
        onRevealed={() => setReveal(undefined)}
        renderItem={(r) => (
          <PricingRow
            item={r.item}
            builds={r.builds}
            open={openId === r.item.id}
            onToggle={() => (openId === r.item.id ? setOpenId(undefined) : open(r.item.id))}
            focus={focusId === r.item.id}
            onFocused={() => clearFocus(r.item.id)}
            onPriced={() => next(r.item.id)}
          />
        )}
      />
    </Panel>
  );
}
