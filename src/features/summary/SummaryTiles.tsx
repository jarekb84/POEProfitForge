// The summary's headline tiles: revenue, cost, profit, unsold stock, its projection, losing groups.
import { MoneyText } from "@/ui/money";
import type { Projection } from "./expectations";
import type { ProfitLine } from "./profit";
import { formatDays } from "./SummaryColumns";

/** One league's totals as big figures, each with a line of context under it. */
export function SummaryTiles({
  total,
  projection,
  losses,
  groups,
}: {
  total: ProfitLine;
  /** The unsold stock at its asking prices; absent until one has a price. */
  projection: Projection | undefined;
  /** Groups that lost money, of `groups`. */
  losses: number;
  groups: number;
}) {
  return (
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
          <>
            {total.unsold > 0 ? <>avg {formatDays(total.avgUnsoldAgeDays)} old</> : "all sold"}
            {total.scrapped > 0 && (
              <>
                {" "}
                · {total.scrapped} scrapped, lost{" "}
                <MoneyText divine={total.scrappedCost} tone="loss" />
              </>
            )}
          </>
        }
      />
      {projection && <ProjectionTile p={projection} />}
      {losses > 0 && (
        <Tile label="Losing groups" text={String(losses)} tone="loss" sub={`of ${groups}`} />
      )}
    </div>
  );
}

/**
 * The best case for the stock still for sale: what it makes if every priced
 * item sells at its asking price. Prices slide the longer stock waits, so
 * this is a ceiling; the hover says so. Under the big figure, a small table
 * says where it comes from: asked − sunk, and what's left out unpriced.
 */
function ProjectionTile({ p }: { p: Projection }) {
  return (
    <Tile
      label="Projected"
      title="Best case: every unsold item with an asking price sells at it. Prices slide the longer stock waits, so read this as a ceiling."
      divine={p.profit}
      tone={p.profit >= 0 ? "gain" : "loss"}
      signed
      sub={
        <table className="tile__table">
          <thead>
            <tr>
              <th
                title={`The current asking prices of ${p.priced} unsold item${p.priced === 1 ? "" : "s"}`}
              >
                asked
              </th>
              <th title="What those items cost">sunk</th>
              {p.unpriced > 0 && (
                <th title="Unsold items with no asking price, and their cost: left out of the projection">
                  unpriced
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <MoneyText divine={p.asking} />
              </td>
              <td>
                <MoneyText divine={p.pricedCost} />
              </td>
              {p.unpriced > 0 && (
                <td>
                  {p.unpriced} <span className="dim">·</span> <MoneyText divine={p.unpricedCost} />
                </td>
              )}
            </tr>
          </tbody>
        </table>
      }
    />
  );
}

function Tile({
  label,
  divine,
  text,
  sub,
  tone,
  signed,
  title,
}: {
  label: string;
  divine?: number;
  text?: string;
  sub?: React.ReactNode;
  tone?: "gain" | "loss";
  signed?: boolean;
  title?: string;
}) {
  return (
    <div className={`tile ${tone ? `tile--${tone}` : ""}`} title={title}>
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
