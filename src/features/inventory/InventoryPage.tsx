// Inventory & sales: which of its views is open, sales imported from the trade site, and an item found by pasting it.
import { useCallback, useEffect, useMemo, useState } from "react";
import { navigate } from "@/app/router";
import type { Batch, Item } from "@/domain/batch";
import { itemActive } from "@/domain/item";
import { parseItemText } from "@/domain/item-text/parse";
import { useCrafts } from "@/features/crafts/craft.repo";
import { currentExpected } from "@/features/items/expected";
import { matchExactItem } from "@/features/items/match";
import { useViewedData } from "@/features/league/lens";
import { refreshIfStale } from "@/features/prices/market";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { RepriceView } from "@/features/repricing/RepriceView";
import { useRounds } from "@/features/repricing/useRounds";
import { useAllVariants } from "@/features/variants/variant.repo";
import { usePageItemPaste } from "@/ui/paste";
import { PageTitle, Panel, Tabs } from "@/ui/primitives";
import { useToast } from "@/ui/toast";
import { useOpenRows } from "@/ui/VirtualList";
import { ImportSalesButton } from "./ImportSales";
import type { StockTab } from "./inventoryFilters";
import { SalesImportPanel } from "./SalesImportPanel";
import { StockTable } from "./StockTable";
import { useSalesImport } from "./useSalesImport";

const NO_ITEMS: Item[] = [];
const NO_BATCHES: Batch[] = [];
type Tab = "reprice" | StockTab;
const TABS: readonly Tab[] = ["reprice", "unsold", "sold", "scrapped"];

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
  const tab =
    TABS.find((t) => t === asked && (t !== "scrapped" || count.scrapped > 0)) ?? "reprice";
  const due = useRounds((all ? league : viewing) ?? "").now?.cuts.length;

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

  const show = useCallback(
    (id: string, t: Tab) => {
      navigate({ view: "inventory", tab: t === "reprice" ? undefined : t });
      setFound((f) => ({ id, n: (f?.n ?? 0) + 1 }));
      if (t !== "reprice") rows.open(id);
    },
    [rows.open],
  );
  // Paste an item's text → jump straight to it: its tile while repricing, else its row.
  const onPaste = useCallback(
    (text: string) => {
      const hits = matchExactItem(parseItemText(text), items);
      const hit = hits[0];
      if (!hit) return toast.error("No tracked item matches that paste.");
      const onShelf = tab === "reprice" && hit.result && currentExpected(hit);
      show(hit.id, hit.sale ? "sold" : hit.scrapped ? "scrapped" : onShelf ? tab : "unsold");
      if (hits.length > 1) toast.notify(`${hits.length} items match; showing the first.`);
    },
    [items, toast, tab, show],
  );
  usePageItemPaste(onPaste);
  const imported = useSalesImport();

  return (
    <>
      <PageTitle right={<PriceStrip />}>Inventory &amp; sales</PageTitle>
      <Panel flourish>
        <div className="sales-import__line">
          <ImportSalesButton className="sales-import__button" />
          <Tabs<Tab>
            value={tab}
            onChange={(t) => {
              setFound((f) => f && { n: f.n });
              navigate({ view: "inventory", tab: t === "reprice" ? undefined : t });
            }}
            tabs={[
              { id: "reprice", label: "Reprice", count: due },
              { id: "unsold", label: "Unsold", count: count.unsold },
              { id: "sold", label: "Sold", count: count.sold },
              ...(count.scrapped > 0
                ? [{ id: "scrapped" as const, label: "Scrapped", count: count.scrapped }]
                : []),
            ]}
          />
        </div>
        {imported.current && <SalesImportPanel current={imported.current} context={context} />}
        {tab === "reprice" ? (
          <RepriceView
            key={found?.n}
            items={items}
            batches={batches ?? NO_BATCHES}
            viewing={viewing}
            all={all}
            found={found?.id}
            onOpen={(item) => show(item.id, "unsold")}
          />
        ) : (
          <StockTable
            key={found?.n}
            tab={tab}
            items={items}
            batches={batches ?? NO_BATCHES}
            crafts={crafts ?? []}
            variants={variants ?? []}
            viewing={viewing}
            all={all}
            rows={rows}
            context={context}
            found={found?.id}
          />
        )}
      </Panel>
    </>
  );
}
