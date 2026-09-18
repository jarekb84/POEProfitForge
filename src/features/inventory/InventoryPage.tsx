import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { href } from "@/app/router";
import type { Item, PriceSnapshot } from "@/domain/entities";
import { itemTotalCost } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import { DIVINE, type Money } from "@/domain/money";
import { useAllBatches } from "@/features/batches/batch.repo";
import { useCrafts } from "@/features/crafts/craft.repo";
import { GradeExplain, GradePill } from "@/features/grading/GradeView";
import { ItemDetail, ItemTitle } from "@/features/items/ItemView";
import { recordSale, undoSale, useAllItems } from "@/features/items/item.repo";
import { matchExactItem, textMatches } from "@/features/items/match";
import { refreshIfStale } from "@/features/prices/market";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { useLeague } from "@/features/settings/settings.repo";
import { useAllVariants } from "@/features/variants/variant.repo";
import { IconSearch } from "@/ui/icons";
import { MoneyAsPaid, MoneyInput, MoneyText } from "@/ui/money";
import { usePageItemPaste } from "@/ui/paste";
import { Empty, ListRow, PageTitle, Panel, Pill, relativeTime, Tabs } from "@/ui/primitives";
import { useToast } from "@/ui/toast";

type Tab = "unsold" | "sold";

export function InventoryPage() {
  const items = useAllItems();
  const crafts = useCrafts();
  const variants = useAllVariants();
  const batches = useAllBatches();
  const snapshot = useLatestSnapshot();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("unsold");
  const [q, setQ] = useState("");
  const [craftFilter, setCraftFilter] = useState("");
  const [variantFilter, setVariantFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [gradeFilter, setGradeFilter] = useState("");
  const [highlight, setHighlight] = useState<string>();
  const league = useLeague();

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
      setTab(hit.sale ? "sold" : "unsold");
      setQ("");
      setCraftFilter("");
      setHighlight(hit.id);
      if (hits.length > 1) toast.notify(`${hits.length} items match; showing the first.`);
    },
    [items, toast],
  );
  usePageItemPaste(onPaste);

  const filtered = useMemo(() => {
    const list = (items ?? []).filter((i) => (tab === "sold" ? !!i.sale : !i.sale));
    return list
      .filter((i) => !craftFilter || i.craftId === craftFilter)
      .filter((i) => !variantFilter || i.variantId === variantFilter)
      .filter((i) => !batchFilter || i.batchId === batchFilter)
      .filter((i) => !gradeFilter || (i.grade?.threshold ?? "ungraded") === gradeFilter)
      .filter((i) => textMatches(q, i))
      .sort((a, b) =>
        tab === "sold"
          ? (b.sale?.soldAt ?? "").localeCompare(a.sale?.soldAt ?? "")
          : b.updatedAt.localeCompare(a.updatedAt),
      );
  }, [items, tab, craftFilter, variantFilter, batchFilter, gradeFilter, q]);

  const gradeOptions = useMemo(
    () => [...new Set((items ?? []).map((i) => i.grade?.threshold ?? "ungraded"))].sort(),
    [items],
  );

  const unsoldCount = (items ?? []).filter((i) => !i.sale).length;
  const soldCount = (items ?? []).length - unsoldCount;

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
          ]}
        />
        {filtered.length === 0 && (
          <Empty title={tab === "unsold" ? "Nothing waiting to sell" : "No sales yet"} />
        )}
        <div className="list">
          {filtered.map((it) => (
            <InventoryRow
              key={it.id}
              item={it}
              snapshot={snapshot}
              highlighted={it.id === highlight}
              context={`${craftName.get(it.craftId) ?? "?"} · ${variantName.get(it.variantId) ?? "?"} · #${batchNumber.get(it.batchId) ?? "?"}`}
            />
          ))}
        </div>
      </Panel>
    </>
  );
}

function InventoryRow({
  item,
  snapshot,
  highlighted,
  context,
}: {
  item: Item;
  snapshot: PriceSnapshot | undefined;
  highlighted: boolean;
  context: string;
}) {
  const [open, setOpen] = useState(highlighted);
  const shown = item.result ?? item.base;
  const cost = itemTotalCost(item);
  const profit = item.sale ? item.sale.price.divine - cost : undefined;

  return (
    <div style={highlighted ? { outline: "2px solid var(--gold)", borderRadius: 6 } : undefined}>
      <ListRow
        open={open}
        onToggle={() => setOpen((o) => !o)}
        detail={
          <div className="grid-2">
            <div>
              <ItemDetail item={shown} />
            </div>
            <div className="stack">
              {item.grade && <GradeExplain grade={item.grade} />}
              <div className="row row--wrap" style={{ gap: 12 }}>
                <span className="subtle">
                  cost <MoneyText divine={cost} />
                </span>
                {item.sale && (
                  <>
                    <span className="subtle">
                      sold for{" "}
                      <MoneyAsPaid money={item.sale.price} divine={item.sale.price.divine} /> ={" "}
                      <MoneyText divine={item.sale.price.divine} /> on{" "}
                      {new Date(item.sale.soldAt).toLocaleDateString()}
                    </span>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => undoSale(item.id)}
                    >
                      Undo sale
                    </button>
                  </>
                )}
                <a
                  className="btn btn--ghost btn--sm"
                  href={href({ view: "batch", batchId: item.batchId })}
                >
                  Open batch
                </a>
              </div>
            </div>
          </div>
        }
        actions={
          !item.sale ? (
            <SaleEntry item={item} snapshot={snapshot} autoFocus={highlighted} />
          ) : undefined
        }
        alwaysShowActions
      >
        <ItemTitle item={shown} />
        <GradePill grade={item.grade} />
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
        ) : (
          <span className="lrow__meta">
            {relativeTime(item.resultCapturedAt ?? item.acquiredAt)}
          </span>
        )}
      </ListRow>
    </div>
  );
}

/**
 * Amount, currency, Enter. The sale-time snapshot is the current one (shown
 * in the page header, editable there); it is frozen against the sale on
 * confirm.
 */
function SaleEntry({
  item,
  snapshot,
  autoFocus,
}: {
  item: Item;
  snapshot: PriceSnapshot | undefined;
  autoFocus: boolean;
}) {
  const toast = useToast();
  const [money, setMoney] = useState<Money>({ amount: 0, currency: DIVINE });
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);
  const submit = async () => {
    if (money.amount <= 0) return;
    if (!snapshot) return toast.error("No price snapshot — refresh prices first.");
    try {
      await recordSale(item.id, money, snapshot);
      toast.notify("Sold.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <span className="row" style={{ gap: 4 }}>
      <MoneyInput
        size="sm"
        value={money}
        onChange={setMoney}
        onSubmit={submit}
        inputRef={inputRef}
        placeholder="sold for"
      />
      <button
        type="button"
        className="btn btn--sm btn--primary"
        onClick={submit}
        disabled={money.amount <= 0}
      >
        Sold
      </button>
    </span>
  );
}
