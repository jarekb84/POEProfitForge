import { useState } from "react";
import { href } from "@/app/router";
import type { Batch, Craft, Item } from "@/domain/entities";
import { itemBaseCost, itemCraftCost, itemTotalCost } from "@/domain/entities";
import { GradePill } from "@/features/grading/GradeView";
import { ItemDossier } from "@/features/items/ItemDossier";
import { ItemTitle, TierQualityPill } from "@/features/items/ItemView";
import { IconChevron } from "@/ui/icons";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { ListRow, Pill } from "@/ui/primitives";
import { VirtualList } from "@/ui/VirtualList";
import { costComposition, gradeBuckets, saleVsTier, sellThrough } from "./analytics";
import { daysToSell, type ProfitLine } from "./profit";

/** One group (day, batch, craft, variant or week) as a row; opens into its items. */
export function GroupRow({
  label,
  line,
  items,
  batch,
  craftById,
  open,
  onToggle,
}: {
  label: string;
  line: ProfitLine;
  items: Item[];
  batch?: Batch;
  craftById: Map<string, Craft>;
  open: boolean;
  onToggle: () => void;
}) {
  const st = sellThrough(line);
  return (
    <ListRow
      open={open}
      onToggle={onToggle}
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
        {line.scrapped > 0 && (
          <span className="subtle" title="Cost of the scrapped items — already inside the loss">
            {line.scrapped} scrapped · lost <MoneyText divine={line.scrappedCost} tone="loss" />
          </span>
        )}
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
      <VirtualList
        table={{ columns: 10 }}
        items={items}
        getKey={itemKey}
        estimateSize={33}
        renderItem={(it) => (
          <ItemTableRow
            item={it}
            craft={craftById.get(it.craftId)}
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
  craft,
  open,
  onToggle,
}: {
  item: Item;
  craft: Craft | undefined;
  open: boolean;
  onToggle: () => void;
}) {
  const cost = itemTotalCost(it);
  const profit = it.sale ? it.sale.price.divine - cost : it.scrapped ? -cost : undefined;
  const days = daysToSell(it);
  const vsTier = saleVsTier(it, craft);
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
    </>
  );
}
