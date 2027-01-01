// The stock as a table: searched, filtered, each row sold or opened in place. A league at a time.
import { useMemo, useState } from "react";
import type { Batch, Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { textMatches } from "@/features/items/match";
import { itemsByLeague } from "@/features/league/league";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { IconSearch } from "@/ui/icons";
import { Empty, LeagueHeading } from "@/ui/primitives";
import { type useOpenRows, VirtualList } from "@/ui/VirtualList";
import { InventoryFilterBar } from "./InventoryFilterBar";
import { InventoryRow } from "./InventoryRow";
import { filterChoices, NO_FILTERS, onTab, passes, type StockTab } from "./inventoryFilters";
import { focusFirstSaleCell, SaleColumnsHeader } from "./SaleEntry";

const EMPTY: Record<StockTab, string> = {
  unsold: "Nothing waiting to sell",
  sold: "No sales yet",
  scrapped: "Nothing scrapped",
};

/** `found`: the item a paste landed on. The page gives each find a new key, so search and filters start clean. */
export function StockTable({
  tab,
  items,
  batches,
  crafts,
  variants,
  viewing,
  all,
  rows,
  context,
  found,
}: {
  tab: StockTab;
  items: Item[];
  batches: Batch[];
  crafts: Craft[];
  variants: Variant[];
  viewing: string | undefined;
  /** Every league: one section each, selling against its own snapshot. */
  all: boolean;
  rows: ReturnType<typeof useOpenRows>;
  context: (it: Item) => string;
  found?: string;
}) {
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [highlight, setHighlight] = useState(found);
  // The row to bring into view once it is in the list.
  const [reveal, setReveal] = useState(found);

  // The filters offer what this tab holds: a batch sold out isn't offered on Unsold.
  const tabItems = useMemo(() => items.filter((i) => onTab(tab, i)), [items, tab]);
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
  const sections = useMemo(
    () =>
      all
        ? [...itemsByLeague(filtered, batches)].filter(([, list]) => list.length > 0)
        : viewing
          ? [[viewing, filtered] as [string, Item[]]]
          : [],
    [all, viewing, filtered, batches],
  );
  const onLeftStock = () => {
    // Sold or scrapped: the next search starts clean.
    setQ("");
    setHighlight(undefined);
  };

  return (
    <>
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
          crafts={crafts}
          variants={variants}
          batches={batches}
          allLeagues={all}
        />
      </div>
      {filtered.length === 0 && <Empty title={EMPTY[tab]} />}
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
  tab: StockTab;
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
