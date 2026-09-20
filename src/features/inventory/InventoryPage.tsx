import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { href } from "@/app/router";
import type { Item, PriceSnapshot } from "@/domain/entities";
import { itemActive, itemTotalCost } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import {
  CHAOS,
  type CurrencyName,
  currencyAbbrev,
  DIVINE,
  EXALTED,
  type Money,
} from "@/domain/money";
import { useCrafts } from "@/features/crafts/craft.repo";
import { GradePill } from "@/features/grading/GradeView";
import { ItemDossier, ScrapButton } from "@/features/items/ItemDossier";
import { ItemTitle, TierQualityPill } from "@/features/items/ItemView";
import { recordSale, undoSale, unscrapItem } from "@/features/items/item.repo";
import { matchExactItem, textMatches } from "@/features/items/match";
import { itemsByLeague } from "@/features/league/league";
import { useViewedData } from "@/features/league/lens";
import { refreshIfStale } from "@/features/prices/market";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { useAllVariants } from "@/features/variants/variant.repo";
import { IconSearch } from "@/ui/icons";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { usePageItemPaste } from "@/ui/paste";
import {
  CurrencyIcon,
  Empty,
  LeagueHeading,
  ListRow,
  PageTitle,
  Panel,
  Pill,
  relativeTime,
  Tabs,
} from "@/ui/primitives";
import { useToast } from "@/ui/toast";

type Tab = "unsold" | "sold" | "scrapped";

export function InventoryPage() {
  // The lens decides which league's stock this is; under "All leagues" each
  // league gets its own section and sells against its own snapshot.
  const { items, batches, viewing, all, selected: league } = useViewedData();
  const crafts = useCrafts();
  const variants = useAllVariants();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("unsold");
  const [q, setQ] = useState("");
  const [craftFilter, setCraftFilter] = useState("");
  const [variantFilter, setVariantFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [gradeFilter, setGradeFilter] = useState("");
  const [highlight, setHighlight] = useState<string>();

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
      setCraftFilter("");
      setHighlight(hit.id);
      if (hits.length > 1) toast.notify(`${hits.length} items match; showing the first.`);
    },
    [items, toast],
  );
  usePageItemPaste(onPaste);

  const filtered = useMemo(() => {
    const list = (items ?? []).filter((i) =>
      tab === "sold" ? !!i.sale : tab === "scrapped" ? !!i.scrapped : itemActive(i),
    );
    return list
      .filter((i) => !craftFilter || i.craftId === craftFilter)
      .filter((i) => !variantFilter || i.variantId === variantFilter)
      .filter((i) => !batchFilter || i.batchId === batchFilter)
      .filter((i) => !gradeFilter || (i.grade?.label ?? "ungraded") === gradeFilter)
      .filter((i) => textMatches(q, i))
      .sort((a, b) =>
        tab === "sold"
          ? (b.sale?.soldAt ?? "").localeCompare(a.sale?.soldAt ?? "")
          : b.updatedAt.localeCompare(a.updatedAt),
      );
  }, [items, tab, craftFilter, variantFilter, batchFilter, gradeFilter, q]);

  const gradeOptions = useMemo(
    () => [...new Set((items ?? []).map((i) => i.grade?.label ?? "ungraded"))].sort(),
    [items],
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
  const onSold = () => {
    // The next search starts clean.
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
          <select
            className="input"
            value={craftFilter}
            onChange={(e) => {
              setCraftFilter(e.target.value);
              setVariantFilter("");
              setBatchFilter("");
            }}
          >
            <option value="">All crafts</option>
            {(crafts ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {craftFilter && (
            <select
              className="input"
              value={variantFilter}
              onChange={(e) => setVariantFilter(e.target.value)}
            >
              <option value="">All variants</option>
              {(variants ?? [])
                .filter((v) => v.craftId === craftFilter)
                .map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
            </select>
          )}
          {craftFilter && (
            <select
              className="input"
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
            >
              <option value="">All batches</option>
              {(batches ?? [])
                .filter((b) => b.craftId === craftFilter)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    #{b.number}
                    {b.label ? ` ${b.label}` : ""}
                    {all ? ` · ${b.league}` : ""}
                  </option>
                ))}
            </select>
          )}
          <select
            className="input"
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
          >
            <option value="">Any grade</option>
            {gradeOptions.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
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
            context={context}
            onSold={onSold}
          />
        ))}
      </Panel>
    </>
  );
}

/** One league's rows. Its sale-time snapshot is that league's latest, never another's. */
function LeagueSection({
  league,
  heading,
  items,
  tab,
  highlight,
  context,
  onSold,
}: {
  league: string;
  heading: boolean;
  items: Item[];
  tab: Tab;
  highlight: string | undefined;
  context: (it: Item) => string;
  onSold: () => void;
}) {
  const snapshot = useLatestSnapshot(league);
  return (
    <div>
      {heading && <LeagueHeading league={league} />}
      {tab === "unsold" && items.length > 0 && <SaleColumnsHeader />}
      <div className="list">
        {items.map((it) => (
          <InventoryRow
            key={it.id}
            item={it}
            snapshot={snapshot}
            highlighted={it.id === highlight}
            context={context(it)}
            onSold={onSold}
          />
        ))}
      </div>
    </div>
  );
}

function InventoryRow({
  item,
  snapshot,
  highlighted,
  context,
  onSold,
}: {
  item: Item;
  snapshot: PriceSnapshot | undefined;
  highlighted: boolean;
  context: string;
  onSold: () => void;
}) {
  const [open, setOpen] = useState(highlighted);
  const shown = item.result ?? item.base;
  const cost = itemTotalCost(item);
  const profit = item.sale ? item.sale.price.divine - cost : item.scrapped ? -cost : undefined;

  return (
    <div style={highlighted ? { outline: "2px solid var(--gold)", borderRadius: 6 } : undefined}>
      <ListRow
        open={open}
        onToggle={() => setOpen((o) => !o)}
        className={item.scrapped ? "lrow--scrapped" : undefined}
        detail={
          <ItemDossier
            item={item}
            actions={
              <>
                {item.sale && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => undoSale(item.id)}
                  >
                    Undo sale
                  </button>
                )}
                {item.scrapped && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => unscrapItem(item.id)}
                    title="Put it back in play"
                  >
                    Unscrap
                  </button>
                )}
                {itemActive(item) && <ScrapButton itemId={item.id} />}
                <a
                  className="btn btn--ghost btn--sm"
                  href={href({ view: "batch", batchId: item.batchId })}
                >
                  Open batch
                </a>
              </>
            }
          />
        }
        actions={
          itemActive(item) ? (
            <SaleEntry item={item} snapshot={snapshot} autoFocus={highlighted} onSold={onSold} />
          ) : undefined
        }
        alwaysShowActions
      >
        <ItemTitle item={shown} />
        <GradePill grade={item.grade} />
        {item.result && <TierQualityPill item={item.result} />}
        {!item.result && <Pill tone="muted">base only</Pill>}
        <span className="lrow__meta">{context}</span>
        <span className="lrow__meta" title="Total cost, frozen">
          cost <MoneyText divine={cost} />
        </span>
        {item.sale ? (
          <>
            <span className="lrow__meta">
              <MoneyAsPaid money={item.sale.price} divine={item.sale.price.divine} /> ·{" "}
              {relativeTime(item.sale.soldAt)}
            </span>
            {profit !== undefined && (
              <Pill tone={profit >= 0 ? "gain" : "loss"}>
                <MoneyText divine={profit} signed tone="none" /> {profit >= 0 ? "Profit" : "Loss"}
              </Pill>
            )}
          </>
        ) : item.scrapped ? (
          <>
            <span className="lrow__meta">scrapped · {relativeTime(item.scrapped.at)}</span>
            {profit !== undefined && (
              <Pill tone="loss">
                <MoneyText divine={profit} signed tone="none" /> Loss
              </Pill>
            )}
          </>
        ) : (
          <span className="lrow__meta">
            {relativeTime(item.resultCapturedAt ?? item.acquiredAt)}
          </span>
        )}
      </ListRow>
    </div>
  );
}

/** The sale columns, in this order. One amount in one of them is the sale. */
const SALE_COLUMNS: CurrencyName[] = [EXALTED, CHAOS, DIVINE];
const SALE_CELL_WIDTH = 64;

/** Orb icons over the three amount columns; sits above the unsold list. */
function SaleColumnsHeader() {
  return (
    <div className="sale-head" aria-hidden>
      {SALE_COLUMNS.map((c) => (
        <span key={c} className="sale-head__cell" style={{ width: SALE_CELL_WIDTH }}>
          <CurrencyIcon currency={c} size={18} />
        </span>
      ))}
      <span className="sale-head__cell" style={{ width: 54 }} />
    </div>
  );
}

/** Focuses the first unsold row's exalt cell — where Tab from the search box lands. */
function focusFirstSaleCell(): boolean {
  const el = document.querySelector<HTMLInputElement>(`[data-sale-cell="${SALE_COLUMNS[0]}"]`);
  el?.focus();
  return el !== null;
}

/**
 * Three amount cells — exalt · chaos · divine. Typing in one disables the
 * other two, so Tab lands on Sold; Enter in any cell sells. The sale-time
 * snapshot is the current one (shown in the page header, editable there);
 * it is frozen against the sale on confirm.
 */
function SaleEntry({
  item,
  snapshot,
  autoFocus,
  onSold,
}: {
  item: Item;
  snapshot: PriceSnapshot | undefined;
  autoFocus: boolean;
  onSold: () => void;
}) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [currency, setCurrency] = useState<CurrencyName>();
  const firstRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) firstRef.current?.focus();
  }, [autoFocus]);

  const amount = Number.parseFloat(text);
  const money: Money | undefined =
    currency && Number.isFinite(amount) && amount > 0 ? { amount, currency } : undefined;

  const submit = async () => {
    if (!money) return;
    if (!snapshot) return toast.error("No price snapshot — refresh prices first.");
    try {
      await recordSale(item.id, money, snapshot);
      toast.notify("Sold.");
      onSold();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <span className="row" style={{ gap: 4 }}>
      {SALE_COLUMNS.map((c, i) => (
        <input
          key={c}
          ref={i === 0 ? firstRef : undefined}
          data-sale-cell={c}
          className="input input--sm input--num"
          style={{ width: SALE_CELL_WIDTH }}
          inputMode="decimal"
          placeholder={currencyAbbrev(c)}
          title={`Sold for … ${c}`}
          value={currency === c ? text : ""}
          disabled={currency !== undefined && currency !== c}
          onChange={(e) => {
            setText(e.target.value);
            setCurrency(e.target.value ? c : undefined);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            } else if (e.key === "Escape") {
              setText("");
              setCurrency(undefined);
            }
          }}
        />
      ))}
      <button
        type="button"
        className="btn btn--sm btn--primary"
        style={{ minWidth: 54 }}
        onClick={submit}
        disabled={!money}
      >
        Sold
      </button>
    </span>
  );
}
