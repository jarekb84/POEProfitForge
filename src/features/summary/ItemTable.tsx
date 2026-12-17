// A summary group's items, one sortable row each: cost, asked, sale, profit, return, days; opens into the dossier.
import { useState } from "react";
import type { Item } from "@/domain/entities";
import {
  itemBaseCost,
  itemCostSnapshotId,
  itemCraftCost,
  itemProfit,
  itemTotalCost,
} from "@/domain/item";
import { displayName } from "@/domain/item-text/types";
import { ratio } from "@/domain/money";
import { GradePill } from "@/features/grading/GradeView";
import { firstExpected, saleVsExpected } from "@/features/items/expected";
import { BasePaid } from "@/features/items/ItemCost";
import { ItemDossier } from "@/features/items/ItemDossier";
import { ItemTitle, TierQualityPill } from "@/features/items/ItemView";
import { IconChevron } from "@/ui/icons";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { type Sorters, SortHeader, useSort } from "@/ui/sort";
import { relativeTime } from "@/ui/time";
import { VirtualList } from "@/ui/VirtualList";
import { daysToSell, itemAgeDays } from "./profit";
import { SpeedHint } from "./SpeedHint";
import { formatDays } from "./SummaryColumns";

/** Days to sell; for an item still for sale, days it has waited. Scrapped: nothing. */
function itemDays(it: Item): { days: number | undefined; waiting: boolean } {
  if (it.sale) return { days: daysToSell(it), waiting: false };
  if (it.scrapped) return { days: undefined, waiting: false };
  return { days: itemAgeDays(it), waiting: true };
}

type ItemColumn =
  | "item"
  | "grade"
  | "base"
  | "craft"
  | "total"
  | "asked"
  | "soldFor"
  | "vsAsked"
  | "profit"
  | "return"
  | "days";
const ITEM_SORTERS: Sorters<Item, ItemColumn> = {
  item: (it) => displayName(it.result ?? it.base),
  grade: (it) => it.grade?.score,
  base: itemBaseCost,
  craft: itemCraftCost,
  total: itemTotalCost,
  asked: (it) => firstExpected(it)?.price.divine,
  soldFor: (it) => it.sale?.price.divine,
  vsAsked: saleVsExpected,
  profit: itemProfit,
  return: itemReturn,
  days: (it) => itemDays(it).days,
};

/**
 * `when`, given, adds a column of how long ago each row's moment was (the
 * review's: when the sale happened), the newest first until sorted otherwise.
 */
export function ItemTable({
  items,
  when,
}: {
  items: Item[];
  when?: (it: Item) => string | undefined;
}) {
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
            <SortHeader
              label="Asked"
              column="asked"
              title="The first asking price you set (Projected, on the opened item)"
              {...head}
            />
          </th>
          <th className="r">
            <SortHeader label="Sold for" column="soldFor" {...head} />
          </th>
          <th className="r">
            <SortHeader
              label="vs asked"
              column="vsAsked"
              title="The sale against the first asking price: −40% sold for 60% of it"
              {...head}
            />
          </th>
          <th className="r">
            <SortHeader label="Profit" column="profit" {...head} />
          </th>
          <th className="r">
            <SortHeader
              label="Return"
              column="return"
              title="Sale ÷ cost: 2× means every divine spent came back twice"
              {...head}
            />
          </th>
          <th className="r">
            <SortHeader
              label="Days"
              column="days"
              title="Days to sell; for unsold items, days waiting so far"
              {...head}
            />
          </th>
          {when && <th className="r">When</th>}
        </tr>
      </thead>
      <VirtualList
        table={{ columns: COLUMNS + (when ? 1 : 0) }}
        items={sorted}
        getKey={itemKey}
        estimateSize={33}
        renderItem={(it) => (
          <ItemTableRow
            item={it}
            when={when?.(it)}
            columns={COLUMNS + (when ? 1 : 0)}
            open={openId === it.id}
            onToggle={() => setOpenId(openId === it.id ? undefined : it.id)}
          />
        )}
      />
    </table>
  );
}

const itemKey = (it: Item) => it.id;
const COLUMNS = 12;

/** Sale ÷ cost for a sold item; nothing to say before it sells. */
function itemReturn(it: Item): number | undefined {
  return it.sale ? ratio(it.sale.price.divine, itemTotalCost(it)) : undefined;
}

function ItemTableRow({
  item: it,
  when,
  columns,
  open,
  onToggle,
}: {
  item: Item;
  /** Set when the table has a "When" column; the moment it shows. */
  when?: string;
  columns: number;
  open: boolean;
  onToggle: () => void;
}) {
  const cost = itemTotalCost(it);
  const profit = itemProfit(it);
  const { days, waiting } = itemDays(it);
  const ret = itemReturn(it);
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
          <BasePaid item={it} />
        </td>
        <td className="r">
          <MoneyText divine={itemCraftCost(it)} at={itemCostSnapshotId(it)} />
        </td>
        <td className="r">
          <b>
            <MoneyText divine={cost} at={itemCostSnapshotId(it)} />
          </b>
        </td>
        <td className="r">
          <Asked item={it} />
        </td>
        <td className="r">
          {it.sale ? (
            <MoneyAsPaid money={it.sale.price} />
          ) : (
            <span className="dim">{it.scrapped ? "scrapped" : "unsold"}</span>
          )}
        </td>
        <td className="r">
          <VsAsked item={it} />
        </td>
        <td className="r">
          {profit !== undefined ? (
            <MoneyText
              divine={profit}
              at={it.sale?.price.snapshotId ?? itemCostSnapshotId(it)}
              signed
              tone="auto"
            />
          ) : null}
        </td>
        <td className="r">{ret !== undefined ? `${ret.toFixed(2)}×` : null}</td>
        <td className="r">
          <span className="row" style={{ gap: 4, justifyContent: "flex-end" }}>
            <SpeedHint item={it} />
            {waiting ? (
              <span className="dim" title="Waiting so far">
                {formatDays(days)}
              </span>
            ) : (
              formatDays(days)
            )}
          </span>
        </td>
        {columns > COLUMNS && (
          <td className="r dim" title={when && new Date(when).toLocaleString()}>
            {when && relativeTime(when)}
          </td>
        )}
      </tr>
      {open && (
        <tr className="items__detail">
          <td colSpan={columns}>
            <ItemDossier item={it} />
          </td>
        </tr>
      )}
    </>
  );
}

/** The first asking price; a later reprice shows as a count, the history on hover. */
function Asked({ item }: { item: Item }) {
  const history = item.expected ?? [];
  const first = history[0];
  if (!first) return null;
  return (
    <span title={history.map((h) => `${h.price.amount} ${h.price.currency}`).join(" → ")}>
      <MoneyAsPaid money={first.price} />
      {history.length > 1 && <span className="dim"> ·{history.length - 1}</span>}
    </span>
  );
}

/**
 * The sale against the first asking price, as a change: "−47%". Lit when it
 * is far off either way (a quarter under, a tenth over), the case worth
 * pricing differently next time.
 */
function VsAsked({ item }: { item: Item }) {
  const share = saleVsExpected(item);
  if (share === undefined) return null;
  const pct = Math.round((share - 1) * 100);
  const tone = share < 0.75 ? "loss" : share > 1.1 ? "gain" : "dim";
  return (
    <span className={tone} title={`Sold for ${Math.round(share * 100)}% of the first asking price`}>
      {pct > 0 ? "+" : pct < 0 ? "−" : "±"}
      {Math.abs(pct)}%
    </span>
  );
}
