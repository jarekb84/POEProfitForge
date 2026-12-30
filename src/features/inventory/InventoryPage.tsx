// Everything in stock and sold, across crafts: found by name, filtered, sold from its row.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Item } from "@/domain/batch";
import { itemActive } from "@/domain/item";
import { parseItemText } from "@/domain/item-text/parse";
import { useCrafts } from "@/features/crafts/craft.repo";
import { matchExactItem, textMatches } from "@/features/items/match";
import { itemsByLeague } from "@/features/league/league";
import { useViewedData } from "@/features/league/lens";
import { refreshIfStale } from "@/features/prices/market";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { useAllVariants } from "@/features/variants/variant.repo";
import { IconSearch } from "@/ui/icons";
import { usePageItemPaste } from "@/ui/paste";
import { Empty, LeagueHeading, PageTitle, Panel, Tabs } from "@/ui/primitives";
import { useToast } from "@/ui/toast";
import { useOpenRows, VirtualList } from "@/ui/VirtualList";
import { InventoryFilterBar } from "./InventoryFilterBar";
import { InventoryRow } from "./InventoryRow";
import { filterChoices, type InventoryTab, NO_FILTERS, onTab, passes } from "./inventoryFilters";
import { focusFirstSaleCell, SaleColumnsHeader } from "./SaleEntry";
import { SalesImportPanel } from "./SalesImportPanel";
import { useSalesImport } from "./useSalesImport";

type Tab = InventoryTab;

export function InventoryPage() {
  // The lens decides which league's stock this is; under "All leagues" each
  // league gets its own section and sells against its own snapshot.
  const { items, batches, viewing, all, selected: league } = useViewedData();
  const crafts = useCrafts();
  const variants = useAllVariants();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("unsold");
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [highlight, setHighlight] = useState<string>();
  // The row to bring into view once it is in the list (after a paste found it).
  const [reveal, setReveal] = useState<string>();
  const rows = useOpenRows();

  // Sales freeze against the latest snapshot; make sure it is not stale.
  useEffect(() => {
    refreshIfStale(league);
  }, [league]);

  const craftName = useMemo(() => new Map((crafts ?? []).map((c) => [c.id, c.name])), [crafts]);
  const variantName = useMemo(
    () => new Map((variants ?? []).map((v) => [v.id, v.name])),
    [variants],
  );
  const batchNumber = useMemo(
    () => new Map((batches ?? []).map((b) => [b.id, b.number])),
    [batches],
  );

  // Paste a sold item's export → jump straight to it.
  const onPaste = useCallback(
    (text: string) => {
      const parsed = parseItemText(text);
      const hits = matchExactItem(parsed, items ?? []);
      if (hits.length === 0) return toast.error("No tracked item matches that paste.");
      const hit = hits[0];
      if (!hit) return;
      setTab(hit.sale ? "sold" : hit.scrapped ? "scrapped" : "unsold");
      setQ("");
      setFilters(NO_FILTERS);
      setHighlight(hit.id);
      setReveal(hit.id);
      rows.open(hit.id);
      if (hits.length > 1) toast.notify(`${hits.length} items match; showing the first.`);
    },
    [items, toast, rows.open],
  );
  usePageItemPaste(onPaste);
  const imported = useSalesImport();

  // The filters offer what this tab holds: a batch sold out isn't offered on Unsold.
  const tabItems = useMemo(() => (items ?? []).filter((i) => onTab(tab, i)), [items, tab]);
  const choices = useMemo(() => filterChoices(tabItems, filters), [tabItems, filters]);
  const filtered = useMemo(
    () =>
      tabItems
        .filter((i) => passes(i, filters) && textMatches(q, i))
        .sort((a, b) =>
          tab === "sold"
            ? (b.sale?.soldAt ?? "").localeCompare(a.sale?.soldAt ?? "")
            : b.updatedAt.localeCompare(a.updatedAt),
        ),
    [tabItems, tab, filters, q],
  );

  const unsoldCount = (items ?? []).filter(itemActive).length;
  const soldCount = (items ?? []).filter((i) => i.sale).length;
  const scrappedCount = (items ?? []).filter((i) => i.scrapped).length;
  // The scrapped tab exists only once something has been scrapped.
  useEffect(() => {
    if (tab === "scrapped" && scrappedCount === 0) setTab("unsold");
  }, [tab, scrappedCount]);

  const context = (it: Item) =>
    `${craftName.get(it.craftId) ?? "?"} · ${variantName.get(it.variantId) ?? "?"} · #${batchNumber.get(it.batchId) ?? "?"}`;
  const onLeftStock = () => {
    // Sold or scrapped: the next search starts clean.
    setQ("");
    setHighlight(undefined);
  };
  // One section per league under "All leagues"; otherwise the viewed league, unheaded.
  const sections = useMemo(
    () =>
      all
        ? [...itemsByLeague(filtered, batches ?? [])].filter(([, list]) => list.length > 0)
        : viewing
          ? [[viewing, filtered] as [string, Item[]]]
          : [],
    [all, viewing, filtered, batches],
  );

  return (
    <>
      <PageTitle right={<PriceStrip />}>Inventory &amp; sales</PageTitle>
      <Panel flourish>
        <div className="row mb">
          <span className="row grow" style={{ position: "relative" }}>
            <IconSearch style={{ position: "absolute", left: 9, color: "var(--text-dim)" }} />
            <input
              className="input grow"
              style={{ paddingLeft: 30 }}
              placeholder="Search names and modifiers… or paste an item from your sales history"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setHighlight(undefined);
              }}
              onKeyDown={(e) => {
                // Tab skips the filter selects and lands in the first row's exalt cell.
                if (e.key === "Tab" && !e.shiftKey && tab === "unsold" && focusFirstSaleCell())
                  e.preventDefault();
              }}
            />
          </span>
          <InventoryFilterBar
            filters={filters}
            onChange={setFilters}
            choices={choices}
            crafts={crafts ?? []}
            variants={variants ?? []}
            batches={batches ?? []}
            allLeagues={all}
          />
        </div>
        <div className="sales-import__line">
          <button
            type="button"
            className="btn btn--sm sales-import__button"
            title="Records the sales the trade site lists, at their exact times, and corrects the times of those already here. Copy them on its Merchant History with the Profit Forge button (Settings, Scripts), then click here or press Ctrl+V."
            onClick={imported.fromClipboard}
          >
            Import sales
          </button>
          <Tabs<Tab>
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "unsold", label: "Unsold", count: unsoldCount },
              { id: "sold", label: "Sold", count: soldCount },
              ...(scrappedCount > 0
                ? [{ id: "scrapped" as const, label: "Scrapped", count: scrappedCount }]
                : []),
            ]}
          />
        </div>
        {imported.current && <SalesImportPanel current={imported.current} context={context} />}
        {filtered.length === 0 && (
          <Empty
            title={
              tab === "unsold"
                ? "Nothing waiting to sell"
                : tab === "sold"
                  ? "No sales yet"
                  : "Nothing scrapped"
            }
          />
        )}
        {sections.map(([sectionLeague, list]) => (
          <LeagueSection
            key={sectionLeague}
            league={sectionLeague}
            heading={all}
            items={list}
            tab={tab}
            highlight={highlight}
            reveal={reveal}
            onRevealed={() => setReveal(undefined)}
            rows={rows}
            context={context}
            onLeftStock={onLeftStock}
          />
        ))}
      </Panel>
    </>
  );
}

const itemKey = (it: Item) => it.id;

/** One league's rows. Its sale-time snapshot is that league's latest, never another's. */
function LeagueSection({
  league,
  heading,
  items,
  tab,
  highlight,
  reveal,
  onRevealed,
  rows,
  context,
  onLeftStock,
}: {
  league: string;
  heading: boolean;
  items: Item[];
  tab: Tab;
  highlight: string | undefined;
  reveal: string | undefined;
  onRevealed: () => void;
  rows: ReturnType<typeof useOpenRows>;
  context: (it: Item) => string;
  onLeftStock: () => void;
}) {
  const snapshot = useLatestSnapshot(league);
  return (
    <div>
      {heading && <LeagueHeading league={league} />}
      {tab === "unsold" && items.length > 0 && <SaleColumnsHeader />}
      <VirtualList
        items={items}
        getKey={itemKey}
        estimateSize={44}
        gap={4}
        reveal={reveal}
        onRevealed={onRevealed}
        renderItem={(it) => (
          <InventoryRow
            item={it}
            snapshot={snapshot}
            highlighted={it.id === highlight}
            open={rows.isOpen(it.id)}
            onToggle={() => rows.toggle(it.id)}
            context={context(it)}
            onLeftStock={onLeftStock}
          />
        )}
      />
    </div>
  );
}
