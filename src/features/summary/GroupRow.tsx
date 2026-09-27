import { useMemo, useState } from "react";
import { href } from "@/app/router";
import type { Batch, Item } from "@/domain/entities";
import { itemBaseCost, itemCraftCost, itemProfit, itemTotalCost } from "@/domain/entities";
import { displayName } from "@/domain/item-text/types";
import { GradePill } from "@/features/grading/GradeView";
import { ItemDossier } from "@/features/items/ItemDossier";
import { ItemTitle, TierQualityPill } from "@/features/items/ItemView";
import { IconChevron } from "@/ui/icons";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { ListRow } from "@/ui/primitives";
import { type Sorters, SortHeader, useSort } from "@/ui/sort";
import { VirtualList } from "@/ui/VirtualList";
import { costComposition, SCORE_BUCKET, type ScoreBucket, scoreBuckets } from "./analytics";
import { daysToSell, itemAgeDays, type ProfitLine } from "./profit";
import { formatDays, SummaryCells } from "./SummaryColumns";

/** One group (day, batch, craft, variant or week) as a row; opens into its items. */
export function GroupRow({
  label,
  line,
  items,
  batch,
  open,
  onToggle,
}: {
  label: string;
  line: ProfitLine;
  items: Item[];
  batch?: Batch;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <ListRow
      open={open}
      onToggle={onToggle}
      detail={<GroupDetail line={line} items={items} batch={batch} />}
    >
      <SummaryCells label={label} line={line} />
    </ListRow>
  );
}

function GroupDetail({ line, items, batch }: { line: ProfitLine; items: Item[]; batch?: Batch }) {
  const comp = costComposition(items);
  const buckets = useMemo(() => scoreBuckets(items), [items]);
  return (
    <div className="stack">
      <div className="row row--wrap" style={{ gap: 18 }}>
        <span className="subtle" title="Cost composition">
          bases <MoneyText divine={comp.base} /> · materials <MoneyText divine={comp.materials} />
          {comp.baseShare !== undefined && (
            <span className="dim"> ({Math.round(comp.baseShare * 100)}% bases)</span>
          )}
        </span>
        {line.scrapped > 0 && (
          <span className="subtle" title="Cost of the scrapped items — already inside the loss">
            {line.scrapped} scrapped · lost <MoneyText divine={line.scrappedCost} tone="loss" />
          </span>
        )}
        {batch && (
          <a className="btn btn--sm" href={href({ view: "batch", batchId: batch.id })}>
            Open batch
          </a>
        )}
      </div>
      {buckets.length > 1 && <ScoreTable buckets={buckets} />}
      <ItemTable items={items} />
    </div>
  );
}

type ScoreColumn = "score" | "items" | "sold" | "avgSale" | "avgProfit";
const SCORE_SORTERS: Sorters<ScoreBucket, ScoreColumn> = {
  score: (b) => b.floor,
  items: (b) => b.items,
  sold: (b) => b.sold,
  avgSale: (b) => b.avgSaleDivine,
  avgProfit: (b) => b.avgProfitDivine,
};

function ScoreTable({ buckets }: { buckets: ScoreBucket[] }) {
  const { sorted, sort, toggle } = useSort(buckets, SCORE_SORTERS);
  const head = { sort, onSort: toggle };
  return (
    <table className="table table--compact" style={{ maxWidth: 560 }}>
      <thead>
        <tr>
          <th>
            <SortHeader
              label="Score"
              column="score"
              title={`Grade score, in buckets of ${SCORE_BUCKET}`}
              {...head}
            />
          </th>
          <th className="r">
            <SortHeader label="Items" column="items" {...head} />
          </th>
          <th className="r">
            <SortHeader label="Sold" column="sold" {...head} />
          </th>
          <th className="r">
            <SortHeader label="Avg sale" column="avgSale" {...head} />
          </th>
          <th className="r">
            <SortHeader label="Avg profit" column="avgProfit" {...head} />
          </th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((b) => (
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
  );
}

/** Days to sell; for an item still for sale, days it has waited. Scrapped: nothing. */
function itemDays(it: Item): { days: number | undefined; waiting: boolean } {
  if (it.sale) return { days: daysToSell(it), waiting: false };
  if (it.scrapped) return { days: undefined, waiting: false };
  return { days: itemAgeDays(it), waiting: true };
}

type ItemColumn = "item" | "grade" | "base" | "craft" | "total" | "soldFor" | "profit" | "days";
const ITEM_SORTERS: Sorters<Item, ItemColumn> = {
  item: (it) => displayName(it.result ?? it.base),
  grade: (it) => it.grade?.score,
  base: itemBaseCost,
  craft: itemCraftCost,
  total: itemTotalCost,
  soldFor: (it) => it.sale?.price.divine,
  profit: itemProfit,
  days: (it) => itemDays(it).days,
};

function ItemTable({ items }: { items: Item[] }) {
  // One row expanded at a time: the table is for scanning, the dossier for one item.
  const [openId, setOpenId] = useState<string>();
  const { sorted, sort, toggle } = useSort(items, ITEM_SORTERS);
  const head = { sort, onSort: toggle };
  return (
    <table className="table table--compact items">
      <thead>
        <tr>
          <th style={{ width: 22 }} />
          <th>
            <SortHeader label="Item" column="item" {...head} />
          </th>
          <th>
            <SortHeader label="Grade" column="grade" title="By grade score" {...head} />
          </th>
          <th className="r">
            <SortHeader label="Base" column="base" {...head} />
          </th>
          <th className="r">
            <SortHeader label="Craft" column="craft" {...head} />
          </th>
          <th className="r">
            <SortHeader label="Total" column="total" {...head} />
          </th>
          <th className="r">
            <SortHeader label="Sold for" column="soldFor" {...head} />
          </th>
          <th className="r">
            <SortHeader label="Profit" column="profit" {...head} />
          </th>
          <th className="r">
            <SortHeader
              label="Days"
              column="days"
              title="Days to sell; for unsold items, days waiting so far"
              {...head}
            />
          </th>
        </tr>
      </thead>
      <VirtualList
        table={{ columns: 9 }}
        items={sorted}
        getKey={itemKey}
        estimateSize={33}
        renderItem={(it) => (
          <ItemTableRow
            item={it}
            open={openId === it.id}
            onToggle={() => setOpenId(openId === it.id ? undefined : it.id)}
          />
        )}
      />
    </table>
  );
}

const itemKey = (it: Item) => it.id;

function ItemTableRow({
  item: it,
  open,
  onToggle,
}: {
  item: Item;
  open: boolean;
  onToggle: () => void;
}) {
  const cost = itemTotalCost(it);
  const profit = itemProfit(it);
  const { days, waiting } = itemDays(it);
  return (
    <>
      <tr className={`items__row ${open ? "items__row--open" : ""}`} onClick={onToggle}>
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
          {waiting ? (
            <span className="dim" title="Waiting so far">
              {formatDays(days)}
            </span>
          ) : (
            formatDays(days)
          )}
        </td>
      </tr>
      {open && (
        <tr className="items__detail">
          <td colSpan={9}>
            <ItemDossier item={it} />
          </td>
        </tr>
      )}
    </>
  );
}
