// Inventory & sales: which of its views is open, sales imported from the trade site, and an item found by pasting it.
import { useCallback, useEffect, useMemo, useState } from "react";
import { navigate } from "@/app/router";
import type { Item } from "@/domain/batch";
import { itemActive } from "@/domain/item";
import { parseItemText } from "@/domain/item-text/parse";
import { useCrafts } from "@/features/crafts/craft.repo";
import { matchExactItem } from "@/features/items/match";
import { useViewedData } from "@/features/league/lens";
import { refreshIfStale } from "@/features/prices/market";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { useAllVariants } from "@/features/variants/variant.repo";
import { usePageItemPaste } from "@/ui/paste";
import { PageTitle, Panel, Tabs } from "@/ui/primitives";
import { useToast } from "@/ui/toast";
import { useOpenRows } from "@/ui/VirtualList";
import type { StockTab } from "./inventoryFilters";
import { SalesImportPanel } from "./SalesImportPanel";
import { StockTable } from "./StockTable";
import { useSalesImport } from "./useSalesImport";

const NO_ITEMS: Item[] = [];
const TABS: readonly StockTab[] = ["unsold", "sold", "scrapped"];

/** `tab`: the view in the address (`#/inventory/sold`). */
export function InventoryPage({ tab: asked }: { tab?: string }) {
  // The lens decides which league's stock this is; under "All leagues" each
  // league gets its own section and sells against its own snapshot.
  const { items = NO_ITEMS, batches, viewing, all, selected: league } = useViewedData();
  const crafts = useCrafts();
  const variants = useAllVariants();
  const toast = useToast();
  const rows = useOpenRows();
  /** The item the last paste landed on; `n` tells two finds of one item apart. */
  const [found, setFound] = useState<{ id?: string; n: number }>();
  const count = {
    unsold: items.filter(itemActive).length,
    sold: items.filter((i) => i.sale).length,
    scrapped: items.filter((i) => i.scrapped).length,
  };
  // Scrapped is a view only once something has been.
  const tab = TABS.find((t) => t === asked && (t !== "scrapped" || count.scrapped > 0)) ?? "unsold";

  // Sales freeze against the latest snapshot; make sure it is not stale.
  useEffect(() => {
    refreshIfStale(league);
  }, [league]);

  const context = useMemo(() => {
    const craft = new Map((crafts ?? []).map((c) => [c.id, c.name]));
    const variant = new Map((variants ?? []).map((v) => [v.id, v.name]));
    const batch = new Map((batches ?? []).map((b) => [b.id, b.number]));
    return (it: Item) =>
      `${craft.get(it.craftId) ?? "?"} · ${variant.get(it.variantId) ?? "?"} · #${batch.get(it.batchId) ?? "?"}`;
  }, [crafts, variants, batches]);

  // Paste a sold item's export → jump straight to it.
  const onPaste = useCallback(
    (text: string) => {
      const hits = matchExactItem(parseItemText(text), items);
      const hit = hits[0];
      if (!hit) return toast.error("No tracked item matches that paste.");
      navigate({
        view: "inventory",
        tab: hit.sale ? "sold" : hit.scrapped ? "scrapped" : "unsold",
      });
      setFound((f) => ({ id: hit.id, n: (f?.n ?? 0) + 1 }));
      rows.open(hit.id);
      if (hits.length > 1) toast.notify(`${hits.length} items match; showing the first.`);
    },
    [items, toast, rows.open],
  );
  usePageItemPaste(onPaste);
  const imported = useSalesImport();

  return (
    <>
      <PageTitle right={<PriceStrip />}>Inventory &amp; sales</PageTitle>
      <Panel flourish>
        <div className="sales-import__line">
          <button
            type="button"
            className="btn btn--sm sales-import__button"
            title="Records the sales the trade site lists, at their exact times, and corrects the times of those already here. Copy them on its Merchant History with the Profit Forge button (Settings, Scripts), then click here or press Ctrl+V."
            onClick={imported.fromClipboard}
          >
            Import sales
          </button>
          <Tabs<StockTab>
            value={tab}
            onChange={(t) => {
              setFound((f) => f && { n: f.n });
              navigate({ view: "inventory", tab: t });
            }}
            tabs={[
              { id: "unsold", label: "Unsold", count: count.unsold },
              { id: "sold", label: "Sold", count: count.sold },
              ...(count.scrapped > 0
                ? [{ id: "scrapped" as const, label: "Scrapped", count: count.scrapped }]
                : []),
            ]}
          />
        </div>
        {imported.current && <SalesImportPanel current={imported.current} context={context} />}
        <StockTable
          key={found?.n}
          tab={tab}
          items={items}
          batches={batches ?? []}
          crafts={crafts ?? []}
          variants={variants ?? []}
          viewing={viewing}
          all={all}
          rows={rows}
          context={context}
          found={found?.id}
        />
      </Panel>
    </>
  );
}
