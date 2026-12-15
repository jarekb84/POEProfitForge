// A summary group's items, one sortable row each: cost, sale, profit, days; a row opens into the dossier.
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
import { GradePill } from "@/features/grading/GradeView";
import { BasePaid } from "@/features/items/ItemCost";
import { ItemDossier } from "@/features/items/ItemDossier";
import { ItemTitle, TierQualityPill } from "@/features/items/ItemView";
import { IconChevron } from "@/ui/icons";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { type Sorters, SortHeader, useSort } from "@/ui/sort";
import { VirtualList } from "@/ui/VirtualList";
import { daysToSell, itemAgeDays } from "./profit";
import { formatDays } from "./SummaryColumns";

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

export function ItemTable({ items }: { items: Item[] }) {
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
          {it.sale ? (
            <MoneyAsPaid money={it.sale.price} />
          ) : (
            <span className="dim">{it.scrapped ? "scrapped" : "unsold"}</span>
          )}
        </td>
        <td className="r">
          {profit !== undefined ? (
            <MoneyText
              divine={profit}
              at={it.sale?.price.snapshotId ?? itemCostSnapshotId(it)}
              signed
              tone="auto"
            />
          ) : (
            "—"
          )}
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
