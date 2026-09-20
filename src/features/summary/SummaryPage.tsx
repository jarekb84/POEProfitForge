import { Fragment, useMemo, useState } from "react";
import { href } from "@/app/router";
import type { Batch, Craft, Item, Variant } from "@/domain/entities";
import { itemBaseCost, itemCraftCost, itemTotalCost } from "@/domain/entities";
import { useCrafts } from "@/features/crafts/craft.repo";
import { GradePill } from "@/features/grading/GradeView";
import { ItemDossier } from "@/features/items/ItemDossier";
import { ItemTitle, TierQualityPill } from "@/features/items/ItemView";
import { itemsByLeague } from "@/features/league/league";
import { useViewedData } from "@/features/league/lens";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { useAllVariants } from "@/features/variants/variant.repo";
import { IconChevron } from "@/ui/icons";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { Empty, LeagueHeading, ListRow, PageTitle, Panel, Pill, Tabs } from "@/ui/primitives";
import { costComposition, gradeBuckets, saleVsTier, sellThrough } from "./analytics";
import { ProfitChart } from "./ProfitChart";
import { daysToSell, groupBy, type ProfitLine, summarize, weekKey } from "./profit";

type Grouping = "batch" | "craft" | "variant" | "week";

export function SummaryPage({ craftId }: { craftId?: string }) {
  // The lens decides the league. Under "All leagues" every section below is
  // one league's figures; there is deliberately no grand total across them.
  const { items, batches, viewing, all } = useViewedData();
  const crafts = useCrafts();
  const variants = useAllVariants();
  const [grouping, setGrouping] = useState<Grouping>("batch");
  const [filterCraft, setFilterCraft] = useState(craftId ?? "");

  const scoped = useMemo(
    () => (items ?? []).filter((i) => !filterCraft || i.craftId === filterCraft),
    [items, filterCraft],
  );
  const sections = useMemo(
    () =>
      all
        ? [...itemsByLeague(scoped, batches ?? [])]
        : viewing
          ? [[viewing, scoped] as [string, Item[]]]
          : [],
    [all, viewing, scoped, batches],
  );

  const craftById = useMemo(() => new Map((crafts ?? []).map((c) => [c.id, c])), [crafts]);
  const variantById = useMemo(() => new Map((variants ?? []).map((v) => [v.id, v])), [variants]);
  const batchById = useMemo(() => new Map((batches ?? []).map((b) => [b.id, b])), [batches]);

  const controls = (
    <span className="row" style={{ gap: 12 }}>
      <select
        className="input input--sm"
        value={filterCraft}
        onChange={(e) => setFilterCraft(e.target.value)}
      >
        <option value="">All crafts</option>
        {(crafts ?? []).map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </span>
  );
  const groupingTabs = (
    <Tabs<Grouping>
      value={grouping}
      onChange={setGrouping}
      tabs={[
        { id: "batch", label: "Batch" },
        { id: "craft", label: "Craft" },
        { id: "variant", label: "Variant" },
        { id: "week", label: "Week" },
      ]}
    />
  );

  return (
    <>
      <PageTitle right={<PriceStrip />}>Summary</PageTitle>
      {all && (
        <div className="row row--between mb">
          {groupingTabs}
          {controls}
        </div>
      )}
      {all && sections.length === 0 && <Empty title="Nothing to report yet" />}
      {sections.map(([league, list]) => (
        <Fragment key={league}>
          {all && <LeagueHeading league={league} />}
          <LeagueSummary
            items={list}
            grouping={grouping}
            craftById={craftById}
            variantById={variantById}
            batchById={batchById}
            controls={all ? undefined : controls}
            groupingTabs={all ? undefined : groupingTabs}
          />
        </Fragment>
      ))}
    </>
  );
}

/** One league's tiles, chart and grouped rows. Never receives items from two leagues. */
function LeagueSummary({
  items: scoped,
  grouping,
  craftById,
  variantById,
  batchById,
  controls,
  groupingTabs,
}: {
  items: Item[];
  grouping: Grouping;
  craftById: Map<string, Craft>;
  variantById: Map<string, Variant>;
  batchById: Map<string, Batch>;
  /** Page-level controls, rendered inside the panel when there is a single section. */
  controls?: React.ReactNode;
  groupingTabs?: React.ReactNode;
}) {
  const total = useMemo(() => summarize(scoped), [scoped]);

  const groups = useMemo(() => {
    const keyOf = (i: Item) =>
      grouping === "batch"
        ? i.batchId
        : grouping === "craft"
          ? i.craftId
          : grouping === "variant"
            ? i.variantId
            : weekKey(i.sale?.soldAt ?? i.acquiredAt);
    const g = groupBy(scoped, keyOf);
    const rows = [...g.entries()].map(([key, line]) => ({
      key,
      line,
      label: labelFor(grouping, key, craftById, variantById, batchById),
    }));
    if (grouping === "week") rows.sort((a, b) => b.key.localeCompare(a.key));
    else if (grouping === "batch")
      rows.sort(
        (a, b) => (batchById.get(b.key)?.number ?? 0) - (batchById.get(a.key)?.number ?? 0),
      );
    else rows.sort((a, b) => b.line.profit - a.line.profit);
    return rows;
  }, [scoped, grouping, craftById, variantById, batchById]);

  const losses = groups.filter((g) => g.line.profit < 0).length;

  return (
    <>
      <div className="tiles mb" style={{ marginBottom: 16 }}>
        <Tile label="Revenue" divine={total.revenue} sub={`${total.sold} sold`} />
        <Tile
          label="Cost"
          divine={total.cost}
          sub={
            <>
              bases <MoneyText divine={total.baseCost} /> · materials{" "}
              <MoneyText divine={total.craftCost} />
            </>
          }
        />
        <Tile
          label={total.profit >= 0 ? "Profit" : "Loss"}
          divine={total.profit}
          tone={total.profit >= 0 ? "gain" : "loss"}
          signed
          sub={total.multiple !== undefined ? `${total.multiple.toFixed(2)}× cost` : undefined}
        />
        <Tile
          label="Unsold"
          text={String(total.unsold)}
          sub={
            total.unsold > 0
              ? `sunk cost until sold${total.scrapped > 0 ? ` · ${total.scrapped} scrapped` : ""}`
              : total.scrapped > 0
                ? `all sold · ${total.scrapped} scrapped`
                : "all sold"
          }
        />
        {losses > 0 && (
          <Tile
            label="Losing groups"
            text={String(losses)}
            tone="loss"
            sub={`of ${groups.length}`}
          />
        )}
      </div>

      <Panel flourish title="Profit by" right={controls}>
        {groupingTabs}
        {groups.length === 0 && (
          <Empty title="Nothing to report yet">Sell something and it shows up here.</Empty>
        )}
        {groups.length > 1 && (
          <div className="mb">
            <ProfitChart
              bars={[...groups]
                .reverse()
                .map((g) => ({ key: g.key, label: g.label, value: g.line.profit }))}
            />
          </div>
        )}
        <div className="list">
          {groups.map((g) => (
            <GroupRow
              key={g.key}
              label={g.label}
              line={g.line}
              items={scoped.filter((i) => keyMatches(grouping, i, g.key))}
              batch={grouping === "batch" ? batchById.get(g.key) : undefined}
              craftById={craftById}
            />
          ))}
        </div>
      </Panel>
    </>
  );
}

function keyMatches(grouping: Grouping, i: Item, key: string): boolean {
  switch (grouping) {
    case "batch":
      return i.batchId === key;
    case "craft":
      return i.craftId === key;
    case "variant":
      return i.variantId === key;
    case "week":
      return weekKey(i.sale?.soldAt ?? i.acquiredAt) === key;
  }
}

function labelFor(
  grouping: Grouping,
  key: string,
  crafts: Map<string, Craft>,
  variants: Map<string, Variant>,
  batches: Map<string, Batch>,
): string {
  switch (grouping) {
    case "batch": {
      const b = batches.get(key);
      const v = b ? variants.get(b.variantId) : undefined;
      const c = b ? crafts.get(b.craftId) : undefined;
      return b
        ? `Batch #${b.number}${b.label ? ` — ${b.label}` : ""} · ${c?.name ?? "?"} · ${v?.name ?? "?"}`
        : "?";
    }
    case "craft":
      return crafts.get(key)?.name ?? "?";
    case "variant": {
      const v = variants.get(key);
      return v ? `${crafts.get(v.craftId)?.name ?? "?"} · ${v.name}` : "?";
    }
    case "week":
      return key;
  }
}

function Tile({
  label,
  divine,
  text,
  sub,
  tone,
  signed,
}: {
  label: string;
  divine?: number;
  text?: string;
  sub?: React.ReactNode;
  tone?: "gain" | "loss";
  signed?: boolean;
}) {
  return (
    <div className={`tile ${tone ? `tile--${tone}` : ""}`}>
      <div className="tile__label">{label}</div>
      {divine !== undefined ? (
        <MoneyText divine={divine} size="big" tone={tone ?? "none"} signed={signed} />
      ) : (
        <span className={`money money--big ${tone ?? ""}`}>{text}</span>
      )}
      {sub && <div className="tile__sub">{sub}</div>}
    </div>
  );
}

function GroupRow({
  label,
  line,
  items,
  batch,
  craftById,
}: {
  label: string;
  line: ProfitLine;
  items: Item[];
  batch?: Batch;
  craftById: Map<string, Craft>;
}) {
  const [open, setOpen] = useState(false);
  const st = sellThrough(line);
  return (
    <ListRow
      open={open}
      onToggle={() => setOpen((o) => !o)}
      detail={<GroupDetail line={line} items={items} craftById={craftById} />}
      actions={
        batch ? (
          <a className="btn btn--sm" href={href({ view: "batch", batchId: batch.id })}>
            Open
          </a>
        ) : undefined
      }
    >
      <span className="lrow__title">{label}</span>
      <span className="lrow__meta">
        {line.items} items · {line.sold} sold{line.unsold > 0 ? ` · ${line.unsold} unsold` : ""}
        {line.scrapped > 0 ? ` · ${line.scrapped} scrapped` : ""}
      </span>
      <span className="lrow__meta">
        rev <MoneyText divine={line.revenue} />
      </span>
      <span className="lrow__meta">
        cost <MoneyText divine={line.cost} />
      </span>
      {line.multiple !== undefined && (
        <span className="lrow__meta">{line.multiple.toFixed(2)}×</span>
      )}
      {st !== undefined && line.items > 1 && (
        <span className="lrow__meta" title="Sell-through">
          {Math.round(st * 100)}% sold
        </span>
      )}
      <Pill tone={line.profit >= 0 ? "gain" : "loss"}>
        <MoneyText divine={line.profit} signed tone="none" /> {line.profit >= 0 ? "Profit" : "Loss"}
      </Pill>
    </ListRow>
  );
}

function GroupDetail({
  line,
  items,
  craftById,
}: {
  line: ProfitLine;
  items: Item[];
  craftById: Map<string, Craft>;
}) {
  const comp = costComposition(items);
  const buckets = gradeBuckets(items);
  return (
    <div className="stack">
      <div className="row row--wrap" style={{ gap: 18 }}>
        <span className="subtle" title="Cost composition">
          bases <MoneyText divine={comp.base} /> · materials <MoneyText divine={comp.materials} />
          {comp.baseShare !== undefined && (
            <span className="dim"> ({Math.round(comp.baseShare * 100)}% bases)</span>
          )}
        </span>
        {line.avgDaysToSell !== undefined && (
          <span className="subtle">avg {line.avgDaysToSell.toFixed(1)} days to sell</span>
        )}
      </div>
      {buckets.length > 1 && (
        <table className="table table--compact" style={{ maxWidth: 560 }}>
          <thead>
            <tr>
              <th>Grade</th>
              <th className="r">Items</th>
              <th className="r">Sold</th>
              <th className="r">Avg sale</th>
              <th className="r">Avg profit</th>
            </tr>
          </thead>
          <tbody>
            {buckets.map((b) => (
              <tr key={b.label}>
                <td>{b.label}</td>
                <td className="r">{b.items}</td>
                <td className="r">{b.sold}</td>
                <td className="r">
                  <MoneyText divine={b.avgSaleDivine} />
                </td>
                <td className="r">
                  <MoneyText divine={b.avgProfitDivine} signed tone="auto" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <ItemTable items={items} craftById={craftById} />
    </div>
  );
}

function ItemTable({ items, craftById }: { items: Item[]; craftById: Map<string, Craft> }) {
  // One row expanded at a time: the table is for scanning, the dossier for one item.
  const [openId, setOpenId] = useState<string>();
  return (
    <table className="table table--compact items">
      <thead>
        <tr>
          <th style={{ width: 22 }} />
          <th>Item</th>
          <th>Grade</th>
          <th className="r">Base</th>
          <th className="r">Craft</th>
          <th className="r">Total</th>
          <th className="r">Sold for</th>
          <th className="r">Profit</th>
          <th
            className="r"
            title="Sale price relative to the suggested outcome tier's last observed price"
          >
            vs tier
          </th>
          <th className="r">Days</th>
        </tr>
      </thead>
      <tbody>
        {items.map((it) => {
          const cost = itemTotalCost(it);
          const profit = it.sale ? it.sale.price.divine - cost : it.scrapped ? -cost : undefined;
          const days = daysToSell(it);
          const vsTier = saleVsTier(it, craftById.get(it.craftId));
          const open = openId === it.id;
          return (
            <Fragment key={it.id}>
              <tr
                className={`items__row ${open ? "items__row--open" : ""}`}
                onClick={() => setOpenId(open ? undefined : it.id)}
              >
                <td>
                  <IconChevron className="lrow__chev" />
                </td>
                <td>
                  <span className="row" style={{ gap: 6 }}>
                    <ItemTitle item={it.result ?? it.base} />
                    {it.result && <TierQualityPill item={it.result} />}
                  </span>
                </td>
                <td>
                  <GradePill grade={it.grade} />
                </td>
                <td className="r">
                  <MoneyText divine={itemBaseCost(it)} />
                </td>
                <td className="r">
                  <MoneyText divine={itemCraftCost(it)} />
                </td>
                <td className="r">
                  <b>
                    <MoneyText divine={cost} />
                  </b>
                </td>
                <td className="r">
                  {it.sale ? (
                    <MoneyAsPaid money={it.sale.price} divine={it.sale.price.divine} />
                  ) : (
                    <span className="dim">{it.scrapped ? "scrapped" : "unsold"}</span>
                  )}
                </td>
                <td className="r">
                  {profit !== undefined ? <MoneyText divine={profit} signed tone="auto" /> : "—"}
                </td>
                <td className="r">
                  {vsTier !== undefined ? (
                    <span className={vsTier >= 1 ? "gain" : "loss"}>{vsTier.toFixed(2)}×</span>
                  ) : (
                    <span className="dim">—</span>
                  )}
                </td>
                <td className="r">{days !== undefined ? days.toFixed(1) : "—"}</td>
              </tr>
              {open && (
                <tr className="items__detail">
                  <td colSpan={10}>
                    <ItemDossier item={it} />
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}
