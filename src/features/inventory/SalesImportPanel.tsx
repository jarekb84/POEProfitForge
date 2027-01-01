// What a sales import did and came to, in a line, and the sales it wasn't sure about, each with the items it may have been.

import type { Item } from "@/domain/batch";
import type { TradeSale } from "@/domain/item-text/trade-history";
import type { Money } from "@/domain/money";
import { currentExpected } from "@/features/items/expected";
import { atAsking } from "@/features/repricing/slide";
import { summarize } from "@/features/summary/profit";
import { IconX } from "@/ui/icons";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { CurrencyIcon, Pill } from "@/ui/primitives";
import { durationText, shortMoment } from "@/ui/time";
import { recordedLate, type SaleCheck } from "./saleMatch";
import type { SalesImport } from "./useSalesImport";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function SalesImportPanel({
  current,
  context,
}: {
  current: SalesImport;
  /** "Craft · variant · #batch", to tell items of one name apart. */
  context: (it: Item) => string;
}) {
  const { first, done, history, checks, recorded, take, dismiss, undo, close } = current;
  const corrected = done.filter((d) => d.before.sale).length;
  const single = checks.flatMap(({ sale, options: [item, ...more] }) =>
    item && more.length === 0 ? [{ sale, item }] : [],
  );
  return (
    <div className="inset mb sales-import">
      <div className="row row--between">
        <span className="row row--wrap subtle" style={{ gap: 14 }}>
          <strong className={recorded.length > 0 ? "gain" : undefined}>
            {plural(recorded.length, "sale")} recorded
          </strong>
          {recorded.length > 0 && <Totals items={recorded} />}
          <span>{plural(corrected, "sale time")} corrected</span>
          {first.settled > 0 && <span className="dim">{first.settled} already right</span>}
          {first.untracked.length > 0 && (
            <span className="dim" title={first.untracked.map((s) => s.item).join("\n")}>
              {first.untracked.length} not tracked here
            </span>
          )}
          {history.unread.length > 0 && (
            <span className="loss" title={history.unread.join("\n")}>
              {plural(history.unread.length, "row")} couldn't be read
            </span>
          )}
        </span>
        <span className="row">
          {done.length > 0 && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={undo}>
              Undo
            </button>
          )}
          <button type="button" className="btn btn--ghost btn--sm" title="Close" onClick={close}>
            <IconX />
          </button>
        </span>
      </div>
      {checks.length > 0 && (
        <div className="row row--between sales-import__ask">
          <span>Are these the same?</span>
          {single.length > 1 && (
            <button type="button" className="btn btn--sm" onClick={() => take(single)}>
              Yes to {single.length === checks.length ? "all" : `the ${single.length} with one`}
            </button>
          )}
        </div>
      )}
      {checks.map((c) => (
        <Check
          key={`${c.sale.item}|${c.sale.soldAt}`}
          check={c}
          context={context}
          onTake={(item) => take([{ sale: c.sale, item }])}
          onDismiss={() => dismiss(c.sale)}
        />
      ))}
    </div>
  );
}

/** What the new sales came to, against everything those items cost. */
function Totals({ items }: { items: Item[] }) {
  const { revenue, cost, profit, multiple } = summarize(items, atAsking);
  return (
    <>
      <span>
        for <MoneyText divine={revenue} />
      </span>
      <span title="Bases and materials of the items sold, frozen when they were used">
        cost <MoneyText divine={cost} />
      </span>
      <Pill tone={profit >= 0 ? "gain" : "loss"}>
        <MoneyText divine={profit} signed tone="none" /> {profit >= 0 ? "profit" : "loss"}
        {multiple !== undefined && ` · ${multiple.toFixed(1)}×`}
      </Pill>
    </>
  );
}

function Check({
  check: { sale, options },
  context,
  onTake,
  onDismiss,
}: {
  check: SaleCheck;
  context: (it: Item) => string;
  onTake: (item: Item) => void;
  onDismiss: () => void;
}) {
  return (
    <div className="sales-import__check">
      <span>
        <span className="item-name">{sale.item}</span>{" "}
        <span className="subtle">
          sold for <Amount money={sale.price} /> {shortMoment(sale.soldAt)}
        </span>
      </span>
      <span className="stack" style={{ gap: 4 }}>
        {options.map((it) => (
          <span key={it.id} className="row">
            <span className="subtle grow" title={context(it)}>
              <HereAs item={it} sale={sale} />
              {options.length > 1 && <span className="dim"> · {context(it)}</span>}
            </span>
            <button type="button" className="btn btn--sm" onClick={() => onTake(it)}>
              {options.length > 1 ? "This one" : "Yes"}
            </button>
          </span>
        ))}
      </span>
      <button
        type="button"
        className="btn btn--ghost btn--sm"
        title="Another item: leave everything here as it is"
        onClick={onDismiss}
      >
        No
      </button>
    </div>
  );
}

/** How the item stands here, next to what the site says of the sale. */
function HereAs({ item, sale }: { item: Item; sale: TradeSale }) {
  if (item.sale) {
    const late = recordedLate(item, sale) / 86_400_000;
    return (
      <>
        here: sold for <MoneyAsPaid money={item.sale.price} />, recorded{" "}
        {durationText(Math.abs(late))} {late < 0 ? "earlier" : "later"}
      </>
    );
  }
  if (item.scrapped) return <>here: scrapped</>;
  const ask = currentExpected(item);
  return (
    <>
      here: unsold
      {ask && (
        <>
          , asking <MoneyAsPaid money={ask.price} />
        </>
      )}
      {item.acquiredAt > sale.soldAt && ", added after that sale"}
    </>
  );
}

function Amount({ money }: { money: Money }) {
  return (
    <span className="money">
      <span className="num">{money.amount}</span>
      <CurrencyIcon currency={money.currency} size={18} />
    </span>
  );
}
