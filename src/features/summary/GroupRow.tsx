import { useState } from "react";
import { href } from "@/app/router";
import type { Batch, Item } from "@/domain/entities";
import { itemBaseCost, itemCraftCost, itemTotalCost } from "@/domain/entities";
import { GradePill } from "@/features/grading/GradeView";
import { ItemDossier } from "@/features/items/ItemDossier";
import { ItemTitle, TierQualityPill } from "@/features/items/ItemView";
import { IconChevron } from "@/ui/icons";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { ListRow } from "@/ui/primitives";
import { VirtualList } from "@/ui/VirtualList";
import { costComposition, SCORE_BUCKET, scoreBuckets } from "./analytics";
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
  const buckets = scoreBuckets(items);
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
      {buckets.length > 1 && (
        <table className="table table--compact" style={{ maxWidth: 560 }}>
          <thead>
            <tr>
              <th title={`Grade score, in buckets of ${SCORE_BUCKET}`}>Score</th>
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
      <ItemTable items={items} />
    </div>
  );
}

function ItemTable({ items }: { items: Item[] }) {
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
          <th className="r" title="Days to sell; for unsold items, days waiting so far">
            Days
          </th>
        </tr>
      </thead>
      <VirtualList
        table={{ columns: 9 }}
        items={items}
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
  const profit = it.sale ? it.sale.price.divine - cost : it.scrapped ? -cost : undefined;
  const days = daysToSell(it);
  const age = it.sale || it.scrapped ? undefined : itemAgeDays(it);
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
          {age !== undefined ? (
            <span className="dim" title="Waiting so far">
              {formatDays(age)}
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
